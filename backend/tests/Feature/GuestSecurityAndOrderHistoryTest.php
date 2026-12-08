<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Room;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * اختبارات المرحلة الرابعة:
 * - حماية مسارات الزائر من ثغرة IDOR (رقم الغرفة وحده لا يكفي، يلزم qr_token صحيح)
 * - بقاء الطلبات التاريخية سليمة بعد حذف الغرفة
 * - مسار الخدمات المعطلة في لوحة الإدارة وصلاحياته
 */
class GuestSecurityAndOrderHistoryTest extends TestCase
{
    use RefreshDatabase;

    private function room(string $number = '101'): Room
    {
        return Room::create(['room_number' => $number, 'room_type' => 'مفردة', 'status' => 'متاحة']);
    }

    private function service(array $attributes = []): Service
    {
        return Service::create(['name' => 'كابتشينو', 'category' => 'الكافيه', 'price' => 18, 'is_available' => true, ...$attributes]);
    }

    private function placeOrder(Room $room, Service $service, int $quantity = 2): Order
    {
        $this->postJson('/api/orders', [
            'token' => $room->qr_token,
            'order_type' => 'الكافيه',
            'items' => [['service_id' => $service->id, 'quantity' => $quantity]],
        ])->assertCreated();

        return Order::latest('id')->firstOrFail();
    }

    // ======================================
    // IDOR
    // ======================================

    public function test_guest_orders_require_a_token_and_ignore_room_number_or_id(): void
    {
        $room = $this->room();
        $this->placeOrder($room, $this->service());

        $this->getJson('/api/guest/orders')->assertUnprocessable()->assertJsonValidationErrors('token');
        $this->getJson('/api/guest/orders?room_number=101')->assertUnprocessable();
        $this->getJson('/api/guest/orders?room_id='.$room->id)->assertUnprocessable();
        $this->getJson('/api/guest/orders?token=101')->assertNotFound();
        $this->getJson('/api/guest/orders?token=wrongtoken1234567890')->assertNotFound();
    }

    public function test_guest_room_lookup_by_room_number_or_id_is_rejected(): void
    {
        $room = $this->room();

        $this->getJson('/api/guest/rooms/101')->assertNotFound();
        $this->getJson('/api/guest/rooms/'.$room->id)->assertNotFound();
        $this->getJson('/api/guest/rooms/'.$room->qr_token)
            ->assertOk()
            ->assertExactJson(['id' => $room->id, 'room_number' => '101']);
    }

    public function test_a_room_token_only_sees_its_own_orders(): void
    {
        $service = $this->service();
        $mine = $this->room('101');
        $other = $this->room('202');
        $this->placeOrder($mine, $service);
        $this->placeOrder($other, $service);

        $this->getJson('/api/guest/orders?token='.$mine->qr_token)
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.room_number', '101');
    }

    public function test_order_cannot_be_placed_with_room_number_or_invalid_token(): void
    {
        $room = $this->room();
        $service = $this->service();
        $items = [['service_id' => $service->id, 'quantity' => 1]];

        $this->postJson('/api/orders', ['room_id' => $room->id, 'room_number' => '101', 'order_type' => 'الكافيه', 'items' => $items])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('token');

        $this->postJson('/api/orders', ['token' => 'wrongtoken1234567890', 'order_type' => 'الكافيه', 'items' => $items])
            ->assertForbidden();

        $this->assertSame(0, Order::count());
    }

    public function test_regenerated_token_invalidates_the_old_qr_code(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $room = $this->room();
        $oldToken = $room->qr_token;

        $this->postJson("/api/rooms/{$room->id}/regenerate-token")->assertOk();

        $this->getJson('/api/guest/orders?token='.$oldToken)->assertNotFound();
        $this->getJson('/api/guest/orders?token='.$room->fresh()->qr_token)->assertOk();
    }

    public function test_guest_cannot_reach_admin_order_endpoints(): void
    {
        $order = $this->placeOrder($this->room(), $this->service());

        $this->getJson('/api/orders')->assertUnauthorized();
        $this->patchJson("/api/orders/{$order->id}", ['status' => 'ملغي'])->assertUnauthorized();
        $this->assertSame('جديد', $order->fresh()->status);
    }

    public function test_login_and_guest_orders_are_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $status = $this->postJson('/api/login', ['email' => 'x@example.test', 'password' => 'wrong'])->status();
            $this->assertNotSame(429, $status);
        }
        $this->postJson('/api/login', ['email' => 'x@example.test', 'password' => 'wrong'])->assertTooManyRequests();

        $room = $this->room();
        $service = $this->service();
        $payload = ['token' => $room->qr_token, 'order_type' => 'الكافيه', 'items' => [['service_id' => $service->id, 'quantity' => 1]]];
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/orders', $payload)->assertCreated();
        }
        $this->postJson('/api/orders', $payload)->assertTooManyRequests();
    }

    // ======================================
    // الطلبات التاريخية
    // ======================================

    public function test_orders_survive_room_deletion_with_their_room_number_and_items(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $room = $this->room('305');
        $order = $this->placeOrder($room, $this->service(), 3);
        $order->update(['status' => 'مكتمل']);

        $this->deleteJson("/api/rooms/{$room->id}")->assertNoContent();

        $this->assertDatabaseMissing('rooms', ['id' => $room->id]);
        $order->refresh();
        $this->assertNull($order->room_id);
        $this->assertSame('305', $order->room_number);
        $this->assertSame(1, $order->items()->count());

        // لوحة الإدارة والتقارير ما زالت تعرض الطلب برقم غرفته الأصلي
        $this->getJson('/api/orders')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.room_number', '305')
            ->assertJsonPath('0.room', null);

        $this->getJson('/api/reports')
            ->assertOk()
            ->assertJsonPath('total_orders', 1)
            ->assertJsonPath('completed_orders', 1);
        $this->assertEquals(54, $this->getJson('/api/reports')->json('revenue'));

        $csv = $this->get('/api/reports/export')->assertOk()->streamedContent();
        $this->assertStringContainsString($order->order_number, $csv);
        $this->assertStringContainsString('305', $csv);
    }

    public function test_room_number_is_a_snapshot_not_affected_by_renaming_the_room(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $room = $this->room('101');
        $order = $this->placeOrder($room, $this->service());

        $this->putJson("/api/rooms/{$room->id}", ['room_number' => '999'])->assertOk();

        $this->assertSame('101', $order->fresh()->room_number);
    }

    // ======================================
    // الخدمات المعطلة
    // ======================================

    public function test_disabled_service_is_hidden_from_guests_and_cannot_be_ordered(): void
    {
        $room = $this->room();
        $disabled = $this->service(['name' => 'كوكيز', 'is_available' => false]);

        $this->getJson('/api/services')->assertOk()->assertJsonCount(0);

        $this->postJson('/api/orders', [
            'token' => $room->qr_token,
            'order_type' => 'الكافيه',
            'items' => [['service_id' => $disabled->id, 'quantity' => 1]],
        ])->assertUnprocessable();

        // المعاملة أُلغيت: لا طلب يتيم بدون عناصر
        $this->assertSame(0, Order::count());
    }

    public function test_admin_services_route_requires_staff_and_lists_disabled_services(): void
    {
        $this->service(['name' => 'كابتشينو']);
        $disabled = $this->service(['name' => 'كوكيز', 'is_available' => false]);

        $this->getJson('/api/admin/services')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create(['role' => 'employee']));
        $this->getJson('/api/admin/services')->assertOk()->assertJsonCount(2);
        $this->getJson('/api/admin/services?available=1')->assertJsonCount(1);
        $this->getJson('/api/admin/services?available=0')
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $disabled->id)
            ->assertJsonPath('0.is_available', false);
    }

    public function test_staff_can_disable_a_service_and_guests_stop_seeing_it(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'employee']));
        $service = $this->service();

        $this->putJson("/api/services/{$service->id}", ['is_available' => false])->assertOk();

        $this->getJson('/api/services')->assertJsonCount(0);
        $this->getJson('/api/admin/services?available=0')->assertJsonCount(1);
    }
}

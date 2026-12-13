<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\Room;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GuestInfoAndNotificationsTest extends TestCase
{
    use RefreshDatabase;

    private function room(): Room
    {
        return Room::create(['room_number' => '101', 'room_type' => 'مفردة', 'status' => 'متاحة']);
    }

    private function configureHotel(): void
    {
        config([
            'hotel.wifi.ssid' => 'Test_SSID',
            'hotel.wifi.password' => 'test-pass',
            'hotel.check_out_time' => '12:00',
            'hotel.phones.reception' => '100',
            'hotel.phones.cafe' => '',
            'hotel.review_url' => 'https://example.test/review',
        ]);
    }

    public function test_hotel_info_hides_wifi_without_valid_room_token(): void
    {
        $this->configureHotel();

        $this->getJson('/api/hotel-info')
            ->assertOk()
            ->assertJsonPath('wifi', null)
            ->assertJsonPath('room_verified', false)
            ->assertJsonPath('check_out_time', '12:00')
            ->assertJsonPath('phones.reception', '100')
            ->assertJsonPath('phones.cafe', null)
            ->assertJsonPath('review_url', 'https://example.test/review');

        $this->getJson('/api/hotel-info?token=wrongtoken1234567890')
            ->assertOk()->assertJsonPath('wifi', null);
    }

    public function test_hotel_info_returns_wifi_for_valid_room_token(): void
    {
        $this->configureHotel();
        $room = $this->room();

        $this->getJson('/api/hotel-info?token=' . $room->qr_token)
            ->assertOk()
            ->assertJsonPath('room_verified', true)
            ->assertJsonPath('wifi.ssid', 'Test_SSID')
            ->assertJsonPath('wifi.password', 'test-pass');
    }

    public function test_hotel_info_drops_non_https_review_url_and_unset_values(): void
    {
        config(['hotel.review_url' => 'javascript:alert(1)', 'hotel.check_out_time' => null]);

        $this->getJson('/api/hotel-info')
            ->assertJsonPath('review_url', null)
            ->assertJsonPath('check_out_time', null);
    }

    public function test_hotel_info_returns_department_phones_email_and_processing_times(): void
    {
        config([
            'hotel.phones.security' => '300',
            'hotel.phones.emergency' => '911',
            'hotel.email' => 'info@example.test',
            'hotel.processing_times' => ['rooms' => '20-30', 'laundry' => '1440', 'cafe' => 'soon'],
        ]);

        $this->getJson('/api/hotel-info')
            ->assertOk()
            ->assertJsonPath('phones.security', '300')
            ->assertJsonPath('phones.emergency', '911')
            ->assertJsonPath('email', 'info@example.test')
            ->assertJsonPath('processing_times.rooms', ['min' => 20, 'max' => 30])
            ->assertJsonPath('processing_times.laundry', ['min' => 1440, 'max' => 1440])
            ->assertJsonPath('processing_times.cafe', null);

        config(['hotel.email' => 'not-an-email', 'hotel.processing_times.rooms' => '30-10']);

        $this->getJson('/api/hotel-info')
            ->assertJsonPath('email', null)
            ->assertJsonPath('processing_times.rooms', null);
    }

    public function test_contact_links_room_from_token_and_ignores_raw_room_id(): void
    {
        $room = $this->room();
        $other = Room::create(['room_number' => '202', 'room_type' => 'جناح', 'status' => 'متاحة']);
        $payload = ['name' => 'نزيل', 'phone' => '0500000000', 'subject' => 'استفسار عام', 'message' => 'مرحبا'];

        $this->postJson('/api/contact', [...$payload, 'token' => $room->qr_token])
            ->assertCreated()
            ->assertJsonPath('room.room_number', '101');

        // room_id المرسل مباشرة لا يُقبل (لا يمكن نسب الرسالة لغرفة أخرى)
        $this->postJson('/api/contact', [...$payload, 'room_id' => $other->id])
            ->assertCreated()
            ->assertJsonPath('room_id', null);

        $this->postJson('/api/contact', [...$payload, 'token' => 'invalidtoken1234567890'])
            ->assertForbidden();

        $this->assertSame(2, ContactMessage::count());
    }

    public function test_new_order_notification_can_be_listed_and_marked_read(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $room = $this->room();
        $service = Service::create(['name' => 'كابتشينو', 'category' => 'الكافيه', 'price' => 18, 'is_available' => true]);

        $this->postJson('/api/orders', [
            'token' => $room->qr_token,
            'order_type' => 'الكافيه',
            'notes' => 'بدون سكر',
            'items' => [['service_id' => $service->id, 'quantity' => 1]],
        ])->assertCreated();

        Sanctum::actingAs($admin);

        $list = $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.data.room_number', '101')
            ->assertJsonPath('0.read_at', null);

        $this->getJson('/api/orders')->assertOk()->assertJsonPath('0.notes', 'بدون سكر');

        $id = $list->json('0.id');
        $this->patchJson("/api/notifications/{$id}/read")->assertOk();
        $this->assertNotNull($admin->notifications()->first()->read_at);

        $this->patchJson('/api/notifications/read-all')->assertOk();
        $this->assertSame(0, $admin->unreadNotifications()->count());
    }

    public function test_employee_cannot_reach_admin_only_endpoints(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'employee']));

        $this->getJson('/api/employees')->assertForbidden();
        $this->getJson('/api/reports')->assertForbidden();
    }

    public function test_reports_without_dates_return_all_orders(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $room = $this->room();
        $service = Service::create(['name' => 'كوكيز', 'category' => 'الكافيه', 'price' => 12, 'is_available' => true]);
        foreach (['2020-01-01 10:00:00', now()->toDateTimeString()] as $date) {
            $order = \App\Models\Order::create(['room_id' => $room->id, 'room_number' => '101', 'order_number' => 'JH-' . md5($date), 'order_type' => 'الكافيه', 'status' => 'جديد']);
            $order->forceFill(['created_at' => $date])->save();
        }

        $this->getJson('/api/reports')->assertOk()->assertJsonPath('total_orders', 2);
        $this->getJson('/api/reports?from=' . now()->toDateString())->assertOk()->assertJsonPath('total_orders', 1);
    }
}

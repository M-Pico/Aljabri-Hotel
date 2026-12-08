<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Room;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ServiceTranslationsTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    }

    private function service(array $attributes = []): Service
    {
        return Service::create(['name' => 'كوكيز', 'category' => 'الكافيه', 'price' => 12, 'is_available' => true, ...$attributes]);
    }

    public function test_admin_can_store_translations_and_empty_values_are_dropped(): void
    {
        $this->actingAsAdmin();

        $response = $this->postJson('/api/services', [
            'name' => 'كوكيز', 'category' => 'الكافيه', 'price' => 12,
            'translations' => [
                'fr' => ['name' => ' Cookies ', 'description' => 'Cuits chaque jour'],
                'en' => ['name' => '', 'description' => null],
            ],
        ])->assertCreated();

        $this->assertSame(['fr' => ['name' => 'Cookies', 'description' => 'Cuits chaque jour']], $response->json('translations'));
        $this->assertSame('Cookies', Service::first()->translations['fr']['name']);
    }

    public function test_unsupported_locale_is_rejected(): void
    {
        $this->actingAsAdmin();
        $service = $this->service();

        $this->putJson("/api/services/{$service->id}", ['translations' => ['de' => ['name' => 'Kekse']]])
            ->assertUnprocessable();
    }

    public function test_admin_list_includes_disabled_services_and_can_reenable_them(): void
    {
        $this->actingAsAdmin();
        $this->service(['name' => 'كابتشينو']);
        $disabled = $this->service(['is_available' => false]);

        $this->getJson('/api/services')->assertJsonCount(1);
        $this->getJson('/api/admin/services')->assertJsonCount(2);
        $this->getJson('/api/admin/services?available=0')->assertJsonCount(1)->assertJsonPath('0.id', $disabled->id);

        $this->putJson("/api/services/{$disabled->id}", ['is_available' => true])->assertOk();
        $this->getJson('/api/services')->assertJsonCount(2);
    }

    public function test_guest_orders_include_service_translations(): void
    {
        $room = Room::create(['room_number' => '101', 'room_type' => 'مفردة', 'status' => 'متاحة']);
        $service = $this->service(['translations' => ['fr' => ['name' => 'Cookies']]]);

        $this->postJson('/api/orders', [
            'token' => $room->qr_token, 'order_type' => 'الكافيه',
            'items' => [['service_id' => $service->id, 'quantity' => 1]],
        ])->assertCreated();

        $this->getJson('/api/guest/orders?token='.$room->qr_token)
            ->assertOk()
            ->assertJsonPath('0.room_number', '101')
            ->assertJsonPath('0.items.0.service.translations.fr.name', 'Cookies');
        $this->assertSame(1, Order::count());
    }
}

<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\AdminUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

class AdminUserSeederTest extends TestCase
{
    use RefreshDatabase;

    private function configureAdmin(?string $password, string $email = 'admin@hotel.test'): void
    {
        config(['hotel.admin' => ['name' => 'المدير', 'email' => $email, 'password' => $password]]);
    }

    public function test_admin_is_created_with_password_from_env(): void
    {
        $this->configureAdmin('a-strong-test-pass-123');

        $this->seed(AdminUserSeeder::class);

        $admin = User::where('email', 'admin@hotel.test')->firstOrFail();
        $this->assertSame('admin', $admin->role);
        $this->assertTrue(Hash::check('a-strong-test-pass-123', $admin->password));
    }

    public function test_short_password_is_rejected(): void
    {
        $this->configureAdmin('short');

        $this->expectException(RuntimeException::class);
        $this->seed(AdminUserSeeder::class);
    }

    public function test_missing_password_generates_random_one_for_new_admin(): void
    {
        $this->configureAdmin(null);

        $this->seed(AdminUserSeeder::class);

        $admin = User::where('email', 'admin@hotel.test')->firstOrFail();
        $this->assertFalse(Hash::check('Admin@123456', $admin->password));
        $this->assertNotEmpty($admin->password);
    }

    public function test_missing_password_keeps_existing_admin_password(): void
    {
        User::factory()->create(['email' => 'admin@hotel.test', 'password' => Hash::make('existing-pass-1234'), 'role' => 'employee']);
        $this->configureAdmin(null);

        $this->seed(AdminUserSeeder::class);

        $admin = User::where('email', 'admin@hotel.test')->firstOrFail();
        $this->assertSame('admin', $admin->role);
        $this->assertTrue(Hash::check('existing-pass-1234', $admin->password));
    }
}

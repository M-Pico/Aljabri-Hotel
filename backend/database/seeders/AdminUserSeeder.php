<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

class AdminUserSeeder extends Seeder
{
    public const MIN_PASSWORD_LENGTH = 12;

    /**
     * ينشئ حساب المدير أو يحدّثه من متغيرات البيئة (config/hotel.php → admin).
     * - ADMIN_PASSWORD مضبوطة: تُستخدم (12 حرفًا على الأقل).
     * - غير مضبوطة والحساب جديد: تُولَّد كلمة مرور عشوائية قوية وتُعرض مرة واحدة.
     * - غير مضبوطة والحساب موجود: لا تُغيَّر كلمة المرور الحالية.
     */
    public function run(): void
    {
        $config = config('hotel.admin');
        $email = trim((string) ($config['email'] ?? '')) ?: 'admin@aljabrihotel.com';
        $name = trim((string) ($config['name'] ?? '')) ?: 'مدير النظام';
        $password = (string) ($config['password'] ?? '');

        if ($password !== '' && mb_strlen($password) < self::MIN_PASSWORD_LENGTH) {
            throw new RuntimeException('ADMIN_PASSWORD قصيرة: يجب ألا تقل عن '.self::MIN_PASSWORD_LENGTH.' حرفًا.');
        }

        $user = User::firstOrNew(['email' => $email]);
        $user->name = $name;
        $user->role = 'admin';

        $generated = null;
        if ($password !== '') {
            $user->password = Hash::make($password);
        } elseif (!$user->exists) {
            $generated = Str::password(20);
            $user->password = Hash::make($generated);
        }

        $user->save();

        if ($generated !== null) {
            $this->command?->warn("لم تُضبط ADMIN_PASSWORD في .env؛ أُنشئ حساب المدير {$email} بكلمة مرور عشوائية:");
            $this->command?->line($generated);
            $this->command?->warn('احفظها الآن (لن تُعرض مرة أخرى) أو اضبط ADMIN_PASSWORD وأعد تشغيل الـ seeder.');
        } elseif ($password === '') {
            $this->command?->info("حساب المدير {$email} موجود؛ لم تُغيَّر كلمة المرور (ADMIN_PASSWORD غير مضبوطة).");
        }
    }
}

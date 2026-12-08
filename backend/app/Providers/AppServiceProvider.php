<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // تسجيل الدخول: 5 محاولات في الدقيقة لكل (بريد + IP)، و20 لكل IP
        RateLimiter::for('login', function (Request $request) {
            $email = strtolower((string) $request->input('email'));

            return [
                Limit::perMinute(5)->by($email.'|'.$request->ip()),
                Limit::perMinute(20)->by($request->ip()),
            ];
        });

        // إنشاء الطلبات من الزوار: 10 طلبات في الدقيقة لكل IP
        RateLimiter::for('guest-orders', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        // قراءة بيانات الزائر (الغرفة وسجل الطلبات): 60 في الدقيقة لكل IP
        RateLimiter::for('guest-read', function (Request $request) {
            return Limit::perMinute(60)->by($request->ip());
        });
    }
}

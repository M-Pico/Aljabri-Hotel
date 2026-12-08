<?php

/*
|--------------------------------------------------------------------------
| بيانات الفندق المعروضة للنزلاء (صفحة الواي فاي ومعلومات الإقامة)
|--------------------------------------------------------------------------
|
| ⚠️ المكان الوحيد لهذه القيم: ملف backend/.env (انظر .env.example).
| لا تُكتب القيم الحقيقية في الكود. أي قيمة فارغة تظهر للنزيل كـ "سيتم إضافتها قريبًا".
|
| كلمة مرور الواي فاي لا تُرسل إلا لمن يملك رمز غرفة صالحًا (qr_token)؛
| باقي البيانات (المغادرة، الأرقام، رابط التقييم) عامة.
|
*/

return [

    'wifi' => [
        'ssid' => env('HOTEL_WIFI_SSID'),
        'password' => env('HOTEL_WIFI_PASSWORD'),
    ],

    // بصيغة 24 ساعة مثل 12:00
    'check_out_time' => env('HOTEL_CHECKOUT_TIME'),

    // أرقام الاستقبال والأقسام (أرقام داخلية أو خارجية)
    'phones' => [
        'reception' => env('HOTEL_PHONE_RECEPTION'),
        'housekeeping' => env('HOTEL_PHONE_HOUSEKEEPING'),
        'laundry' => env('HOTEL_PHONE_LAUNDRY'),
        'cafe' => env('HOTEL_PHONE_CAFE'),
    ],

    // رابط التقييم الفعلي (Google Maps / Booking ...). يجب أن يبدأ بـ https://
    'review_url' => env('HOTEL_REVIEW_URL'),

    // حساب المدير الذي ينشئه AdminUserSeeder. كلمة المرور من .env فقط ولا تُكتب في الكود.
    // إن لم تُضبط ADMIN_PASSWORD يولّد الـ seeder كلمة مرور عشوائية ويعرضها مرة واحدة.
    'admin' => [
        'name' => env('ADMIN_NAME', 'مدير النظام'),
        'email' => env('ADMIN_EMAIL', 'admin@aljabrihotel.com'),
        'password' => env('ADMIN_PASSWORD'),
    ],

];

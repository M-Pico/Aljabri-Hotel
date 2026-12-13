<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\RoomController;
use App\Http\Controllers\Api\ServiceController;

use App\Models\Room;
use App\Models\Service;
use App\Models\Order;
use App\Models\ContactMessage;
use App\Models\User;

use App\Notifications\NewOrderNotification;


// ======================================
// تسجيل الدخول
// ======================================

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:login');


// ======================================
// الخدمات المتاحة للزوار
// ======================================

Route::get('/services', [ServiceController::class, 'guestIndex']);

// الزائر يُعرَّف بالرمز السري للغرفة (qr_token) المطبوع في رمز QR،
// وليس برقم الغرفة المكشوف. أي رمز غير مطابق يُرفض بـ 404.
Route::middleware('throttle:guest-read')->group(function () {

    Route::get('/guest/rooms/{token}', function (string $token) {
        $room = Room::where('qr_token', $token)->firstOrFail();
        return response()->json(['id' => $room->id, 'room_number' => $room->room_number]);
    });

    Route::get('/guest/orders', function (Request $request) {
        $data = $request->validate(['token' => 'required|string|max:64']);
        $room = Room::where('qr_token', $data['token'])->firstOrFail();
        // items.service يضيف ترجمات اسم الخدمة لعرضها بلغة النزيل
        return Order::where('room_id', $room->id)->with('items.service')->latest()->get();
    });

    // معلومات الإقامة لصفحة الواي فاي. القيم من config/hotel.php (ملف .env).
    // بيانات الشبكة لا تُعاد إلا مع رمز غرفة صالح، حتى لا تُكشف لزوار الموقع من خارج الفندق.
    Route::get('/hotel-info', function (Request $request) {
        $data = $request->validate(['token' => 'nullable|string|max:64']);
        $clean = fn ($value) => is_string($value) && trim($value) !== '' ? trim($value) : null;

        $roomValid = !empty($data['token'])
            && Room::where('qr_token', $data['token'])->exists();

        // "20-30" ← {min:20,max:30} و"45" ← {min:45,max:45}؛ أي صيغة أخرى تُهمل (null)
        $eta = function ($value) {
            if (!is_string($value) && !is_int($value)) {
                return null;
            }
            if (!preg_match('/^\s*(\d{1,5})\s*(?:-\s*(\d{1,5})\s*)?$/', (string) $value, $m)) {
                return null;
            }
            $min = (int) $m[1];
            $max = isset($m[2]) && $m[2] !== '' ? (int) $m[2] : $min;
            return $min >= 1 && $max >= $min ? ['min' => $min, 'max' => $max] : null;
        };

        $email = $clean(config('hotel.email'));
        if ($email && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $email = null;
        }

        $reviewUrl = $clean(config('hotel.review_url'));
        if ($reviewUrl && !str_starts_with($reviewUrl, 'https://')) {
            $reviewUrl = null;
        }

        return response()->json([
            'wifi' => $roomValid ? [
                'ssid' => $clean(config('hotel.wifi.ssid')),
                'password' => $clean(config('hotel.wifi.password')),
            ] : null,
            'room_verified' => $roomValid,
            'check_out_time' => $clean(config('hotel.check_out_time')),
            'phones' => array_map($clean, (array) config('hotel.phones', [])),
            'email' => $email,
            'processing_times' => array_map($eta, (array) config('hotel.processing_times', [])),
            'review_url' => $reviewUrl,
        ]);
    });
});


// ======================================
// استقبال طلب جديد
// ======================================

Route::post('/orders', function (Request $request) {

    $data = $request->validate([
        'token' => 'required|string|max:64',
        'order_type' => 'required|in:خدمات الغرف,المغسلة,الكافيه',
        'notes' => 'nullable|string|max:1000',
        'items' => 'required|array|min:1',
        'items.*.service_id' => 'required|exists:services,id',
        'items.*.quantity' => 'required|integer|min:1|max:50',
    ]);

    $room = Room::where('qr_token', $data['token'])->first();

    abort_unless($room, 403, 'رمز الغرفة غير صالح');

    return DB::transaction(function () use ($data, $room) {

        $order = Order::create([
            'room_id' => $room->id,
            'room_number' => $room->room_number,
            'order_number' => Order::generateNumber(),
            'order_type' => $data['order_type'],
            'notes' => $data['notes'] ?? null,
            'status' => 'جديد',
        ]);

        foreach ($data['items'] as $item) {

            $service = Service::findOrFail($item['service_id']);

            abort_unless(
                $service->is_available,
                422,
                'الخدمة غير متاحة'
            );

            $order->items()->create([
                'service_id' => $service->id,
                'service_name' => $service->name,
                'quantity' => $item['quantity'],
                'unit_price' => $service->price,
            ]);
        }

        // إرسال تنبيه للمدير والموظفين
        Notification::send(
            User::whereIn('role', ['admin', 'employee'])->get(),
            new NewOrderNotification($order)
        );

        return response()->json(
            $order->load('items'),
            201
        );
    });
})->middleware('throttle:guest-orders');


// ======================================
// استقبال رسائل التواصل
// ======================================

Route::post('/contact', function (Request $request) {

    // الغرفة تُربط من رمز QR (token) الموثّق فقط، وليس من room_id أو رقم يكتبه الزائر،
    // حتى لا يُنسب أحد رسالته إلى غرفة أخرى.
    $data = $request->validate([
        'name' => 'required|string|max:150',
        'phone' => 'required|string|max:30',
        'email' => 'nullable|email',
        'subject' => 'required|string|max:200',
        'message' => 'required|string|max:5000',
        'token' => 'nullable|string|max:64',
    ]);

    $room = !empty($data['token'])
        ? Room::where('qr_token', $data['token'])->first()
        : null;

    abort_if(!empty($data['token']) && !$room, 403, 'رمز الغرفة غير صالح');

    $message = ContactMessage::create([
        ...collect($data)->except('token')->all(),
        'room_id' => $room?->id,
    ]);

    return response()->json($message->load('room:id,room_number'), 201);
})->middleware('throttle:guest-orders');


// ======================================
// المسارات التي تتطلب تسجيل الدخول
// ======================================

Route::middleware('auth:sanctum')->group(function () {

    // بيانات المستخدم
    Route::get('/me', [AuthController::class, 'me']);

    // تسجيل الخروج
    Route::post('/logout', [AuthController::class, 'logout']);


    // ======================================
    // التنبيهات
    // ======================================

    // عرض جميع التنبيهات
    Route::get('/notifications', function (Request $request) {
        // آخر 50 تنبيهًا تكفي للوحة الإدارة وتمنع تضخم الاستجابة مع الوقت
        return $request->user()->notifications()->latest()->limit(50)->get();
    });

    // قراءة تنبيه محدد
    Route::patch('/notifications/{id}/read', function (Request $request, $id) {

        $notification = $request->user()
            ->notifications()
            ->whereKey($id)
            ->firstOrFail();

        $notification->markAsRead();

        return response()->json([
            'success' => true,
            'message' => 'تمت قراءة التنبيه',
        ]);
    });

    // قراءة جميع التنبيهات
    Route::patch('/notifications/read-all', function (Request $request) {

        $request->user()->unreadNotifications()->update([
            'read_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تمت قراءة جميع التنبيهات',
        ]);
    });


    // ======================================
    // صلاحيات المدير والموظف
    // ======================================

    Route::middleware('role:admin,employee')->group(function () {

        // إدارة الغرف
        Route::apiResource('rooms', RoomController::class);

        // إدارة الخدمات
        // Public GET /services is registered above; protect only mutations and
        // individual service routes for the administration API.
        Route::apiResource('services', ServiceController::class)->except(['index']);

        // عرض جميع الخدمات (المفعلة والمعطلة) للوحة التحكم
        Route::get('/admin/services', [ServiceController::class, 'index']);

        // إعادة توليد الرمز السري للغرفة (عند تسرّب رمز QR)
        Route::post('/rooms/{room}/regenerate-token', [RoomController::class, 'regenerateToken']);


        // عرض جميع الطلبات
        Route::get('/orders', function () {

            return Order::with([
                'room',
                'items.service'
            ])->latest()->get();

        });


        // تحديث حالة الطلب
        Route::patch('/orders/{order}', function (Request $request, Order $order) {

            $data = $request->validate([
                'status' => 'required|in:جديد,قيد المعالجة,مكتمل,ملغي',
            ]);

            $order->update([
                'status' => $data['status'],
                'completed_at' => $data['status'] === 'مكتمل'
                    ? now()
                    : null,
            ]);

            return $order->load('room', 'items.service');
        });


        // رسائل التواصل
        Route::get('/messages', function () {
            return ContactMessage::with('room:id,room_number')->latest()->get();
        });


        // إحصائيات لوحة التحكم
        Route::get('/stats', function () {

            return [
                'rooms' => Room::count(),

                'available_rooms' => Room::where(
                    'status',
                    'متاحة'
                )->count(),

                'orders' => Order::count(),

                'new_orders' => Order::where(
                    'status',
                    'جديد'
                )->count(),

                'revenue' => DB::table('order_items')
                    ->join('orders', 'orders.id', '=', 'order_items.order_id')
                    ->where('orders.status', 'مكتمل')
                    ->sum(DB::raw('quantity * unit_price')),
            ];
        });

    });


    // ======================================
    // صلاحيات المدير فقط
    // ======================================

    Route::middleware('role:admin')->group(function () {


        // ======================================
        // التقارير والإحصائيات التفصيلية
        // ======================================

        Route::get('/reports', function (Request $request) {

            $filters = $request->validate([
                'from' => 'nullable|date',
                'to' => 'nullable|date|after_or_equal:from',
            ]);

            $orders = Order::query();

            if (!empty($filters['from'])) {
                $orders->whereDate('created_at', '>=', $filters['from']);
            }

            if (!empty($filters['to'])) {
                $orders->whereDate('created_at', '<=', $filters['to']);
            }

            $revenueQuery = DB::table('order_items')
                ->join('orders', 'orders.id', '=', 'order_items.order_id')
                ->where('orders.status', 'مكتمل');

            if (!empty($filters['from'])) {
                $revenueQuery->whereDate('orders.created_at', '>=', $filters['from']);
            }

            if (!empty($filters['to'])) {
                $revenueQuery->whereDate('orders.created_at', '<=', $filters['to']);
            }

            return response()->json([

                'total_orders' => (clone $orders)->count(),

                'new_orders' => (clone $orders)
                    ->where('status', 'جديد')->count(),

                'processing_orders' => (clone $orders)
                    ->where('status', 'قيد المعالجة')->count(),

                'completed_orders' => (clone $orders)
                    ->where('status', 'مكتمل')->count(),

                'cancelled_orders' => (clone $orders)
                    ->where('status', 'ملغي')->count(),

                'revenue' => $revenueQuery->sum(
                    DB::raw('order_items.quantity * order_items.unit_price')
                ),

                'orders' => $orders
                    ->with(['room', 'items'])
                    ->latest()
                    ->get(),

            ]);
        });


        // ======================================
        // تصدير التقارير إلى CSV
        // ======================================

        Route::get('/reports/export', function (Request $request) {

            $filters = $request->validate([
                'from' => 'nullable|date',
                'to' => 'nullable|date|after_or_equal:from',
            ]);

            $query = DB::table('orders')
                ->leftJoin('rooms', 'rooms.id', '=', 'orders.room_id')
                ->leftJoinSub(
                    DB::table('order_items')
                        ->select(
                            'order_id',
                            DB::raw('SUM(quantity * unit_price) as total')
                        )
                        ->groupBy('order_id'),
                    'totals',
                    'totals.order_id',
                    '=',
                    'orders.id'
                )
                ->select(
                    'orders.order_number',
                    DB::raw('COALESCE(orders.room_number, rooms.room_number) as room_number'),
                    'orders.order_type',
                    'orders.status',
                    DB::raw('COALESCE(totals.total, 0) as total'),
                    'orders.created_at',
                    'orders.completed_at'
                );

            if (!empty($filters['from'])) {
                $query->whereDate('orders.created_at', '>=', $filters['from']);
            }

            if (!empty($filters['to'])) {
                $query->whereDate('orders.created_at', '<=', $filters['to']);
            }

            return response()->streamDownload(function () use ($query) {

                $file = fopen('php://output', 'w');

                // دعم اللغة العربية في Excel
                fwrite($file, "\xEF\xBB\xBF");

                fputcsv($file, [
                    'رقم الطلب',
                    'رقم الغرفة',
                    'نوع الطلب',
                    'الحالة',
                    'الإجمالي',
                    'تاريخ الطلب',
                    'تاريخ الاكتمال',
                ]);

                foreach ($query->orderByDesc('orders.created_at')->cursor() as $order) {

                    fputcsv($file, [
                        $order->order_number,
                        $order->room_number,
                        $order->order_type,
                        $order->status,
                        $order->total,
                        $order->created_at,
                        $order->completed_at,
                    ]);
                }

                fclose($file);

            }, 'hotel-reports.csv', [
                'Content-Type' => 'text/csv; charset=UTF-8',
            ]);
        });


        // ======================================
        // إدارة الموظفين
        // ======================================

        Route::apiResource('employees', EmployeeController::class)
            ->only([
                'index',
                'store',
                'update',
                'destroy'
            ]);

    });

});

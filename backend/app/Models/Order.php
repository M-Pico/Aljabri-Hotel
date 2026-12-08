<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    protected $fillable = ['room_id', 'room_number', 'order_number', 'order_type', 'status', 'notes', 'completed_at'];

    protected $casts = ['completed_at' => 'datetime'];

    // رقم طلب فريد: التاريخ والوقت + 4 أرقام عشوائية، مع التحقق من عدم التكرار
    // (رقمان عشوائيان فقط كانا يتصادمان عند وصول عدة طلبات في نفس الثانية)
    public static function generateNumber(): string
    {
        do {
            $number = 'JH-' . now()->format('YmdHis') . random_int(1000, 9999);
        } while (static::where('order_number', $number)->exists());

        return $number;
    }

    public function room()
    {
        return $this->belongsTo(Room::class);
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Room extends Model
{
    // qr_token ليس ضمن fillable: يُولَّد تلقائياً ولا يُعدَّل من الطلبات
    protected $fillable = ['room_number', 'room_type', 'status', 'qr_code'];

    protected static function booted(): void
    {
        static::creating(function (Room $room) {
            if (empty($room->qr_token)) {
                $room->qr_token = static::generateToken();
            }
        });
    }

    public static function generateToken(): string
    {
        return Str::random(48);
    }

    public function orders()
    {
        return $this->hasMany(Order::class);
    }
}

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * إضافة رمز سري (qr_token) لكل غرفة بدلاً من الاعتماد على رقم الغرفة المكشوف.
     */
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->string('qr_token', 64)->nullable()->after('room_number');
        });

        // توليد رمز لكل غرفة موجودة مسبقاً
        DB::table('rooms')->whereNull('qr_token')->orderBy('id')->each(function ($room) {
            DB::table('rooms')->where('id', $room->id)->update([
                'qr_token' => Str::random(48),
            ]);
        });

        Schema::table('rooms', function (Blueprint $table) {
            $table->string('qr_token', 64)->nullable(false)->change();
            $table->unique('qr_token');
        });
    }

    public function down(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->dropUnique(['qr_token']);
            $table->dropColumn('qr_token');
        });
    }
};

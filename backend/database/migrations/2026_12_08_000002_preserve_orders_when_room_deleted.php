<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * حماية الطلبات التاريخية: حذف الغرفة لم يعد يحذف طلباتها.
     * - room_id يصبح nullable مع nullOnDelete بدلاً من cascadeOnDelete
     * - حفظ رقم الغرفة كنص ثابت (room_number) داخل الطلب
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('room_number', 30)->nullable()->after('room_id');
        });

        // تعبئة رقم الغرفة للطلبات الموجودة
        // استعلام فرعي بدلاً من UPDATE ... JOIN ليعمل على MySQL وعلى SQLite (قاعدة الاختبارات)
        DB::table('orders')->update([
            'room_number' => DB::raw('(select rooms.room_number from rooms where rooms.id = orders.room_id)'),
        ]);

        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign(['room_id']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedBigInteger('room_id')->nullable()->change();
            $table->foreign('room_id')->references('id')->on('rooms')->nullOnDelete();
        });
    }

    public function down(): void
    {
        // الطلبات التي فقدت غرفتها لا يمكن إعادتها لقيد NOT NULL
        DB::table('orders')->whereNull('room_id')->delete();

        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign(['room_id']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedBigInteger('room_id')->nullable(false)->change();
            $table->foreign('room_id')->references('id')->on('rooms')->cascadeOnDelete();
            $table->dropColumn('room_number');
        });
    }
};

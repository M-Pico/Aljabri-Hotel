<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * إضافة ترجمات اسم الخدمة ووصفها (en, fr, id, tr, uz) بصيغة JSON:
     * {"fr": {"name": "...", "description": "..."}, ...}
     * الاسم والوصف العربيان يبقيان في عمودي name و description كما هما.
     */
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->json('translations')->nullable()->after('description');
        });

        // تعبئة الخدمات الأساسية الموجودة فقط إن لم تكن لها ترجمات.
        $known = require database_path('data/core_service_translations.php');

        DB::table('services')->whereNull('translations')->orderBy('id')->each(function ($service) use ($known) {
            if (isset($known[$service->name])) {
                DB::table('services')->where('id', $service->id)->update([
                    'translations' => json_encode($known[$service->name], JSON_UNESCAPED_UNICODE),
                ]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('translations');
        });
    }
};

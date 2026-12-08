<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller; use App\Models\Service; use Illuminate\Http\Request;
class ServiceController extends Controller { public function guestIndex(){return Service::where('is_available',true)->orderBy('category')->orderBy('name')->get();} // للوحة التحكم: جميع الخدمات المفعلة والمعطلة، مع فلتر اختياري ?available=1|0
    public function index(Request $r){$q=Service::query();if($r->has('available')){$q->where('is_available',$r->boolean('available'));}return $q->orderBy('category')->orderBy('name')->get();} public function store(Request $r){$d=$r->validate(['name'=>'required|string|max:150','category'=>'required|in:خدمات الغرف,المغسلة,الكافيه','description'=>'nullable|string',...$this->translationRules(),'price'=>'required|numeric|min:0','image'=>'nullable|string','is_available'=>'boolean']);return Service::create($this->cleanTranslations($d));} public function show(Service $service){return $service;} public function update(Request $r,Service $service){$d=$r->validate(['name'=>'sometimes|string|max:150','category'=>'sometimes|in:خدمات الغرف,المغسلة,الكافيه','description'=>'nullable|string',...$this->translationRules(),'price'=>'sometimes|numeric|min:0','image'=>'nullable|string','is_available'=>'boolean']);$service->update($this->cleanTranslations($d));return $service;} public function destroy(Service $service){$service->delete();return response()->noContent();}

    // translations: {"fr": {"name": "...", "description": "..."}, ...} للغات المدعومة فقط
    private function translationRules(): array
    {
        return [
            'translations' => ['nullable', 'array:'.implode(',', Service::TRANSLATION_LOCALES)],
            'translations.*' => ['array:name,description'],
            'translations.*.name' => ['nullable', 'string', 'max:150'],
            'translations.*.description' => ['nullable', 'string', 'max:2000'],
        ];
    }

    // حذف القيم الفارغة؛ اللغة بلا نص تعرض النص العربي في واجهة النزيل
    private function cleanTranslations(array $data): array
    {
        if (! array_key_exists('translations', $data)) {
            return $data;
        }
        $clean = [];
        foreach ($data['translations'] ?? [] as $locale => $fields) {
            $fields = array_filter(array_map(fn ($v) => is_string($v) ? trim($v) : $v, $fields), fn ($v) => $v !== null && $v !== '');
            if ($fields) {
                $clean[$locale] = $fields;
            }
        }
        $data['translations'] = $clean ?: null;
        return $data;
    }
}

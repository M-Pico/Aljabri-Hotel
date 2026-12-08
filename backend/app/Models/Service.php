<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Service extends Model {
    // لغات الواجهة غير العربية التي تُخزَّن لها ترجمة الاسم والوصف في عمود translations
    public const TRANSLATION_LOCALES = ['en', 'fr', 'id', 'tr', 'uz'];

    protected $fillable=['name','category','description','translations','price','image','is_available'];
    protected $casts=['is_available'=>'boolean','price'=>'decimal:2','translations'=>'array'];
    public function orderItems(){return $this->hasMany(OrderItem::class);}
}

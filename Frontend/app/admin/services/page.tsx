"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { authHeaders, API_URL } from "../admin-auth";
import { languages, translatedLanguages, type TranslatedLanguage } from "../../i18n/config";

type ServiceTranslation = { name?: string | null; description?: string | null };
type Translations = Partial<Record<TranslatedLanguage, ServiceTranslation>>;
type Service = { id: number; name: string; category: string; description: string | null; price: string; image: string | null; is_available: boolean; translations: Translations | null };
type TranslationForm = Record<TranslatedLanguage, { name: string; description: string }>;
type FormData = { name: string; category: string; description: string; price: string; image: string; is_available: boolean; translations: TranslationForm };
type AvailabilityFilter = "all" | "1" | "0";

const categories = ["خدمات الغرف", "المغسلة", "الكافيه"];
const emptyTranslations = (): TranslationForm => Object.fromEntries(translatedLanguages.map((code) => [code, { name: "", description: "" }])) as TranslationForm;
const blank = (): FormData => ({ name: "", category: "خدمات الغرف", description: "", price: "0", image: "", is_available: true, translations: emptyTranslations() });
const languageLabel = (code: TranslatedLanguage) => languages.find((item) => item.code === code)!.label;

function toForm(service: Service): FormData {
  const translations = emptyTranslations();
  for (const code of translatedLanguages) {
    translations[code] = { name: service.translations?.[code]?.name ?? "", description: service.translations?.[code]?.description ?? "" };
  }
  return { name: service.name, category: service.category, description: service.description || "", price: String(service.price), image: service.image || "", is_available: service.is_available, translations };
}

/** يرسل فقط اللغات التي أُدخل لها نص؛ اللغات الفارغة تعرض النص العربي للنزيل. */
function toPayload(form: FormData) {
  const translations: Translations = {};
  for (const code of translatedLanguages) {
    const name = form.translations[code].name.trim();
    const description = form.translations[code].description.trim();
    if (name || description) translations[code] = { name: name || null, description: description || null };
  }
  return { ...form, price: Number(form.price), translations: Object.keys(translations).length ? translations : null };
}

const translatedCount = (service: Service) => translatedLanguages.filter((code) => service.translations?.[code]?.name).length;

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("الكل");
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState<FormData>(blank);
  const [activeLanguage, setActiveLanguage] = useState<TranslatedLanguage>("en");

  // مسار الإدارة يعرض جميع الخدمات (المفعلة والمعطلة) مع فلتر ?available=1|0 اختياري.
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = availability === "all" ? "" : `?available=${availability}`;
      const r = await fetch(`${API_URL}/admin/services${params}`, { headers: authHeaders(), cache: "no-store" });
      if (!r.ok) throw Error((await r.json().catch(() => null))?.message || "تعذر تحميل الخدمات");
      setServices(await r.json());
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر الاتصال بالخادم"); }
    finally { setLoading(false); }
  }, [availability]);
  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => services.filter((s) => {
    const haystack = [s.name, s.description || "", ...translatedLanguages.flatMap((code) => [s.translations?.[code]?.name || "", s.translations?.[code]?.description || ""])].join(" ").toLocaleLowerCase();
    return haystack.includes(query.toLocaleLowerCase()) && (category === "الكل" || s.category === category);
  }), [services, query, category]);
  const disabledCount = services.filter((s) => !s.is_available).length;

  function openModal(service?: Service) { setEditing(service || null); setForm(service ? toForm(service) : blank()); setActiveLanguage("en"); setError(""); setNotice(""); setIsModalOpen(true); }
  function closeModal() { if (saving) return; setIsModalOpen(false); setEditing(null); setForm(blank()); }
  function setTranslation(code: TranslatedLanguage, field: "name" | "description", value: string) {
    setForm((current) => ({ ...current, translations: { ...current.translations, [code]: { ...current.translations[code], [field]: value } } }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault(); setSaving(true); setError("");
    try {
      const r = await fetch(`${API_URL}/services${editing ? `/${editing.id}` : ""}`, { method: editing ? "PUT" : "POST", headers: authHeaders(), body: JSON.stringify(toPayload(form)) });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw Error(d?.message || "تعذر حفظ الخدمة");
      setNotice(editing ? "تم تحديث الخدمة" : "تمت إضافة الخدمة");
      setIsModalOpen(false); setEditing(null); setForm(blank());
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر الحفظ"); }
    finally { setSaving(false); }
  }

  async function toggleAvailability(s: Service) {
    setToggling(s.id); setError(""); setNotice("");
    try {
      const r = await fetch(`${API_URL}/services/${s.id}`, { method: "PUT", headers: authHeaders(), body: JSON.stringify({ is_available: !s.is_available }) });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw Error(d?.message || "تعذر تحديث حالة الخدمة");
      setNotice(s.is_available ? `تم تعطيل خدمة «${s.name}»؛ لن تظهر للنزلاء.` : `تمت إعادة تفعيل خدمة «${s.name}» وأصبحت متاحة للطلب.`);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحديث الحالة"); }
    finally { setToggling(null); }
  }

  async function remove(s: Service) {
    if (!window.confirm(`هل تريد حذف خدمة «${s.name}»؟ يمكنك بدلًا من ذلك تعطيلها وإعادة تفعيلها لاحقًا.`)) return;
    setError(""); setNotice("");
    try {
      const r = await fetch(`${API_URL}/services/${s.id}`, { method: "DELETE", headers: authHeaders() });
      if (!r.ok) { const d = await r.json().catch(() => null); throw Error(d?.message || "تعذر حذف الخدمة"); }
      setNotice("تم حذف الخدمة"); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر الحذف"); }
  }

  return <div className="rooms-page">
    <div className="rooms-heading"><div><p className="page-eyebrow">كتالوج الفندق</p><h2>إدارة الخدمات</h2><p>تحكم في الخدمات والأسعار والتوفر وترجمات الأسماء والأوصاف.</p></div><button className="admin-primary add-room-button" onClick={() => openModal()}>＋ إضافة خدمة</button></div>
    {notice && <p className="room-notice success" role="status">{notice}</p>}
    {error && !isModalOpen && <p className="room-notice error" role="alert">{error}</p>}
    <div className="room-toolbar">
      <input aria-label="بحث الخدمات" placeholder="ابحث باسم الخدمة أو الوصف (بأي لغة)" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select aria-label="تصفية التصنيف" value={category} onChange={(e) => setCategory(e.target.value)}><option>الكل</option>{categories.map((x) => <option key={x}>{x}</option>)}</select>
      <select aria-label="تصفية التوفر" value={availability} onChange={(e) => setAvailability(e.target.value as AvailabilityFilter)}><option value="all">كل الحالات</option><option value="1">المتاحة فقط</option><option value="0">المعطلة فقط</option></select>
      <span>{shown.length} خدمة{availability === "all" && disabledCount > 0 ? ` · ${disabledCount} معطلة` : ""}</span>
    </div>
    {loading ? <div className="room-state">جارٍ تحميل الخدمات…</div>
      : error && services.length === 0 ? <div className="room-state"><b>تعذر تحميل الخدمات</b><button className="table-action" onClick={() => void load()}>إعادة المحاولة</button></div>
      : shown.length === 0 ? <div className="room-state"><b>لا توجد خدمات مطابقة</b><p>أضف خدمة أو غيّر عوامل البحث.</p></div>
      : <div className="service-grid">{shown.map((s) => <article className={`service-card ${s.is_available ? "" : "service-card-disabled"}`} key={s.id}>
          {s.image ? <img src={s.image} alt="" /> : <div className="service-image-placeholder">✧</div>}
          <div className="service-card-body">
            <div className="service-card-title"><div><small>{s.category}</small><h3>{s.name}</h3></div><span className={`availability ${s.is_available ? "available" : "unavailable"}`}>{s.is_available ? "متاحة" : "معطلة"}</span></div>
            <p>{s.description || "لا يوجد وصف"}</p>
            <div className="service-meta"><strong>{Number(s.price).toLocaleString("ar-SA")} ر.س</strong><span className="translation-count" title="عدد اللغات المترجم لها اسم الخدمة">الترجمات {translatedCount(s)}/{translatedLanguages.length}</span></div>
            <div className="service-actions">
              <button className="table-action" onClick={() => openModal(s)}>تعديل</button>
              <button className={`table-action ${s.is_available ? "" : "enable"}`} disabled={toggling === s.id} onClick={() => void toggleAvailability(s)}>{toggling === s.id ? "…" : s.is_available ? "تعطيل" : "إعادة التفعيل"}</button>
              <button className="table-action danger" onClick={() => void remove(s)}>حذف</button>
            </div>
          </div>
        </article>)}</div>}
    {isModalOpen && <div className="room-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
      <form className="room-modal service-modal" role="dialog" aria-modal="true" aria-labelledby="service-modal-title" onSubmit={submit}>
        <button type="button" className="modal-close" aria-label="إغلاق" onClick={closeModal}>×</button>
        <h3 id="service-modal-title">{editing ? "تعديل الخدمة" : "إضافة خدمة"}</h3>
        <label>اسم الخدمة (العربية)<input autoFocus required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>التصنيف<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>الوصف (العربية)<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <fieldset className="translation-fields">
          <legend>الترجمات <small>اختيارية؛ أي لغة فارغة تعرض النص العربي للنزيل</small></legend>
          <div className="translation-tabs" role="tablist">{translatedLanguages.map((code) => <button key={code} type="button" role="tab" aria-selected={activeLanguage === code} className={activeLanguage === code ? "active" : ""} onClick={() => setActiveLanguage(code)}>{languageLabel(code)}{form.translations[code].name.trim() ? " ✓" : ""}</button>)}</div>
          <div dir="ltr" lang={activeLanguage} className="translation-panel">
            <label>Name — {languageLabel(activeLanguage)}<input maxLength={150} value={form.translations[activeLanguage].name} placeholder={form.name} onChange={(e) => setTranslation(activeLanguage, "name", e.target.value)} /></label>
            <label>Description — {languageLabel(activeLanguage)}<textarea rows={2} maxLength={2000} value={form.translations[activeLanguage].description} placeholder={form.description} onChange={(e) => setTranslation(activeLanguage, "description", e.target.value)} /></label>
          </div>
        </fieldset>
        <label>السعر<input type="number" min="0" step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
        <label>رابط الصورة<input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} /></label>
        <label className="availability-toggle"><input type="checkbox" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} /> الخدمة متاحة للطلب</label>
        {error && <p className="room-notice error">{error}</p>}
        <div className="room-modal-actions"><button type="button" className="table-action" disabled={saving} onClick={closeModal}>إلغاء</button><button className="admin-primary" disabled={saving}>{saving ? "جارٍ الحفظ…" : "حفظ الخدمة"}</button></div>
      </form>
    </div>}
  </div>;
}

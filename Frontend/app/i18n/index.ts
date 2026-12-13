import ar, { type MessageKey, type Messages } from "./locales/ar";
import en, { values as enValues } from "./locales/en";
import fr, { values as frValues } from "./locales/fr";
import id, { values as idValues } from "./locales/id";
import tr, { values as trValues } from "./locales/tr";
import uz, { values as uzValues } from "./locales/uz";
import { languageInfo, type LanguageCode } from "./config";

export * from "./config";
export type { MessageKey };

const dictionaries: Record<LanguageCode, Partial<Messages>> = { ar, en, fr, id, tr, uz };
const valueDictionaries: Record<LanguageCode, Record<string, string>> = { ar: {}, en: enValues, fr: frValues, id: idValues, tr: trValues, uz: uzValues };

export type TranslateParams = Record<string, string | number>;

function interpolate(template: string, params?: TranslateParams) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/**
 * يترجم مفتاحًا ثابتًا. عند غياب الترجمة يُعرض النص العربي الأصلي (fallback)،
 * ولا تُعرض أبدًا رسالة "الترجمة غير متاحة".
 */
export function translate(language: LanguageCode, key: MessageKey, params?: TranslateParams) {
  const text = dictionaries[language][key] ?? ar[key] ?? key;
  return interpolate(text, params);
}

export function isMessageKey(value: string): value is MessageKey {
  return Object.prototype.hasOwnProperty.call(ar, value);
}

/** نص خطأ للعرض: إن كانت رسالته مفتاح ترجمة تُترجم، وإلا تُعرض كما أرسلها الخادم. */
export function translateError(language: LanguageCode, error: unknown, fallback: MessageKey) {
  if (!(error instanceof Error) || !error.message) return translate(language, fallback);
  const params = (error as Error & { params?: TranslateParams }).params;
  return isMessageKey(error.message) ? translate(language, error.message, params) : error.message;
}

/** يترجم قيمة عربية قادمة من قاعدة البيانات (مثل حالة الطلب)؛ وإلا يعيدها كما هي. */
export function translateValue(language: LanguageCode, value: string | null | undefined) {
  if (!value) return "";
  return valueDictionaries[language][value] ?? value;
}

export function formatNumber(language: LanguageCode, value: number) {
  return value.toLocaleString(languageInfo(language).intl);
}

export function formatDateTime(language: LanguageCode, value: string | Date) {
  return new Date(value).toLocaleString(languageInfo(language).intl);
}

/** وقت معالجة متوقع بالدقائق كما يعيده GET /api/hotel-info. */
export type ProcessingTime = { min: number; max: number };

/** يعرض وقت المعالجة بلغة النزيل: بالساعات إن كان من مضاعفات 60 دقيقة، وإلا بالدقائق. */
export function formatProcessingTime(language: LanguageCode, eta: ProcessingTime) {
  const inHours = eta.min >= 60 && eta.min % 60 === 0 && eta.max % 60 === 0;
  const unit = inHours ? 60 : 1;
  const min = formatNumber(language, eta.min / unit);
  const max = formatNumber(language, eta.max / unit);
  if (eta.min === eta.max) return translate(language, inHours ? "eta.hours" : "eta.minutes", { n: max });
  return translate(language, inHours ? "eta.hoursRange" : "eta.minutesRange", { min, max });
}

/** ترجمات الخدمة المخزنة في قاعدة البيانات (عمود translations). */
export type ServiceTranslations = Partial<Record<Exclude<LanguageCode, "ar">, { name?: string | null; description?: string | null }>> | null;

export function localizedServiceField(
  language: LanguageCode,
  service: { name: string; description?: string | null; translations?: ServiceTranslations },
  field: "name" | "description",
) {
  const original = field === "name" ? service.name : service.description ?? "";
  if (language === "ar") return original;
  return service.translations?.[language]?.[field]?.trim() || original;
}

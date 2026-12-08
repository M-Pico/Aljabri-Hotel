// اللغات المدعومة في موقع النزلاء (6 لغات). العربية هي لغة المصدر.
export const languages = [
  { code: "ar", label: "العربية", short: "AR", dir: "rtl", intl: "ar-SA" },
  { code: "en", label: "English", short: "EN", dir: "ltr", intl: "en-US" },
  { code: "fr", label: "Français", short: "FR", dir: "ltr", intl: "fr-FR" },
  { code: "id", label: "Indonesia", short: "ID", dir: "ltr", intl: "id-ID" },
  { code: "tr", label: "Türkçe", short: "TR", dir: "ltr", intl: "tr-TR" },
  { code: "uz", label: "O‘zbekcha", short: "UZ", dir: "ltr", intl: "uz-Latn-UZ" },
] as const;

export type LanguageCode = (typeof languages)[number]["code"];
export type TranslatedLanguage = Exclude<LanguageCode, "ar">;

export const DEFAULT_LANGUAGE: LanguageCode = "ar";
export const translatedLanguages = languages.filter((item) => item.code !== "ar").map((item) => item.code) as TranslatedLanguage[];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return languages.some((item) => item.code === value);
}

export function languageInfo(code: LanguageCode) {
  return languages.find((item) => item.code === code)!;
}

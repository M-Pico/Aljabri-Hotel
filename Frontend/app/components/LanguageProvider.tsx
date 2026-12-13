"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  DEFAULT_LANGUAGE,
  formatDateTime,
  formatNumber,
  formatProcessingTime,
  isLanguageCode,
  languageInfo,
  languages,
  localizedServiceField,
  translate,
  translateError,
  translateValue,
  type LanguageCode,
  type MessageKey,
  type ProcessingTime,
  type ServiceTranslations,
  type TranslateParams,
} from "../i18n";

export { languages, type LanguageCode };

const STORAGE_KEY = "hotel-language";
const CHANGE_EVENT = "hotel-language-change";

const pageTitleKeys: Record<string, MessageKey> = {
  "/": "meta.title.home",
  "/services": "meta.title.services",
  "/my-orders": "meta.title.myOrders",
  "/contact": "meta.title.contact",
  "/services/rooms": "meta.title.rooms",
  "/services/laundry": "meta.title.laundry",
  "/services/cafe": "meta.title.cafe",
  "/services/wifi": "meta.title.wifi",
};

type LanguageContextValue = {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  t: (key: MessageKey, params?: TranslateParams) => string;
  tv: (value: string | null | undefined) => string;
  te: (error: unknown, fallback: MessageKey) => string;
  formatNumber: (value: number) => string;
  formatDateTime: (value: string | Date) => string;
  processingTime: (eta: ProcessingTime) => string;
  serviceName: (service: { name: string; translations?: ServiceTranslations }) => string;
  serviceDescription: (service: { name: string; description?: string | null; translations?: ServiceTranslations }) => string;
};

function buildContext(language: LanguageCode, setLanguage: (language: LanguageCode) => void): LanguageContextValue {
  return {
    language,
    setLanguage,
    t: (key, params) => translate(language, key, params),
    tv: (value) => translateValue(language, value),
    te: (error, fallback) => translateError(language, error, fallback),
    formatNumber: (value) => formatNumber(language, value),
    formatDateTime: (value) => formatDateTime(language, value),
    processingTime: (eta) => formatProcessingTime(language, eta),
    serviceName: (service) => localizedServiceField(language, service, "name"),
    serviceDescription: (service) => localizedServiceField(language, service, "description"),
  };
}

const LanguageContext = createContext<LanguageContextValue>(buildContext(DEFAULT_LANGUAGE, () => undefined));

function subscribe(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

function readLanguage(): LanguageCode {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return isLanguageCode(saved) ? saved : DEFAULT_LANGUAGE;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const language = useSyncExternalStore<LanguageCode>(subscribe, readLanguage, () => DEFAULT_LANGUAGE);

  const setLanguage = useCallback((next: LanguageCode) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  // اتجاه الصفحة ولغتها؛ النصوص نفسها تُترجم في المكونات عبر t().
  useEffect(() => {
    const info = languageInfo(language);
    document.documentElement.lang = info.code;
    document.documentElement.dir = info.dir;
  }, [language]);

  const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/$/, "");
  const value = useMemo(() => buildContext(language, setLanguage), [language, setLanguage]);
  // React يرفع <title> و<meta> إلى <head> ويحدّثهما عند تغيير اللغة أو الصفحة.
  return <LanguageContext.Provider value={value}>
    <title>{translate(language, pageTitleKeys[normalizedPath] ?? "meta.title.home")}</title>
    <meta name="description" content={translate(language, "meta.description")} />
    {children}
  </LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

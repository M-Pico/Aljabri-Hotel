"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageProvider";
import type { MessageKey } from "../i18n";
import { loadHotelInfo, type HotelInfo, type HotelPhoneKey, type ProcessingKind } from "../services/guest-api";

// المعلومات العامة للفندق (الأرقام، البريد، أوقات المعالجة، رابط التقييم) لا تحتاج رمز غرفة،
// فتُجلب مرة واحدة وتُشارك بين الصفحات والمكونات. القيم نفسها من backend/.env ← config/hotel.php.
let publicInfo: Promise<HotelInfo> | null = null;

function loadPublicHotelInfo() {
  publicInfo ??= loadHotelInfo(null).catch((error) => {
    publicInfo = null; // لا نحتفظ بالفشل؛ المحاولة التالية تعيد الطلب
    throw error;
  });
  return publicInfo;
}

export function usePublicHotelInfo() {
  const [state, setState] = useState<{ info: HotelInfo | null; failed: boolean }>({ info: null, failed: false });
  useEffect(() => {
    let live = true;
    loadPublicHotelInfo()
      .then((info) => { if (live) setState({ info, failed: false }); })
      .catch(() => { if (live) setState({ info: null, failed: true }); });
    return () => { live = false; };
  }, []);
  return { ...state, loading: !state.info && !state.failed };
}

/** الوقت المتوقع لتنفيذ طلبات قسم ما؛ لا يُعرض شيء إن لم يُضبط في الخادم. */
export function ProcessingTimeBadge({ kind, tone = "light", showNote = false, className = "" }: { kind: ProcessingKind; tone?: "light" | "dark"; showNote?: boolean; className?: string }) {
  const { t, processingTime } = useLanguage();
  const { info } = usePublicHotelInfo();
  const eta = info?.processing_times?.[kind];
  if (!eta) return null;
  const box = tone === "dark" ? "border-white/20 bg-white/10 text-white" : "border-[#A8B9A5] bg-[#F0F3ED] text-[#234C45]";
  const muted = tone === "dark" ? "text-white/70" : "text-[#77766F]";
  return <div className={`rounded-xl border px-4 py-3 text-sm ${box} ${className}`} role="note">
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1"><span aria-hidden="true">⏱</span><span className={muted}>{t("eta.label")}:</span><b>{processingTime(eta)}</b></p>
    {showNote && <p className={`mt-1 text-xs leading-6 ${muted}`}>{t("eta.note")}</p>}
  </div>;
}

/** أرقام الاستقبال والأقسام بالترتيب المعروض للنزيل. */
export const hotelPhoneLabels: { key: HotelPhoneKey; label: MessageKey }[] = [
  { key: "reception", label: "wifi.phoneReception" },
  { key: "housekeeping", label: "wifi.phoneHousekeeping" },
  { key: "laundry", label: "wifi.phoneLaundry" },
  { key: "cafe", label: "wifi.phoneCafe" },
  { key: "security", label: "wifi.phoneSecurity" },
  { key: "emergency", label: "wifi.phoneEmergency" },
];

/** رابط tel: من الرقم كما كُتب في .env (يُبقي الأرقام و+ فقط). */
export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** قائمة أرقام الأقسام مع زر اتصال مباشر (tel:)؛ الرقم غير المضبوط يظهر كـ "سيتم إضافتها قريبًا". */
export function HotelPhoneList({ phones, loading, tone = "light", keys }: { phones: HotelInfo["phones"] | undefined; loading: boolean; tone?: "light" | "dark"; keys?: HotelPhoneKey[] }) {
  const { t } = useLanguage();
  const rows = keys ? hotelPhoneLabels.filter((row) => keys.includes(row.key)) : hotelPhoneLabels;
  const dark = tone === "dark";
  return <ul className={`divide-y ${dark ? "divide-white/15" : "divide-[#F0ECE3]"}`}>
    {rows.map(({ key, label }) => {
      const phone = phones?.[key] ?? null;
      return <li key={key} className="flex items-center justify-between gap-3 py-3 text-sm">
        <span className={dark ? "text-[#E8DED0]" : "text-[#77766F]"}>{t(label)}</span>
        {loading ? <span>…</span> : phone
          ? <a dir="ltr" href={telHref(phone)} aria-label={`${t("wifi.call")} ${t(label)}: ${phone}`}
              className={`rounded-xl px-4 py-2 font-semibold transition ${dark ? "bg-white/10 text-white hover:bg-white/20" : "bg-[#F0F3ED] text-[#234C45] hover:bg-[#DDE5D8]"}`}>📞 {phone}</a>
          : <span className={`text-xs ${dark ? "text-white/60" : "text-[#A19D92]"}`}>{t("wifi.pending")}</span>}
      </li>;
    })}
  </ul>;
}

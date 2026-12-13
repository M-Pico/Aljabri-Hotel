"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useLanguage } from "../../components/LanguageProvider";
import { useGuestRoom } from "../../components/guest-room";
import { HotelPhoneList } from "../../components/hotel-info";
import { loadHotelInfo, type HotelInfo } from "../guest-api";

// لا توجد قيم ثابتة هنا: اسم الشبكة وكلمة المرور والمواعيد والأرقام ورابط التقييم
// تُقرأ من الباك إند (backend/.env ← config/hotel.php ← GET /api/hotel-info).

/** نص رمز QR للواي فاي بالصيغة القياسية التي تفهمها كاميرات iOS وAndroid. */
function wifiQrPayload(ssid: string, password: string) {
  // الأحرف \ ; , : " لها معنى في الصيغة، فتُسبق بشرطة مائلة عكسية.
  const escape = (value: string) => value.replace(/([\\;,:"])/g, "\\$1");
  return `WIFI:T:WPA;S:${escape(ssid)};P:${escape(password)};;`;
}

export default function WifiPage() {
  const { t, te } = useLanguage();
  const room = useGuestRoom();
  const [copied, setCopied] = useState(false);
  const [info, setInfo] = useState<HotelInfo | null>(null);
  const [error, setError] = useState<unknown>(null);

  const token = room.status === "valid" ? room.token : null;
  const waitingForRoom = room.status === "checking";
  useEffect(() => {
    if (waitingForRoom) return;
    let live = true;
    loadHotelInfo(token)
      .then((value) => { if (live) { setInfo(value); setError(null); } })
      .catch((e) => { if (live) setError(e); });
    return () => { live = false; };
  }, [token, waitingForRoom]);

  const loading = !info && !error;
  const wifiName = info?.wifi?.ssid ?? null;
  const wifiPassword = info?.wifi?.password ?? null;
  const roomVerified = !!info?.room_verified;
  const pending = <span className="font-normal text-[#A19D92]">{t("wifi.pending")}</span>;

  // يُولَّد رمز QR محليًا في المتصفح (مكتبة qrcode)، فلا تُرسل كلمة المرور لأي خدمة خارجية.
  const qrPayload = wifiName && wifiPassword ? wifiQrPayload(wifiName, wifiPassword) : null;
  const [qr, setQr] = useState<{ payload: string; src: string } | null>(null);
  useEffect(() => {
    if (!qrPayload) return;
    let live = true;
    QRCode.toDataURL(qrPayload, { width: 360, margin: 1, errorCorrectionLevel: "M" })
      .then((src) => { if (live) setQr({ payload: qrPayload, src }); })
      .catch(() => { if (live) setQr(null); });
    return () => { live = false; };
  }, [qrPayload]);
  const qrSrc = qr && qr.payload === qrPayload ? qr.src : null;

  async function copyPassword() {
    if (!wifiPassword) return;
    try {
      await navigator.clipboard.writeText(wifiPassword);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      alert(t("wifi.copyFailed"));
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F4ED] px-5 py-14 md:px-10 md:py-20">
      <div className="mx-auto max-w-5xl">
        <div className="mb-12 text-center">
          <span className="mb-4 inline-block text-xs font-semibold tracking-[4px] text-[#A8B9A5]">
            STAY CONNECTED
          </span>
          <h1 className="mb-5 text-3xl font-bold text-[#234C45] md:text-5xl">
            {t("wifi.title")}
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-8 text-[#77766F] md:text-base">
            {t("wifi.intro")}
          </p>
        </div>

        <div className="overflow-hidden rounded-[30px] bg-white shadow-[0_15px_50px_rgba(35,76,69,0.08)] md:grid md:grid-cols-2">
          <div className="relative flex min-h-[280px] flex-col items-center justify-center overflow-hidden bg-[#234C45] px-8 py-12 text-center text-white">
            <div className="absolute -end-16 -top-16 h-56 w-56 rounded-full border border-white/10" />
            <div className="absolute -bottom-24 -start-16 h-64 w-64 rounded-full border border-white/10" />

            {qrSrc ? <>
              <div className="relative mb-6 rounded-2xl bg-white p-3 shadow-lg">
                <img src={qrSrc} alt={t("wifi.qrAlt", { ssid: wifiName ?? "" })} width={208} height={208} className="h-52 w-52" />
              </div>
              <h2 className="relative mb-3 text-2xl font-bold">{t("wifi.qrTitle")}</h2>
              <p className="relative max-w-xs text-sm leading-7 text-white/70">{t("wifi.qrHint")}</p>
            </> : <>
              <div className="relative mb-7 flex h-28 w-28 items-center justify-center rounded-full border border-white/20 bg-white/10">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  className="h-14 w-14"
                >
                  <path d="M2 8.8a15.5 15.5 0 0 1 20 0" />
                  <path d="M5 12a11 11 0 0 1 14 0" />
                  <path d="M8.5 15.5a5.5 5.5 0 0 1 7 0" />
                  <circle cx="12" cy="19" r="1" fill="currentColor" />
                </svg>
              </div>

              <h2 className="relative mb-3 text-2xl font-bold">
                {t("wifi.heroTitle")}
              </h2>
              <p className="relative max-w-xs text-sm leading-7 text-white/70">
                {t("wifi.heroText")}
              </p>
            </>}
          </div>

          <div className="px-6 py-10 md:px-10 md:py-12">
            <div className="mb-8">
              <p className="mb-3 text-xs font-semibold tracking-wider text-[#A8B9A5]">
                NETWORK DETAILS
              </p>
              <h3 className="text-xl font-bold text-[#234C45]">
                {t("wifi.detailsTitle")}
              </h3>
            </div>

            {error ? <p role="alert" className="mb-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{te(error, "wifi.loadFailed")}</p>
              : !loading && !roomVerified && <p className="mb-5 rounded-2xl border border-dashed border-[#A8B9A5] bg-[#F0F3ED] p-4 text-sm leading-7 text-[#234C45]">{t("wifi.scanForCredentials")}</p>}

            <div className="mb-5 rounded-2xl border border-[#E8DED0] bg-[#F7F4ED] p-5">
              <p className="mb-2 text-xs text-[#89877F]">{t("wifi.networkName")}</p>
              <div className="flex items-center justify-between gap-3">
                <span dir="ltr" className="font-semibold text-[#234C45]">
                  {loading ? "…" : wifiName ?? (roomVerified ? pending : "••••••")}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs text-[#234C45]">
                  Wi-Fi
                </span>
              </div>
            </div>

            <div className="mb-7 rounded-2xl border border-[#E8DED0] bg-[#F7F4ED] p-5">
              <p className="mb-2 text-xs text-[#89877F]">{t("wifi.password")}</p>
              <div className="flex items-center justify-between gap-3">
                <span dir="ltr" className="font-semibold tracking-wider text-[#234C45]">
                  {loading ? "…" : wifiPassword ?? (roomVerified ? pending : "••••••••")}
                </span>
                <button
                  onClick={copyPassword}
                  disabled={!wifiPassword}
                  className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    copied
                      ? "bg-[#A8B9A5] text-[#234C45]"
                      : "bg-[#234C45] text-white hover:bg-[#315E54] disabled:cursor-not-allowed disabled:opacity-40"
                  }`}
                >
                  {copied ? t("wifi.copied") : t("wifi.copy")}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E8DED0] px-5 py-5">
              <h4 className="mb-4 font-bold text-[#234C45]">
                {t("wifi.howTo")}
              </h4>
              <ol className="space-y-3 text-sm leading-7 text-[#77766F]">
                <li>{t("wifi.step1")}</li>
                <li>{t("wifi.step2")}</li>
                <li>{t("wifi.step3")}</li>
              </ol>
            </div>

            <p className="mt-6 text-center text-xs leading-6 text-[#A19D92]">
              {t("wifi.help")}
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-[30px] bg-white p-7 shadow-[0_15px_50px_rgba(35,76,69,0.06)] md:p-9">
            <p className="mb-3 text-xs font-semibold tracking-wider text-[#A8B9A5]">YOUR STAY</p>
            <h3 className="mb-6 text-xl font-bold text-[#234C45]">{t("wifi.stayTitle")}</h3>
            <div className="rounded-2xl border border-[#E8DED0] bg-[#F7F4ED] p-5">
              <p className="mb-2 text-xs text-[#89877F]">{t("wifi.checkOut")}</p>
              <p className="text-lg font-semibold text-[#234C45]">
                {loading ? "…" : info?.check_out_time ? <span>{t("wifi.checkOutValue", { time: info.check_out_time })}</span> : pending}
              </p>
            </div>

            <h4 className="mb-4 mt-8 font-bold text-[#234C45]">{t("wifi.contactsTitle")}</h4>
            <HotelPhoneList phones={info?.phones} loading={loading} />
          </section>

          <section className="flex flex-col justify-between rounded-[30px] bg-[#234C45] p-7 text-white md:p-9">
            <div>
              <p className="mb-3 text-xs font-semibold tracking-wider text-[#A8B9A5]">YOUR FEEDBACK</p>
              <h3 className="mb-4 text-xl font-bold">{t("wifi.reviewTitle")}</h3>
              <p className="text-sm leading-7 text-white/75">{t("wifi.reviewText")}</p>
            </div>
            {info?.review_url
              ? <a href={info.review_url} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-[#A8B9A5] px-6 py-4 text-sm font-bold text-[#234C45] transition hover:bg-[#DDE5D8]">★ {t("wifi.reviewButton")}</a>
              : <p className="mt-8 rounded-xl border border-white/20 px-6 py-4 text-center text-sm text-white/60">{loading ? "…" : t("wifi.pending")}</p>}
          </section>
        </div>
      </div>
    </main>
  );
}

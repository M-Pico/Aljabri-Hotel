"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "../../components/LanguageProvider";
import { markGuestRoomInvalid, useGuestRoom } from "../../components/guest-room";
import { ProcessingTimeBadge } from "../../components/hotel-info";
import { isRoomTokenRejected, loadGuestServices, submitGuestOrder, type GuestService } from "../guest-api";

export default function RoomsPage() {
  const { t, te, formatNumber, serviceName, serviceDescription } = useLanguage();
  const room = useGuestRoom();
  const roomReady = room.status === "valid";
  const [services, setServices] = useState<GuestService[]>([]);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    loadGuestServices("خدمات الغرف").then(setServices).catch(setError).finally(() => setLoading(false));
  }, []);

  const totalItems = Object.values(quantities).reduce((a, b) => a + b, 0);
  const totalPrice = services.reduce((a, s) => a + Number(s.price) * (quantities[s.id] || 0), 0);
  const change = (id: number, n: number) => setQuantities((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) + n) }));

  async function submit() {
    if (!roomReady) { setError(new Error("common.scanQrRequired")); return; }
    if (!totalItems) { setError(new Error("common.selectAtLeastOne")); return; }
    setSending(true); setError(null);
    try {
      const items = services.filter((s) => quantities[s.id] > 0).map((s) => ({ service_id: s.id, quantity: quantities[s.id] }));
      const result = await submitGuestOrder(room.token, "خدمات الغرف", items, notes);
      alert(`${t("common.orderSent")}${result.order_number ? ` · ${result.order_number}` : ""}`);
      setQuantities({}); setNotes("");
    } catch (e) {
      if (isRoomTokenRejected(e)) { markGuestRoomInvalid(); setError(new Error("common.invalidRoomToken")); }
      else setError(e);
    } finally { setSending(false); }
  }

  const errorText = error ? te(error, "common.submitFailed") : "";
  const currency = t("common.currency");

  return (
    <main className="min-h-screen bg-[#F7F4ED] px-5 py-14 md:px-10 md:py-20"><div className="mx-auto max-w-6xl">
      <header className="mb-12 text-center"><span className="mb-4 inline-block text-xs font-semibold tracking-[4px] text-[#A8B9A5]">ROOM SERVICES</span><h1 className="mb-5 text-3xl font-bold text-[#234C45] md:text-5xl">{t("service.rooms")}</h1><p className="mx-auto max-w-xl text-sm leading-8 text-[#77766F] md:text-base">{t("rooms.intro")}</p></header>
      <div className="mb-10 grid overflow-hidden rounded-[30px] bg-white shadow-[0_15px_50px_rgba(35,76,69,0.07)] md:grid-cols-2"><div className="relative min-h-[260px]"><img src="https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200" alt={t("rooms.heroAlt")} className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-[#172E29]/80 to-transparent" /><div className="absolute bottom-8 end-8 text-white"><p className="mb-3 text-xs tracking-[3px] text-white/70">YOUR COMFORT</p><h2 className="text-3xl font-bold">{t("rooms.heroTitle")}</h2></div></div><div className="flex flex-col justify-center p-8 md:p-12"><span className="text-xs font-semibold tracking-[3px] text-[#A8B9A5]">ROOM SERVICES</span><h3 className="mb-4 mt-3 text-2xl font-bold text-[#234C45]">{t("rooms.panelTitle")}</h3><p className="text-sm leading-8 text-[#89877F]">{t("rooms.panelText")}</p><ProcessingTimeBadge kind="rooms" showNote className="mt-6" /></div></div>
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <section><div className="mb-6"><span className="text-xs font-semibold tracking-[3px] text-[#A8B9A5]">SERVICE MENU</span><h3 className="mt-2 text-2xl font-bold text-[#234C45]">{t("rooms.menuTitle")}</h3></div>
          <div className="space-y-4">{loading ? <p className="rounded-2xl bg-white p-8 text-center">{t("common.loadingServices")}</p> : services.length === 0 ? <p className="rounded-2xl bg-white p-8 text-center text-[#89877F]">{errorText || t("rooms.empty")}</p> : services.map((s) => <article key={s.id} className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-[#E8DED0] bg-white p-5 shadow-sm transition hover:shadow-md md:p-6"><div className="min-w-0 flex-1"><h4 className="mb-2 font-bold text-[#234C45]">{serviceName(s)}</h4><p className="text-xs text-[#89877F]">{serviceDescription(s) || t("rooms.defaultDesc")}</p><p className="mt-2 text-sm font-bold text-[#234C45]">{formatNumber(Number(s.price))} {currency}</p></div><div className="flex items-center gap-3"><button aria-label={t("common.decreaseItem", { name: serviceName(s) })} onClick={() => change(s.id, -1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DED0] text-lg text-[#234C45] hover:bg-[#F7F4ED]">−</button><span className="min-w-6 text-center font-bold text-[#234C45]">{quantities[s.id] || 0}</span><button aria-label={t("common.increaseItem", { name: serviceName(s) })} onClick={() => change(s.id, 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#234C45] text-lg text-white hover:bg-[#315E54]">+</button></div></article>)}</div>
        </section>
        <aside className="h-fit rounded-[30px] bg-[#234C45] p-7 text-white shadow-lg lg:sticky lg:top-28"><span className="text-xs font-semibold tracking-[3px] text-[#A8B9A5]">YOUR ORDER</span><h3 className="mb-7 mt-3 text-2xl font-bold">{t("common.orderSummary")}</h3><div className="mb-7 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm">{roomReady ? t("common.room", { room: room.roomNumber }) : t("common.scanQrShort")}</div>
          <div className="mb-6 space-y-4">{services.filter((s) => quantities[s.id] > 0).map((s) => <div key={s.id} className="flex items-center justify-between gap-3 border-b border-white/15 pb-3 text-sm"><span className="text-white/80">{serviceName(s)} × {quantities[s.id]} · {formatNumber(Number(s.price) * quantities[s.id])} {currency}</span><button aria-label={t("common.removeItem", { name: serviceName(s) })} title={t("common.removeProduct")} onClick={() => change(s.id, -quantities[s.id])} className="rounded-full px-2 text-lg text-red-200 hover:bg-white/10">×</button></div>)}{totalItems === 0 && <p className="rounded-xl bg-white/10 p-4 text-center text-xs text-white/70">{t("common.noServiceSelected")}</p>}</div>
          <div className="mb-6 border-t border-white/20 pt-5"><label className="mb-2 block text-sm text-white/80">{t("common.notes")}</label><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="w-full resize-none rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none placeholder:text-white/50 focus:border-[#A8B9A5]" placeholder={t("common.notesPlaceholder")} /></div>
          <div className="mb-7 flex items-center justify-between border-t border-white/20 pt-5"><span className="text-sm text-white/70">{t("common.total")}</span><span className="text-2xl font-bold">{formatNumber(totalPrice)} {currency}</span></div>
          {errorText && services.length > 0 && <p role="alert" className="mb-3 text-sm text-red-200">{errorText}</p>}
          <button disabled={loading || sending || !roomReady || !totalItems} onClick={() => void submit()} className="w-full rounded-xl bg-[#A8B9A5] py-4 font-bold text-[#234C45] hover:bg-[#DDE5D8] disabled:opacity-50">{sending ? t("common.sending") : t("rooms.submit")}</button>
        </aside>
      </div>
    </div></main>
  );
}

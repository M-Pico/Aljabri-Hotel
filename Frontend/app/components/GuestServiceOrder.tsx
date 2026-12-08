"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageProvider";
import { markGuestRoomInvalid, useGuestRoom } from "./guest-room";
import { GUEST_API, isRoomTokenRejected, submitGuestOrder, type GuestService } from "../services/guest-api";

// نموذج طلب خدمة عام (غير مستخدم حاليًا في الصفحات)، محدَّث ليرسل رمز الغرفة السري.
export default function GuestServiceOrder({ category, title }: { category: string; title: string }) {
  const { t, te, formatNumber, serviceName } = useLanguage();
  const room = useGuestRoom();
  const roomReady = room.status === "valid";
  const [services, setServices] = useState<GuestService[]>([]);
  const [selected, setSelected] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`${GUEST_API}/services`, { headers: { Accept: "application/json" } })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const all: GuestService[] = await r.json();
        const list = all.filter((s) => s.is_available && (category === "wifi" ? s.category === "خدمات الغرف" && /دعم فني للشبكة/i.test(s.name) : s.category === category));
        setServices(list);
        if (list[0]) setSelected(String(list[0].id));
      })
      .catch(() => setMessage(t("common.loadServicesFailed")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  async function submit() {
    setMessage("");
    if (!roomReady) { setMessage(t("common.scanQrRequired")); return; }
    if (!selected) { setMessage(t("guestOrder.noService")); return; }
    setBusy(true);
    try {
      const orderType = (category === "wifi" ? "خدمات الغرف" : category) as GuestService["category"];
      const d = await submitGuestOrder(room.token, orderType, [{ service_id: Number(selected), quantity }], notes);
      setMessage(t("guestOrder.received", { number: d.order_number ?? "" }));
      setNotes("");
    } catch (e) {
      if (isRoomTokenRejected(e)) { markGuestRoomInvalid(); setMessage(t("common.invalidRoomToken")); }
      else setMessage(te(e, "common.submitFailed"));
    } finally { setBusy(false); }
  }

  return <section className="mx-auto mt-8 max-w-2xl rounded-3xl border border-[#E8DED0] bg-white p-6 shadow-sm"><p className="mb-2 text-xs tracking-widest text-[#A8B9A5]">{title}</p>{roomReady ? <p className="mb-5 text-sm text-[#234C45]">{t("guestOrder.linkedRoom")} <b>{room.roomNumber}</b></p> : <p className="mb-5 rounded-xl bg-[#F7F4ED] p-3 text-sm text-[#8a6345]">{t("guestOrder.scanBefore")}</p>}{services.length > 0 && <><label className="mb-2 block text-sm text-[#234C45]">{t("guestOrder.service")}<select className="mt-2 w-full rounded-xl border border-[#E8DED0] p-3" value={selected} onChange={(e) => setSelected(e.target.value)}>{services.map((s) => <option key={s.id} value={s.id}>{serviceName(s)} · {formatNumber(Number(s.price))} {t("common.currency")}</option>)}</select></label><div className="my-4 flex items-center gap-4"><span className="text-sm">{t("guestOrder.quantity")}</span><button className="rounded-lg bg-[#234C45] px-3 py-1 text-white" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button><b>{quantity}</b><button className="rounded-lg bg-[#234C45] px-3 py-1 text-white" onClick={() => setQuantity((q) => q + 1)}>＋</button></div><textarea className="mb-4 w-full rounded-xl border border-[#E8DED0] p-3" placeholder={t("guestOrder.notesOptional")} value={notes} onChange={(e) => setNotes(e.target.value)} /></>}<button disabled={busy || services.length === 0} onClick={() => void submit()} className="w-full rounded-xl bg-[#234C45] px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? t("common.sendingOrder") : t("common.submitOrder")}</button>{message && <p role="status" className="mt-4 text-center text-sm text-[#234C45]">{message}</p>}</section>;
}

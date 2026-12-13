"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "../components/LanguageProvider";
import { markGuestRoomInvalid, useGuestRoom } from "../components/guest-room";
import type { ServiceTranslations } from "../i18n";
import { ProcessingTimeBadge } from "../components/hotel-info";
import { GUEST_API, processingKindByOrderType } from "../services/guest-api";

type OrderItem = { id: number; service_name: string; quantity: number; unit_price: string; service?: { name: string; translations?: ServiceTranslations } | null };
type Order = { id: number; order_number: string; order_type: string; status: string; room_number: string | null; notes: string | null; created_at: string; items: OrderItem[] };

export default function MyOrdersPage() {
  const { t, te, tv, formatNumber, formatDateTime, serviceName } = useLanguage();
  const room = useGuestRoom();
  // النتيجة مرتبطة بالرمز الذي جُلبت له؛ "جارٍ التحميل" = لم تصل نتيجة الرمز الحالي بعد.
  const [result, setResult] = useState<{ token: string; orders: Order[]; error: string } | null>(null);
  const canLoad = !!room.token && room.status !== "checking";

  useEffect(() => {
    if (!canLoad) return;
    let live = true;
    const token = room.token;
    fetch(`${GUEST_API}/guest/orders?token=${encodeURIComponent(token)}`, { headers: { Accept: "application/json" }, cache: "no-store" })
      .then(async (response) => {
        if (response.status === 404) { markGuestRoomInvalid(); return; }
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.message || "orders.loadFailed");
        if (live) setResult({ token, orders: data, error: "" });
      })
      .catch((e) => { if (live) setResult({ token, orders: [], error: e instanceof Error ? e.message : "common.connectionFailed" }); });
    return () => { live = false; };
  }, [canLoad, room.token]);

  const current = result && result.token === room.token ? result : null;
  const orders = current?.orders ?? [];
  const error = current?.error ? te(new Error(current.error), "orders.loadFailed") : "";
  const loading = room.status === "checking" || (canLoad && !current);
  const hasRoom = room.status === "valid";
  const currency = t("common.currency");
  // الوقت المتوقع يظهر للطلبات التي لم تُنجز بعد فقط
  const isActive = (order: Order) => order.status === "جديد" || order.status === "قيد المعالجة";
  const itemName = (item: OrderItem) => (item.service ? serviceName({ name: item.service_name, translations: item.service.translations }) : item.service_name);

  return (
    <main className="min-h-screen bg-[#F7F4ED] px-5 py-16 md:px-10"><div className="mx-auto max-w-5xl">
      <header className="mb-10 text-center"><p className="mb-3 text-xs tracking-[3px] text-[#A8B9A5]">{t("orders.eyebrow")}</p><h1 className="text-4xl font-bold text-[#234C45]">{t("nav.myOrders")}</h1><p className="mt-4 text-[#77766F]">{hasRoom ? t("orders.roomOrders", { room: room.roomNumber }) : t("orders.scanToView")}</p></header>
      {error && <p className="rounded-xl bg-red-50 p-4 text-center text-red-700">{error}</p>}
      {loading ? <p className="py-12 text-center">{t("orders.loading")}</p> : hasRoom && orders.length === 0 && !error ? <p className="rounded-2xl bg-white p-10 text-center text-[#77766F]">{t("orders.empty")}</p> : hasRoom && <section className="space-y-4">{orders.map((o) => <article key={o.id} className="rounded-2xl border border-[#E8DED0] bg-white p-6"><div className="flex flex-wrap justify-between gap-3"><div><b className="text-[#234C45]">{o.order_number}</b><p className="mt-2 text-sm">{tv(o.order_type)}</p></div><span className="h-fit rounded-full bg-[#EDF2EB] px-4 py-2 text-sm text-[#234C45]">{tv(o.status)}</span></div><p className="mt-4 text-xs text-[#89877F]">{formatDateTime(o.created_at)}</p>{isActive(o) && processingKindByOrderType[o.order_type] && <ProcessingTimeBadge kind={processingKindByOrderType[o.order_type]!} className="mt-3" />}<div className="mt-4 border-t border-[#E8DED0] pt-3">{o.items?.map((i) => <p key={i.id} className="py-1 text-sm">{itemName(i)} × {i.quantity} · {formatNumber(Number(i.unit_price) * i.quantity)} {currency}</p>)}</div>{o.notes && <p className="mt-2 text-sm text-gray-600">{t("orders.notes", { notes: o.notes.split(" — ").map(tv).join(" — ") })}</p>}</article>)}</section>}
      <div className="mt-9 text-center"><Link href="/services" className="inline-block rounded-xl bg-[#234C45] px-6 py-3 text-white">{t("orders.newRequest")}</Link></div>
    </div></main>
  );
}

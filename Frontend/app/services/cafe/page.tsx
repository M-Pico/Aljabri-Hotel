"use client";

import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../components/LanguageProvider";
import { markGuestRoomInvalid, useGuestRoom } from "../../components/guest-room";
import { ProcessingTimeBadge } from "../../components/hotel-info";
import type { MessageKey } from "../../i18n";
import { isRoomTokenRejected, loadGuestServices, submitGuestOrder, type GuestService } from "../guest-api";

const fallbackCafeImage = "/ser3.png";
const imageByName: Record<string, string> = {
  "حلا تشوكلت": "/chocolate-dessert.png",
  "عصير أفوكادو": "/avocado-juice.png",
  "عصير كوكتيل": "/cocktail-juice.png",
  "قهوة سوداء": "/black-coffee.png",
  "كابتشينو": "/cappuccino.png",
  "كوكيز": "/cookies.png",
};
const otherCafeImages = ["https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?auto=format&fit=crop&w=1200&q=85", "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=1200&q=85"];

type CafeCategory = "hot" | "cold" | "food";
type CafeProduct = Omit<GuestService, "category"> & { image: string; category: CafeCategory };
const categoryLabels: Record<CafeCategory | "all", MessageKey> = { all: "cafe.categoryAll", hot: "cafe.categoryHot", cold: "cafe.categoryCold", food: "cafe.categoryFood" };
const categories = ["all", "hot", "cold", "food"] as const;

// قيمة طريقة الاستلام تُرسل للموظفين ضمن الملاحظات بالعربية، والتسمية تُعرض بلغة النزيل.
const deliveryOptions: { value: string; label: MessageKey }[] = [
  { value: "إلى الغرفة", label: "cafe.deliveryRoom" },
  { value: "الاستلام من الكافيه", label: "cafe.deliveryPickup" },
];

// التصنيف يُستنتج من الاسم العربي الأصلي للخدمة (لا يتأثر بلغة العرض).
// المشروبات تُفحص أولًا حتى لا تقع القهوة والكابتشينو في قسم المأكولات/الحلويات أبدًا؛
// "آيس/مثلج/بارد" تسبق القهوة كي يبقى "آيس لاتيه" مثلًا ضمن المشروبات الباردة.
const COLD_DRINK = /عصير|آيس|مثلج|بارد|سموذي|ميلك ?شيك|موهيتو/;
const HOT_DRINK = /قهوة|كابتشينو|كابوتشينو|لاتيه|اسبريسو|إسبريسو|موكا|أمريكانو|امريكانو|شاي|شوكولاتة ساخنة/;
const FOOD = /حلويات|حلى|حلا|كيك|كرواسون|كوكيز|ساندويتش|معجنات|بسكويت/;
function categorize(name: string): CafeCategory {
  if (COLD_DRINK.test(name)) return "cold";
  if (HOT_DRINK.test(name)) return "hot";
  if (FOOD.test(name)) return "food";
  return "hot";
}

export default function CafePage() {
  const { t, te, formatNumber, serviceName, serviceDescription } = useLanguage();
  const room = useGuestRoom();
  const roomReady = room.status === "valid";
  const [products, setProducts] = useState<CafeProduct[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [delivery, setDelivery] = useState(deliveryOptions[0].value);
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("all");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    loadGuestServices("الكافيه")
      .then((rows) => setProducts(rows.map((p, i) => ({ ...p, image: imageByName[p.name] || p.image || otherCafeImages[i % otherCafeImages.length], category: categorize(p.name) }))))
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  const filteredProducts = useMemo(() => (category === "all" ? products : products.filter((p) => p.category === category)), [category, products]);
  const totalItems = Object.values(cart).reduce((sum, q) => sum + q, 0);
  const totalPrice = products.reduce((sum, p) => sum + Number(p.price) * (cart[p.id] || 0), 0);
  function changeQuantity(id: number, amount: number) {
    setCart((previous) => {
      const updated = { ...previous };
      const q = (updated[id] || 0) + amount;
      if (q <= 0) delete updated[id]; else updated[id] = q;
      return updated;
    });
  }

  async function submitOrder() {
    if (!roomReady) { alert(t("common.scanQrRequired")); return; }
    if (!totalItems) { alert(t("cafe.addProducts")); return; }
    setSending(true); setError(null);
    try {
      const items = products.filter((p) => cart[p.id] > 0).map((p) => ({ service_id: p.id, quantity: cart[p.id] }));
      const order = await submitGuestOrder(room.token, "الكافيه", items, [delivery, notes].filter(Boolean).join(" — "));
      alert(`${t("common.orderSent")}${order.order_number ? ` · ${order.order_number}` : ""}`);
      setCart({}); setNotes("");
    } catch (e) {
      if (isRoomTokenRejected(e)) { markGuestRoomInvalid(); setError(new Error("common.invalidRoomToken")); }
      else setError(e);
    } finally { setSending(false); }
  }

  const errorText = error ? te(error, "common.submitFailed") : "";
  const currency = t("common.currency");

  return (
    <main className="min-h-screen bg-[#F7F4ED] px-5 py-14 md:px-10 md:py-20"><div className="mx-auto max-w-7xl">
      <div className="mb-12 text-center"><span className="mb-4 inline-block text-xs font-semibold tracking-[4px] text-[#A8B9A5]">THE HOTEL CAFE</span><h1 className="mb-5 text-3xl font-bold text-[#234C45] md:text-5xl">{t("service.cafe")}</h1><p className="mx-auto max-w-xl text-sm leading-8 text-[#77766F] md:text-base">{t("cafe.intro")}</p></div>
      <div className="relative mb-12 overflow-hidden rounded-[30px]"><img src="https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=1600" alt={t("cafe.heroAlt")} className="h-[280px] w-full object-cover md:h-[380px]" /><div className="absolute inset-0 bg-gradient-to-l from-[#172E29]/80 via-[#172E29]/30 to-transparent" /><div className="absolute bottom-8 end-7 text-white md:bottom-14 md:end-14"><p className="mb-3 text-xs tracking-[4px] text-white/70">A MOMENT TO ENJOY</p><h2 className="mb-3 text-3xl font-bold md:text-5xl">{t("cafe.heroTitle")}</h2><p className="text-sm text-white/80">{t("cafe.heroText")}</p></div></div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5"><div><span className="text-xs font-semibold tracking-[3px] text-[#A8B9A5]">OUR MENU</span><h3 className="mt-2 text-2xl font-bold text-[#234C45]">{t("cafe.menuTitle")}</h3></div><div className="flex items-center gap-3 rounded-full border border-[#E8DED0] bg-white px-5 py-3 text-sm text-[#234C45]">{t("cafe.cart")} <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-[#234C45] px-2 text-xs text-white">{totalItems}</span></div></div>
      <ProcessingTimeBadge kind="cafe" showNote className="mb-8" />
      <div className="mb-8 flex flex-wrap gap-3">{categories.map((c) => <button key={c} onClick={() => setCategory(c)} className={`rounded-full px-6 py-3 text-sm transition ${category === c ? "bg-[#234C45] font-semibold text-white" : "border border-[#E8DED0] bg-white text-[#234C45] hover:bg-[#F0F3ED]"}`}>{t(categoryLabels[c])}</button>)}</div>
      {loading ? <p className="py-12 text-center text-[#234C45]">{t("cafe.loading")}</p> : error && products.length === 0 ? <p role="alert" className="py-8 text-center text-red-700">{errorText}</p> : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{filteredProducts.map((product) => <div key={product.id} className="overflow-hidden rounded-[25px] border border-[#E8DED0] bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"><div className="relative aspect-square overflow-hidden bg-[#F7F4ED]"><img src={product.image} alt={serviceName(product)} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = fallbackCafeImage; }} className="h-full w-full object-contain p-3 transition duration-300" /><span className="absolute end-4 top-4 rounded-full bg-white/95 px-4 py-2 text-xs font-semibold text-[#234C45]">{t(categoryLabels[product.category])}</span></div><div className="p-5"><div className="mb-3 flex items-center justify-between gap-3"><h4 className="font-bold text-[#234C45]">{serviceName(product)}</h4><span className="shrink-0 text-sm font-bold text-[#234C45]">{formatNumber(Number(product.price))} {currency}</span></div><p className="mb-5 text-xs leading-6 text-[#89877F]">{serviceDescription(product)}</p><div className="flex items-center justify-between"><button onClick={() => changeQuantity(product.id, 1)} className="rounded-xl bg-[#234C45] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#315E54]">{t("cafe.addToCart")}</button>{cart[product.id] > 0 && <div className="flex items-center gap-3"><button aria-label={t("common.decreaseItem", { name: serviceName(product) })} onClick={() => changeQuantity(product.id, -1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8DED0] text-[#234C45]">−</button><span className="font-bold text-[#234C45]">{cart[product.id]}</span><button aria-label={t("common.increaseItem", { name: serviceName(product) })} onClick={() => changeQuantity(product.id, 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F0F3ED] text-[#234C45]">+</button></div>}</div></div></div>)}</div>}
      <section className="mx-auto mt-16 w-full max-w-2xl rounded-[30px] bg-[#234C45] p-7 text-white shadow-lg">
        <span className="text-xs font-semibold tracking-[3px] text-[#A8B9A5]">YOUR ORDER</span>
        <h3 className="mb-7 mt-3 text-2xl font-bold">{t("common.orderSummary")}</h3>
        <div className="mb-7 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm">{roomReady ? t("common.room", { room: room.roomNumber }) : t("common.scanQrShort")}</div>
        <div className="mb-6 space-y-4">{products.filter((p) => cart[p.id] > 0).map((p) => <div key={p.id} className="flex items-center justify-between gap-3 border-b border-white/15 pb-3 text-sm"><div><p className="font-semibold text-white">{serviceName(p)}</p><p className="mt-1 text-white/70">{formatNumber(Number(p.price) * cart[p.id])} {currency}</p></div><div className="flex items-center gap-2"><button aria-label={t("common.decreaseItem", { name: serviceName(p) })} onClick={() => changeQuantity(p.id, -1)} className="rounded-full border border-white/30 px-3 py-1">−</button><span>{cart[p.id]}</span><button aria-label={t("common.increaseItem", { name: serviceName(p) })} onClick={() => changeQuantity(p.id, 1)} className="rounded-full border border-white/30 px-3 py-1">+</button><button aria-label={t("common.removeItem", { name: serviceName(p) })} onClick={() => changeQuantity(p.id, -cart[p.id])} className="rounded-full px-2 text-lg text-red-200 hover:bg-white/10">×</button></div></div>)}{totalItems === 0 && <p className="rounded-xl bg-white/10 p-4 text-center text-xs leading-6 text-white/70">{t("cafe.emptyCart")}</p>}</div>
        <label className="mb-2 block text-sm text-white/80">{t("cafe.deliveryMethod")}</label><select value={delivery} onChange={(e) => setDelivery(e.target.value)} className="mb-6 w-full rounded-xl border border-white/20 bg-[#234C45] px-4 py-3 text-sm text-white">{deliveryOptions.map((option) => <option key={option.value} value={option.value}>{t(option.label)}</option>)}</select>
        <label className="mb-2 block text-sm text-white/80">{t("common.notes")}</label><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder={t("common.notesPlaceholder")} className="mb-6 w-full resize-none rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none placeholder:text-white/50 focus:border-[#A8B9A5]" />
        <div className="mb-7 flex items-center justify-between border-t border-white/20 pt-5"><span className="text-sm text-white/70">{t("common.total")}</span><span className="text-2xl font-bold">{formatNumber(totalPrice)} {currency}</span></div>
        {errorText && products.length > 0 && <p role="alert" className="mb-3 text-sm text-red-200">{errorText}</p>}
        <button onClick={() => void submitOrder()} disabled={sending || loading || !roomReady || !totalItems} className="w-full rounded-xl bg-[#A8B9A5] py-4 font-bold text-[#234C45] transition hover:bg-[#DDE5D8] disabled:opacity-50">{sending ? t("common.sendingOrder") : t("common.submitOrder")}</button>
      </section>
    </div></main>
  );
}

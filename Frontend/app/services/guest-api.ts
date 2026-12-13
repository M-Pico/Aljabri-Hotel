import type { ProcessingTime, ServiceTranslations } from "../i18n";

export const GUEST_API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

export type GuestService = {
  id: number;
  name: string;
  category: "خدمات الغرف" | "المغسلة" | "الكافيه";
  description: string | null;
  price: number | string;
  image: string | null;
  is_available: boolean;
  translations?: ServiceTranslations;
};

/** خطأ يحمل مفتاح ترجمة حتى تعرضه الصفحة بلغة النزيل. */
export class GuestApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly params?: Record<string, string | number>,
  ) {
    super(message);
  }
}

/** رفض الخادم لرمز الغرفة (أُعيد توليده أو غير صالح). */
export function isRoomTokenRejected(error: unknown) {
  return error instanceof GuestApiError && (error.status === 403 || error.status === 404);
}

export async function loadGuestServices(category: GuestService["category"]) {
  const url = `${GUEST_API}/services`;
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
  } catch {
    throw new GuestApiError("common.serverUnreachable", undefined, { url });
  }
  if (!response.ok) throw new GuestApiError("common.servicesHttpError", response.status, { status: response.status, url });
  const body = await response.json();
  const all: GuestService[] = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  return all.filter((service) => service.is_available && service.category === category);
}

/** يرسل الطلب بالرمز السري للغرفة (token)؛ الباك إند لم يعد يقبل room_number. */
export async function submitGuestOrder(token: string, category: GuestService["category"], items: { service_id: number; quantity: number }[], notes: string) {
  let response: Response;
  try {
    response = await fetch(`${GUEST_API}/orders`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ token, order_type: category, items, notes }),
    });
  } catch {
    throw new GuestApiError("common.connectionFailed");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new GuestApiError(data?.message || "common.submitFailed", response.status);
  return data as { order_number?: string };
}

/** معلومات الإقامة (GET /hotel-info). القيم الحقيقية تُضبط في backend/.env عبر config/hotel.php. */
export type HotelInfo = {
  wifi: { ssid: string | null; password: string | null } | null;
  room_verified: boolean;
  check_out_time: string | null;
  phones: Partial<Record<HotelPhoneKey, string | null>>;
  email: string | null;
  /** أوقات المعالجة المتوقعة بالدقائق لكل قسم؛ null إن لم تُضبط. */
  processing_times: Partial<Record<ProcessingKind, ProcessingTime | null>>;
  review_url: string | null;
};

export type HotelPhoneKey = "reception" | "housekeeping" | "laundry" | "cafe" | "security" | "emergency";
export type ProcessingKind = "rooms" | "laundry" | "cafe";

/** نوع الطلب المحفوظ بالعربية ← قسم وقت المعالجة. */
export const processingKindByOrderType: Record<string, ProcessingKind | undefined> = {
  "خدمات الغرف": "rooms",
  "المغسلة": "laundry",
  "الكافيه": "cafe",
};

export async function loadHotelInfo(token: string | null): Promise<HotelInfo> {
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  let response: Response;
  try {
    response = await fetch(`${GUEST_API}/hotel-info${query}`, { headers: { Accept: "application/json" }, cache: "no-store" });
  } catch {
    throw new GuestApiError("wifi.loadFailed");
  }
  if (!response.ok) throw new GuestApiError("wifi.loadFailed", response.status);
  return response.json();
}

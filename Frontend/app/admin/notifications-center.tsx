"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { API_URL, authHeaders } from "./admin-auth";

// تنبيهات Laravel (جدول notifications) كما يعيدها GET /api/notifications.
export type AdminNotification = {
  id: string;
  type: string;
  data: { title?: string; message?: string; order_id?: number; order_number?: string; order_type?: string; room_id?: number | null; room_number?: string | null };
  read_at: string | null;
  created_at: string;
};

type NotificationsState = {
  items: AdminNotification[];
  unread: number;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
};

// تحديث دوري: لا يوجد بث فوري (WebSocket) في الباك إند حاليًا، لذا نستعلم كل 20 ثانية
// وعند عودة التبويب إلى الواجهة.
const POLL_MS = 20_000;

const NotificationsContext = createContext<NotificationsState | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/notifications`, { headers: authHeaders(), cache: "no-store" });
      if (!response.ok) throw new Error("تعذر تحميل التنبيهات");
      setItems(await response.json());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void reload(); }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") void reload(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [reload]);

  const markRead = useCallback(async (id: string) => {
    const now = new Date().toISOString();
    setItems((old) => old.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: now } : n)));
    const response = await fetch(`${API_URL}/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH", headers: authHeaders() }).catch(() => null);
    if (!response?.ok) { setError("تعذر تحديث حالة التنبيه"); await reload(); }
  }, [reload]);

  const markAllRead = useCallback(async () => {
    const now = new Date().toISOString();
    setItems((old) => old.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    const response = await fetch(`${API_URL}/notifications/read-all`, { method: "PATCH", headers: authHeaders() }).catch(() => null);
    if (!response?.ok) { setError("تعذر تحديث التنبيهات"); await reload(); }
  }, [reload]);

  const unread = items.filter((n) => !n.read_at).length;
  return <NotificationsContext.Provider value={{ items, unread, loading, error, reload, markRead, markAllRead }}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error("useNotifications must be used inside NotificationsProvider");
  return value;
}

function timeAgo(value: string) {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `قبل ${minutes} د`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `قبل ${hours} س`;
  return new Date(value).toLocaleDateString("ar-SA");
}

export function NotificationItem({ n, onOpen }: { n: AdminNotification; onOpen?: () => void }) {
  const { markRead } = useNotifications();
  const room = n.data.room_number ? ` · الغرفة ${n.data.room_number}` : "";
  return <li className={`notif-item ${n.read_at ? "" : "unread"}`}>
    <Link href="/admin/orders" onClick={() => { if (!n.read_at) void markRead(n.id); onOpen?.(); }}>
      <b>{n.data.title || "تنبيه"}</b>
      <span>{n.data.message || ""}{n.data.order_type ? ` · ${n.data.order_type}` : ""}{room}</span>
      <time dateTime={n.created_at} title={new Date(n.created_at).toLocaleString("ar-SA")}>{timeAgo(n.created_at)}</time>
    </Link>
    {!n.read_at && <button type="button" className="notif-read" onClick={() => void markRead(n.id)} title="تحديد كمقروء" aria-label="تحديد كمقروء">✓</button>}
  </li>;
}

export function NotificationsBell() {
  const { items, unread, error, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  return <div className="notif-bell" ref={box}>
    <button type="button" className="notif-trigger" aria-expanded={open} aria-label={`التنبيهات${unread ? ` (${unread} غير مقروء)` : ""}`} onClick={() => setOpen((v) => !v)}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/></svg>
      {unread > 0 && <span className="notif-count">{unread > 99 ? "99+" : unread}</span>}
    </button>
    {open && <div className="notif-panel" role="dialog" aria-label="التنبيهات">
      <header><b>التنبيهات</b>{unread > 0 && <button type="button" className="table-action" onClick={() => void markAllRead()}>تحديد الكل كمقروء</button>}</header>
      {error && <p className="room-notice error">{error}</p>}
      {items.length === 0 ? <p className="empty-note notif-empty">لا توجد تنبيهات</p> : <ul className="notif-list">{items.slice(0, 8).map((n) => <NotificationItem key={n.id} n={n} onOpen={() => setOpen(false)} />)}</ul>}
      <footer><Link href="/admin/notifications" onClick={() => setOpen(false)}>عرض كل التنبيهات ←</Link></footer>
    </div>}
  </div>;
}

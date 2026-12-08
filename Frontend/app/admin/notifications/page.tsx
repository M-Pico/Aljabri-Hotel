"use client";

import { useState } from "react";
import { NotificationItem, useNotifications } from "../notifications-center";

export default function NotificationsPage() {
  const { items, unread, loading, error, reload, markAllRead } = useNotifications();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const shown = filter === "unread" ? items.filter((n) => !n.read_at) : items;

  return <div className="rooms-page">
    <div className="rooms-heading">
      <div><p className="page-eyebrow">متابعة فورية</p><h2>التنبيهات</h2><p>تنبيهات الطلبات الجديدة الواردة من النزلاء، تتحدث تلقائيًا كل 20 ثانية.</p></div>
      <div className="flex gap-2"><button className="table-action" onClick={() => void reload()}>تحديث</button>{unread > 0 && <button className="table-action enable" onClick={() => void markAllRead()}>تحديد الكل كمقروء ({unread})</button>}</div>
    </div>
    {error && <p className="room-notice error" role="alert">{error}</p>}
    <div className="room-toolbar">
      <select aria-label="تصفية التنبيهات" value={filter} onChange={(e) => setFilter(e.target.value as "all" | "unread")}><option value="all">كل التنبيهات</option><option value="unread">غير المقروءة</option></select>
      <span>{shown.length} تنبيه · {unread} غير مقروء</span>
    </div>
    {loading ? <div className="room-state">جارٍ تحميل التنبيهات…</div>
      : shown.length === 0 ? <div className="room-state">{filter === "unread" ? "لا توجد تنبيهات غير مقروءة" : "لا توجد تنبيهات"}</div>
      : <ul className="notif-list notif-page">{shown.map((n) => <NotificationItem key={n.id} n={n} />)}</ul>}
  </div>;
}

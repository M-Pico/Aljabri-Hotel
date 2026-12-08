"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { API_URL, currentUser, TOKEN_KEY, USER_KEY, type AdminUser } from "./admin-auth";
import { NotificationsBell, NotificationsProvider } from "./notifications-center";

const links = [
  ["الرئيسية", "/admin", "⌂"], ["الغرف", "/admin/rooms", "▦"],
  ["الطلبات", "/admin/orders", "▤"], ["التنبيهات", "/admin/notifications", "◉"], ["الخدمات", "/admin/services", "✧"],
  ["الموظفون", "/admin/staff", "♙"], ["الرسائل", "/admin/messages", "✉"],
  ["التقارير", "/admin/reports", "▥"], ["الإعدادات", "/admin/settings", "⚙"],
];

// صفحات المدير فقط (يقابلها role:admin في الباك إند). المطابقة بالبادئة حتى تشمل
// المسارات الفرعية والمسارات البديلة تحت /admin/dashboard/* (مثل /admin/dashboard/staff).
const ADMIN_ONLY = ["/admin/staff", "/admin/settings", "/admin/reports"];
function isAdminOnlyPath(pathname: string) {
  const path = pathname.replace(/\/+$/, "").replace(/^\/admin\/dashboard(?=\/|$)/, "/admin");
  return ADMIN_ONLY.some((base) => path === base || path.startsWith(`${base}/`));
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname(); const router = useRouter();
  const isLogin = pathname === "/admin/login";
  const [user, setUser] = useState<AdminUser | null>(null);
  const [ready, setReady] = useState(isLogin);

  useEffect(() => {
    if (isLogin) return;
    let live = true;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) { router.replace("/admin/login"); return; }
    currentUser(token).then((value) => {
      if (!live) return;
      if (value.role !== "admin" && isAdminOnlyPath(pathname)) {
        setUser(null); setReady(false);
        router.replace("/admin"); return;
      }
      localStorage.setItem(USER_KEY, JSON.stringify(value));
      setUser(value); setReady(true);
    }).catch(() => {
      localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY);
      router.replace("/admin/login");
    });
    return () => { live = false; };
  }, [isLogin, pathname, router]);

  async function logout() {
    const token = localStorage.getItem(TOKEN_KEY);
    try { if (token) await fetch(`${API_URL}/logout`, { method: "POST", headers: { Accept: "application/json", Authorization: `Bearer ${token}` } }); } catch { /* local sign-out still completes */ }
    localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY);
    router.replace("/admin/login");
  }

  const title = <title>{`${links.find(([, href]) => href === pathname)?.[0] ?? "لوحة التحكم"} | فندق الجابري`}</title>;
  if (isLogin) return <>{title}{children}</>;
  if (!ready || !user) return <div dir="rtl" className="admin-loading">{title}جارٍ التحقق من صلاحية الدخول…</div>;
  const isEmployee = user.role === "employee";
  // حماية متزامنة عند التنقل داخل الواجهة: لا يُعرض محتوى صفحة المدير لحظةً قبل انتهاء التحقق.
  if (user.role !== "admin" && isAdminOnlyPath(pathname)) return <div dir="rtl" className="admin-loading">{title}لا تملك صلاحية الوصول إلى هذه الصفحة…</div>;
  const visibleLinks = links.filter(([, href]) => !isEmployee || !isAdminOnlyPath(href));
  const pageName = links.find(([, href]) => href === pathname)?.[0] ?? "لوحة التحكم";

  return <NotificationsProvider><div dir="rtl" className="admin-shell">{title}
    <aside className="admin-sidebar"><Link className="admin-brand" href="/admin"><img src="/logo-black.png" alt="شعار فندق الجابري" className="h-11 w-11 rounded-full bg-white object-contain p-1"/><span><b>فندق الجابري</b><small>بوابة الإدارة</small></span></Link>
      <div className="sidebar-caption">القائمة الرئيسية</div><nav className="admin-nav">{visibleLinks.map(([label, href, icon])=><Link key={href} href={href} className={`admin-nav-link ${pathname===href?"active":""}`}><span className="nav-icon">{icon}</span>{label}<span className="nav-chevron">‹</span></Link>)}</nav>
      <div className="sidebar-bottom"><span className="status-dot"/> النظام متصل</div>
    </aside>
    <section className="admin-main"><header className="admin-header"><div><p className="admin-breadcrumb">فندق الجابري　/　الإدارة</p><h1>{pageName}</h1></div><div className="admin-user"><NotificationsBell/><span className="user-avatar">{user.name.slice(0,1)}</span><span className="user-details"><b>{user.name}</b><small>{isEmployee?"موظف":"مدير النظام"}</small></span><button className="logout-button" onClick={logout}>تسجيل الخروج <span>↪</span></button></div></header><main className="admin-content">{children}</main></section>
  </div></NotificationsProvider>;
}

"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import Header from "./Header";
import Footer from "./footer";
import { LanguageProvider, useLanguage } from "./LanguageProvider";
import { isPlausibleRoomToken, markGuestRoomInvalid, saveGuestRoom, setGuestRoomChecking, useGuestRoom } from "./guest-room";
import { GUEST_API } from "../services/guest-api";

// يقرأ ?token= من رابط QR، يتحقق منه لدى الخادم، ثم يحفظه في الجلسة ويزيله من شريط العنوان.
function RoomSessionSync() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tokenFromUrl = searchParams.get("token");

  useEffect(() => {
    if (tokenFromUrl === null) return;
    const rest = new URLSearchParams(searchParams.toString());
    rest.delete("token");
    const cleanUrl = rest.size ? `${pathname}?${rest}` : pathname;

    if (!isPlausibleRoomToken(tokenFromUrl)) {
      markGuestRoomInvalid();
      router.replace(cleanUrl, { scroll: false });
      return;
    }

    let live = true;
    setGuestRoomChecking(tokenFromUrl);
    fetch(`${GUEST_API}/guest/rooms/${encodeURIComponent(tokenFromUrl)}`, { headers: { Accept: "application/json" }, cache: "no-store" })
      .then(async (response) => {
        if (!live) return;
        if (response.status === 404) { markGuestRoomInvalid(); return; }
        if (!response.ok) throw new Error(String(response.status));
        const room = (await response.json()) as { room_number: string };
        saveGuestRoom(tokenFromUrl, String(room.room_number));
      })
      // خطأ شبكة مؤقت: نُبقي الرمز محفوظًا ليتحقق منه الخادم عند إرسال الطلب.
      .catch(() => { if (live) saveGuestRoom(tokenFromUrl, ""); })
      .finally(() => { if (live) router.replace(cleanUrl, { scroll: false }); });
    return () => { live = false; };
  }, [tokenFromUrl, searchParams, pathname, router]);

  return null;
}

function RoomStatusBanner() {
  const { t } = useLanguage();
  const room = useGuestRoom();
  if (room.status === "invalid") {
    return <p role="alert" className="bg-[#FBEDE7] px-6 py-3 text-center text-sm text-[#8a3b25]">{t("common.invalidRoomToken")}</p>;
  }
  if (room.status === "checking") {
    return <p role="status" className="bg-[#F7F4ED] px-6 py-2 text-center text-xs text-[#234C45]">{t("common.checkingRoom")}</p>;
  }
  return null;
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  if (isAdmin) return <>{children}</>;

  return (
    <LanguageProvider>
      <Suspense fallback={null}><RoomSessionSync /></Suspense>
      <div className="flex min-h-full flex-col">
        <Header />
        <RoomStatusBanner />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    </LanguageProvider>
  );
}

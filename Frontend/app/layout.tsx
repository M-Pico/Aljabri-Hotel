
import type { Metadata } from "next";
import "./globals.css";
import SiteLayout from "./components/SiteLayout";

// العنوان والوصف يُعرضان من LanguageProvider (بلغة الزائر) ومن تخطيط الإدارة،
// لذلك لا يُحددان هنا حتى لا تعيد Next.js كتابتهما بالعربية بعد التحميل.
export const metadata: Metadata = {
  icons: {
    icon: "/icon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className="h-full antialiased"
    >
      <body className="flex min-h-full flex-col">
        <SiteLayout>{children}</SiteLayout>
      </body>
    </html>
  );
}

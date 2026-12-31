import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/store";
import { AppShell } from "@/components/layout/AppShell";
import { BASE_PATH } from "@/lib/browser";

export const metadata: Metadata = {
  title: "OUR DAYS — Eternal Love | Together, Every Day.",
  description:
    "두 사람이 일상을 공유하고, 공동 생활을 계획하며, 함께한 시간을 축적하는 사적인 커플 라이프 플랫폼",
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "OUR DAYS",
  },
  icons: {
    icon: `${BASE_PATH}/icons/icon.svg`,
    apple: `${BASE_PATH}/icons/apple-touch-icon.png`,
  },
};

export const viewport: Viewport = {
  themeColor: "#E85D75",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="font-sans text-warmgray-800 antialiased selection:bg-rosewood-100 selection:text-rosewood-800">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}

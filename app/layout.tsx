import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import BottomBar from "@/components/ui/BottomBar";
import PwaRegister from "@/components/ui/PwaRegister";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

export const metadata: Metadata = {
  title: "SiteTrack",
  description: "Construction site supervision: documents, progress and daily reports.",
  applicationName: "SiteTrack",
  appleWebApp: {
    capable: true,
    title: "SiteTrack",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ee8a22",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} h-full antialiased`}>
      <body>
        <div className="relative mx-auto min-h-dvh w-full max-w-[430px]">
          <PwaRegister />
          <main className="px-5 pb-36 pt-6">{children}</main>
          <BottomBar />
        </div>
      </body>
    </html>
  );
}

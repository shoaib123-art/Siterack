import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import BottomBar from "@/components/ui/BottomBar";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

export const metadata: Metadata = {
  title: "SiteTrack",
  description: "Construction site supervision: documents, progress and daily reports.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbe3cf",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} h-full antialiased`}>
      <body>
        <div className="relative mx-auto min-h-dvh w-full max-w-[430px]">
          <main className="px-5 pb-36 pt-6">{children}</main>
          <BottomBar />
        </div>
      </body>
    </html>
  );
}

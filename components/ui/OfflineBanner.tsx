"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

/** Shows a plain-language offline banner whenever the device loses internet (SPEC S16). */
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex items-center gap-2.5 rounded-2xl bg-st-delayed px-4 py-3 text-[14px] font-bold text-ink shadow-[0_6px_16px_rgba(214,128,60,0.16)]"
    >
      <WifiOff size={18} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
      <span>You are offline. Changes are saved on this device and will sync later.</span>
    </div>
  );
}

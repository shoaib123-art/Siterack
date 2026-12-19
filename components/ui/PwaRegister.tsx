"use client";

import { useEffect } from "react";

/** Registers the SiteTrack PWA service worker in the browser. */
export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore registration errors in restricted contexts
    });
  }, []);

  return null;
}

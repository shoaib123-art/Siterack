"use client";

import { CheckCircle2, RefreshCw, WifiOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getPendingSyncCount, runBrowserSync, SYNC_EVENT } from "@/lib/offline/idb";

/**
 * Shows a plain-language offline & sync indicator (SPEC S7 & S16).
 * Hidden when online with 0 pending changes so the frozen design stays untouched.
 */
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [justSynced, setJustSynced] = useState(false);

  const refreshCount = useCallback(async () => {
    const count = await getPendingSyncCount();
    setPendingCount(count);
  }, []);

  const triggerSync = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const count = await getPendingSyncCount();
    if (count === 0) return;
    setSyncing(true);
    try {
      const res = await runBrowserSync();
      setPendingCount(res.remaining);
      if (res.synced > 0 && res.remaining === 0) {
        setJustSynced(true);
        setTimeout(() => setJustSynced(false), 3500);
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setOffline(false);
      void triggerSync();
    };
    const handleOffline = () => {
      setOffline(true);
      void refreshCount();
    };
    const handleSyncEvent = () => {
      void refreshCount();
    };

    const initTimer = setTimeout(() => {
      setOffline(!navigator.onLine);
      void refreshCount();
      if (navigator.onLine) void triggerSync();
    }, 0);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(SYNC_EVENT, handleSyncEvent);
    return () => {
      clearTimeout(initTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(SYNC_EVENT, handleSyncEvent);
    };
  }, [refreshCount, triggerSync]);

  if (!offline && pendingCount === 0 && !syncing && !justSynced) return null;

  if (justSynced && !offline && pendingCount === 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mb-4 flex items-center gap-2.5 rounded-2xl bg-st-completed px-4 py-3 text-[14px] font-bold text-ink shadow-[0_6px_16px_rgba(214,128,60,0.12)]"
      >
        <CheckCircle2 size={18} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
        <span>All offline changes synced.</span>
      </div>
    );
  }

  if (offline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mb-4 flex items-center gap-2.5 rounded-2xl bg-st-delayed px-4 py-3 text-[14px] font-bold text-ink shadow-[0_6px_16px_rgba(214,128,60,0.16)]"
      >
        <WifiOff size={18} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
        <span>
          You are offline. Changes are saved on this device and will sync later
          {pendingCount > 0 ? ` (${pendingCount} queued)` : ""}.
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex items-center justify-between gap-2.5 rounded-2xl bg-st-progress px-4 py-3 text-[14px] font-bold text-ink shadow-[0_6px_16px_rgba(214,128,60,0.12)]"
    >
      <div className="flex items-center gap-2.5">
        <RefreshCw
          size={18}
          strokeWidth={2.2}
          aria-hidden="true"
          className={`shrink-0 ${syncing ? "animate-spin" : ""}`}
        />
        <span>
          {syncing
            ? `Syncing ${pendingCount} saved item${pendingCount === 1 ? "" : "s"}…`
            : `${pendingCount} offline change${pendingCount === 1 ? "" : "s"} waiting to sync`}
        </span>
      </div>
      {!syncing && (
        <button
          type="button"
          onClick={() => void triggerSync()}
          className="rounded-full bg-white px-3 py-1 text-[12px] font-extrabold text-ink"
        >
          Sync now
        </button>
      )}
    </div>
  );
}

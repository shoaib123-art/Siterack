"use client";

import { RotateCcw } from "lucide-react";

/** 5-second undo toast bar (SPEC S16). */
export default function UndoToast({
  message,
  onUndo,
}: {
  message: string;
  onUndo?: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-[14px] font-bold text-white"
    >
      <span>{message}</span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-orange-grad px-3.5 text-[13px] font-extrabold text-ink"
        >
          <RotateCcw size={13} aria-hidden="true" />
          Undo
        </button>
      )}
    </div>
  );
}

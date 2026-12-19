"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import Button from "@/components/ui/Button";

/** Confirmation dialog before any delete or destructive action (SPEC S16). */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-5"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] rounded-[24px] bg-white p-5 shadow-[0_12px_32px_rgba(43,36,32,0.2)]"
      >
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-st-critical text-ink">
          <AlertTriangle size={20} aria-hidden="true" />
        </div>
        <h2 id="confirm-title" className="text-[18px] font-extrabold text-ink">
          {title}
        </h2>
        <p id="confirm-message" className="mt-1.5 text-[14px] leading-snug text-muted">
          {message}
        </p>
        <div className="mt-5 flex gap-2.5">
          <Button variant="soft" onClick={onCancel} className="flex-1 text-[15px]">
            Cancel
          </Button>
          <Button variant="dark" onClick={onConfirm} className="flex-1 text-[15px]">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

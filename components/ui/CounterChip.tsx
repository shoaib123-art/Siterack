"use client";

import type { ReactNode } from "react";

/** Big count chip on Progress; tap to filter the table. */
export default function CounterChip({
  count,
  label,
  bg,
  active,
  onClick,
}: {
  count: number;
  label: string;
  bg: string; // tailwind bg class, e.g. "bg-st-delayed"
  active?: boolean;
  onClick?: () => void;
}): ReactNode {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-[78px] flex-1 flex-col items-center justify-center rounded-3xl px-1 text-ink ${bg} ${
        active ? "ring-2 ring-ink" : ""
      }`}
    >
      <span className="text-[30px] font-extrabold leading-none">{count}</span>
      <span className="mt-1 text-[13px] font-bold">{label}</span>
    </button>
  );
}

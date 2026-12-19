"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** Back button, centred title, optional right-hand action (a 44 px tile). */
export default function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  const router = useRouter();
  return (
    <header className="mb-5 flex items-center justify-between">
      <button
        type="button"
        aria-label="Go back"
        onClick={() => router.back()}
        className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_6px_16px_rgba(214,128,60,0.13)]"
      >
        <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
      </button>
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex h-12 w-12 items-center justify-center">{action}</div>
    </header>
  );
}

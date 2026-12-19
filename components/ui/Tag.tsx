import type { ReactNode } from "react";

const TONES = {
  sand: "bg-sand text-ink", // PDF
  green: "bg-st-completed text-ink", // Pass / available
  amber: "bg-st-delayed text-ink", // low
  red: "bg-st-critical text-ink", // Fail / breakdown
} as const;

export default function Tag({
  children,
  tone = "sand",
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-bold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

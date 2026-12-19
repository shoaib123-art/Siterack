import type { LucideIcon } from "lucide-react";

/** 44 px rounded square, white, soft shadow, stroke icon. */
export default function IconTile({
  icon: Icon,
  tone = "white",
  className = "",
}: {
  icon: LucideIcon;
  tone?: "white" | "sand";
  className?: string;
}) {
  const bg = tone === "sand" ? "bg-sand" : "bg-white shadow-[0_6px_16px_rgba(214,128,60,0.13)]";
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${bg} ${className}`}>
      <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}

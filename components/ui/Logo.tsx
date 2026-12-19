import { BarChart3 } from "lucide-react";

/** Logo tile + wordmark. Home picture uses the orange tile. */
export default function Logo() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-grad text-white">
        <BarChart3 size={22} strokeWidth={2.4} aria-hidden="true" />
      </span>
      <span className="text-[26px] font-bold leading-none text-ink">SiteTrack</span>
    </div>
  );
}

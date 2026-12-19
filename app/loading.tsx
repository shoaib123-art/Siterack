/** Loading placeholder matching SiteTrack's 24 px card style (SPEC S16). */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading screen" className="space-y-4">
      <div className="h-10 w-48 animate-pulse rounded-2xl bg-white/70" />
      <div className="h-44 w-full animate-pulse rounded-[24px] bg-white/80 shadow-[0_8px_22px_rgba(214,128,60,0.08)]" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-28 animate-pulse rounded-[24px] bg-white/80" />
        <div className="h-28 animate-pulse rounded-[24px] bg-white/80" />
      </div>
      <div className="h-56 w-full animate-pulse rounded-[24px] bg-white/80" />
    </div>
  );
}

/** Hatched stripes: orange = done, grey = remaining, dark marker = today (planned %). */
export default function HatchedProgressBar({
  value,
  todayMarker,
  label = "Progress",
}: {
  value: number;
  todayMarker?: number;
  label?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="hatch-rest relative h-[46px] w-full overflow-hidden rounded-2xl"
    >
      <div className="hatch-done h-full rounded-2xl" style={{ width: `${v}%` }} />
      {todayMarker !== undefined && (
        <div
          className="absolute top-0 h-full w-[3px] bg-ink"
          style={{ left: `${Math.max(0, Math.min(100, todayMarker))}%` }}
        />
      )}
    </div>
  );
}

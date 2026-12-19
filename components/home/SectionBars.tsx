/** Horizontal hatched bars: progress per work section. */
export default function SectionBars({ sections }: { sections: { name: string; pct: number }[] }) {
  return (
    <ul className="space-y-4">
      {sections.map((s) => (
        <li key={s.name}>
          <div className="mb-1.5 flex justify-between text-[14px] font-bold">
            <span>{s.name}</span>
            <span>{s.pct.toFixed(0)}%</span>
          </div>
          <div className="hatch-rest h-4 overflow-hidden rounded-full" role="progressbar" aria-label={s.name} aria-valuenow={Math.round(s.pct)} aria-valuemin={0} aria-valuemax={100}>
            <div className="hatch-done h-full rounded-full" style={{ width: `${Math.min(100, s.pct)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function LastUpdates({
  items,
}: {
  items: { id: string; text: string; by: string; when: string }[];
}) {
  return (
    <ul className="divide-y divide-grey-soft">
      {items.map((u) => (
        <li key={u.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-extrabold text-white">
            {u.by}
          </span>
          <div>
            <p className="text-[15px] font-bold leading-snug">{u.text}</p>
            <p className="text-[13px] text-muted">{u.when}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

"use client";

/** Pill chip for categories, weather and site status. Dark when selected. */
export default function FilterChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-12 shrink-0 whitespace-nowrap rounded-full px-5 text-[15px] font-bold ${
        selected ? "bg-ink text-white" : "bg-white text-ink"
      }`}
    >
      {label}
    </button>
  );
}

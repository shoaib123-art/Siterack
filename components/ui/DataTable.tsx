import type { ReactNode } from "react";

export type Column<T> = {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  sticky?: boolean; // fixed on the left while swiping
  width?: string;
  render: (row: T) => ReactNode;
};

/** Table inside a white card; scrolls sideways with a fixed left column. */
export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption: string;
}) {
  const align = (a?: string) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");
  return (
    <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_8px_22px_rgba(214,128,60,0.13)]">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
        <table className="w-full border-collapse text-[15px]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b-2 border-grey-soft">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`px-3 py-3 text-[13px] font-bold text-muted ${align(c.align)} ${c.sticky ? "sticky-col" : ""}`}
                  style={{ minWidth: c.width }}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r)} className="border-b border-grey-soft last:border-0">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-3.5 ${align(c.align)} ${c.sticky ? "sticky-col" : ""}`}
                    style={{ minWidth: c.width }}
                  >
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { RotateCcw, Search, Star, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import Tag from "@/components/ui/Tag";
import type { MockDocument } from "@/data/mock";

function highlightText(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-st-delayed px-0.5 text-ink">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export default function DocumentViewerClient({ doc }: { doc: MockDocument }) {
  const [zoom, setZoom] = useState(100);
  const [pageIdx, setPageIdx] = useState(0);
  const [search, setSearch] = useState("");
  const [isPinned, setIsPinned] = useState(Boolean(doc.pinned));

  const page = doc.pages[pageIdx] ?? doc.pages[0];

  const zoomOut = () => setZoom((z) => Math.max(60, z - 20));
  const zoomIn = () => setZoom((z) => Math.min(200, z + 20));
  const resetZoom = () => setZoom(100);

  return (
    <>
      <PageHeader
        title="Document Viewer"
        action={
          <button
            type="button"
            aria-label={isPinned ? "Unpin offline document" : "Pin for offline use"}
            aria-pressed={isPinned}
            onClick={() => setIsPinned((p) => !p)}
            className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-[0_6px_16px_rgba(214,128,60,0.13)] ${
              isPinned ? "bg-orange-grad text-ink" : "bg-white text-ink"
            }`}
          >
            <Star size={21} strokeWidth={1.9} fill={isPinned ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        }
      />

      {/* Document metadata */}
      <Card className="mb-4 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-extrabold leading-snug text-ink">{doc.title}</h2>
            <p className="mt-1 text-[13px] text-muted">
              {doc.category}
              {doc.docNo ? ` · ${doc.docNo}` : ""}
              {doc.revision ? ` · ${doc.revision}` : ""}
              {` · ${doc.date}`}
            </p>
          </div>
          {doc.result ? (
            <Tag tone={doc.result === "Pass" ? "green" : "red"}>{doc.result}</Tag>
          ) : (
            <Tag>{doc.type}</Tag>
          )}
        </div>
        {isPinned && (
          <p className="mt-2 inline-block rounded-full bg-st-completed px-3 py-1 text-[12px] font-bold text-ink">
            Pinned · available offline
          </p>
        )}
      </Card>

      {/* Zoom & text search controls */}
      <div className="mb-4 flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-[0_6px_16px_rgba(214,128,60,0.13)]">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={zoomOut}
            disabled={zoom <= 60}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink disabled:opacity-40"
          >
            <ZoomOut size={19} aria-hidden="true" />
          </button>
          <span className="min-w-[46px] text-center text-[14px] font-extrabold text-ink" aria-live="polite">
            {zoom}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={zoomIn}
            disabled={zoom >= 200}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink disabled:opacity-40"
          >
            <ZoomIn size={19} aria-hidden="true" />
          </button>
          {zoom !== 100 && (
            <button
              type="button"
              aria-label="Reset zoom"
              onClick={resetZoom}
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted"
            >
              <RotateCcw size={17} aria-hidden="true" />
            </button>
          )}
        </div>

        <label className="relative flex-1">
          <span className="sr-only">Find text in document</span>
          <Search
            size={17}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find text"
            className="min-h-[52px] w-full rounded-full bg-white pl-10 pr-3 text-[14px] text-ink shadow-[0_6px_16px_rgba(214,128,60,0.13)] placeholder:text-muted"
          />
        </label>
      </div>

      {/* Zoomable sample PDF sheet */}
      <div
        role="region"
        aria-label="PDF preview"
        className="mb-4 overflow-auto rounded-[24px] bg-grey-soft p-3 shadow-inner"
        style={{ maxHeight: "460px" }}
      >
        <div
          className="origin-top-left rounded-2xl bg-white p-5 shadow-md transition-transform"
          style={{
            width: `${Math.max(100, zoom)}%`,
            fontSize: `${(14 * zoom) / 100}px`,
          }}
        >
          <div className="mb-3 flex items-center justify-between border-b border-grey pb-2">
            <span className="font-extrabold text-navy">SiteTrack · Sample PDF</span>
            <span className="text-muted">
              Page {pageIdx + 1} of {doc.pages.length}
            </span>
          </div>
          <h3 className="font-extrabold text-ink">{highlightText(page.title, search)}</h3>
          <p className="mt-1 text-muted">{highlightText(page.summary, search)}</p>
          <ul className="mt-4 space-y-2 border-t border-grey-soft pt-3">
            {page.lines.map((line, i) => (
              <li key={i} className="leading-relaxed text-ink">
                • {highlightText(line, search)}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-grey-soft pt-2 text-[0.85em] text-muted">
            {doc.docNo ?? doc.id} · {doc.revision ?? "Rev 1"} · {doc.date}
          </div>
        </div>
      </div>

      {/* Page thumbnails */}
      {doc.pages.length > 1 && (
        <section aria-label="Page thumbnails">
          <p className="mb-2 text-[13px] font-bold uppercase tracking-wide text-muted">
            Pages ({doc.pages.length})
          </p>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {doc.pages.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPageIdx(idx)}
                aria-current={idx === pageIdx ? "page" : undefined}
                className={`min-h-[64px] min-w-[116px] shrink-0 rounded-2xl bg-white p-3 text-left shadow-[0_4px_12px_rgba(214,128,60,0.12)] ${
                  idx === pageIdx ? "ring-2 ring-orange-2" : ""
                }`}
              >
                <span className="block text-[12px] font-extrabold text-amber-dark">Page {idx + 1}</span>
                <span className="mt-0.5 block truncate text-[12px] font-bold text-ink">{p.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

"use client";

import { RotateCcw, Search, Star, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PageHeader from "@/components/ui/PageHeader";
import Tag from "@/components/ui/Tag";
import type { MockDocument } from "@/data/mock";
import {
  cacheDocumentOffline,
  getOfflineDocumentUrl,
  removeOfflineDocument,
} from "@/lib/offline-docs";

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

export default function DocumentViewerClient({
  doc: initialDoc,
  docId,
}: {
  doc?: MockDocument;
  docId: string;
}) {
  const router = useRouter();
  const { user } = useProject();
  const [doc, setDoc] = useState<MockDocument | undefined>(initialDoc);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [offlineCached, setOfflineCached] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [pageIdx, setPageIdx] = useState(0);
  const [search, setSearch] = useState("");
  const [isPinned, setIsPinned] = useState(Boolean(initialDoc?.pinned));
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      // First check offline cache so pinned documents open with zero internet (SPEC S5.2 & S7)
      const cachedUrl = await getOfflineDocumentUrl(docId);
      if (cachedUrl && active) {
        setFileUrl(cachedUrl);
        setOfflineCached(true);
      }

      if (!user) return;
      try {
        const res = await fetch(`/api/documents/${encodeURIComponent(docId)}`, { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = await res.json();
        const d = json.document;
        if (!d || !active) return;
        setDoc({
          id: d.id,
          title: d.title,
          category: d.category,
          date: d.doc_date ?? "Today",
          docNo: d.doc_no ?? undefined,
          revision: d.revision ?? "Rev 1",
          type: d.file_type ?? "PDF",
          result: d.test_result ?? undefined,
          pinned: Boolean(d.pinned),
          pages: [
            {
              title: d.title,
              summary: d.remarks ?? `${d.category} · ${d.revision ?? "Rev 1"}`,
              lines: [
                `Category: ${d.category}`,
                `Document No: ${d.doc_no ?? "N/A"} | Revision: ${d.revision ?? "Rev 1"}`,
                `Date: ${d.doc_date ?? "Today"}`,
              ],
            },
          ],
        });
        setIsPinned(Boolean(d.pinned));
        if (json.signedUrl) {
          setFileUrl(json.signedUrl);
          if (d.pinned && !cachedUrl) {
            const saved = await cacheDocumentOffline(docId, json.signedUrl);
            if (saved && active) setOfflineCached(true);
          }
        }
      } catch {
        // Offline: cached blob URL remains active
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [docId, user]);

  async function togglePin() {
    const next = !isPinned;
    setIsPinned(next);
    if (next && fileUrl) {
      const ok = await cacheDocumentOffline(docId, fileUrl);
      setOfflineCached(ok);
      setStatusMsg(ok ? "Pinned & saved on this device for offline use." : "Pinned.");
    } else if (!next) {
      await removeOfflineDocument(docId);
      setOfflineCached(false);
      setStatusMsg("Unpinned from offline storage.");
    }
    if (user) {
      await fetch(`/api/documents/${encodeURIComponent(docId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned: next }),
      }).catch(() => {});
    }
    setTimeout(() => setStatusMsg(""), 3000);
  }

  async function handleDelete() {
    setDeleteConfirmOpen(false);
    const res = await fetch(`/api/documents/${encodeURIComponent(docId)}`, { method: "DELETE" });
    if (res.ok) {
      await removeOfflineDocument(docId);
      router.push("/project-data");
      router.refresh();
    } else {
      const json = await res.json().catch(() => ({}));
      setStatusMsg(json.error ?? "Only Admins can delete documents.");
      setTimeout(() => setStatusMsg(""), 4000);
    }
  }

  if (!doc) {
    return (
      <>
        <PageHeader title="Document Viewer" />
        <Card className="p-5 text-muted">Loading document…</Card>
      </>
    );
  }

  const page = doc.pages[pageIdx] ?? doc.pages[0];
  const isAdmin = user?.role === "admin";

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
            onClick={togglePin}
            className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-[0_6px_16px_rgba(214,128,60,0.13)] ${
              isPinned ? "bg-orange-grad text-ink" : "bg-white text-ink"
            }`}
          >
            <Star size={21} strokeWidth={1.9} fill={isPinned ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        }
      />

      {statusMsg && (
        <div role="status" className="mb-3 rounded-2xl bg-ink px-4 py-2.5 text-[13px] font-bold text-white">
          {statusMsg}
        </div>
      )}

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
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {isPinned && (
            <p className="inline-block rounded-full bg-st-completed px-3 py-1 text-[12px] font-bold text-ink">
              {offlineCached ? "Pinned · saved offline on this device" : "Pinned · available offline"}
            </p>
          )}
          {isAdmin && user && (
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(true)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-st-critical px-3 py-1 text-[12px] font-bold text-ink"
            >
              <Trash2 size={13} aria-hidden="true" />
              Delete (Admin)
            </button>
          )}
        </div>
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

      {/* Zoomable file preview (real private signed URL / offline blob when uploaded, or sample PDF) */}
      <div
        role="region"
        aria-label="PDF preview"
        className="mb-4 overflow-auto rounded-[24px] bg-grey-soft p-3 shadow-inner"
        style={{ maxHeight: "460px" }}
      >
        {fileUrl && doc.type === "JPG" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fileUrl}
            alt={doc.title}
            style={{ width: `${zoom}%` }}
            className="max-w-none rounded-2xl bg-white shadow-md"
          />
        ) : fileUrl && doc.type === "PDF" ? (
          <iframe
            src={fileUrl}
            title={doc.title}
            style={{ width: `${Math.max(100, zoom)}%`, height: `${Math.round((420 * zoom) / 100)}px` }}
            className="rounded-2xl bg-white shadow-md"
          />
        ) : (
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
        )}
      </div>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Delete document permanently?"
        message={`Delete "${doc.title}"? This action is logged in the audit trail.`}
        confirmLabel="Delete"
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDelete}
      />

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

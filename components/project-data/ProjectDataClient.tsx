"use client";

import { Camera, FileText, FileUp, Image as ImageIcon, Ruler, Search, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import FilterChip from "@/components/ui/FilterChip";
import IconTile from "@/components/ui/IconTile";
import PageHeader from "@/components/ui/PageHeader";
import Tag from "@/components/ui/Tag";
import {
  documentCategories,
  documents as initialDocuments,
  pinned,
  type DocCategory,
  type MockDocument,
} from "@/data/mock";

// Order puts the most-used categories first (matching design/project-data.png) while including all 11 from SPEC S5.2.
const CHIP_CATEGORIES: ("All" | DocCategory)[] = [
  "All",
  "Drawings",
  "BOQ",
  "IPCs",
  "Test Reports",
  "LOA",
  "Technical Sanction",
  "Administrative Approval",
  "PC-I",
  "Progress Reports",
  "Inspection Reports",
  "Other",
];

export default function ProjectDataClient() {
  const { user, activeProjectId } = useProject();
  const [docs, setDocs] = useState<MockDocument[]>(initialDocuments);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | DocCategory>("All");
  const [previewDocId, setPreviewDocId] = useState<string>(initialDocuments[0]?.id ?? "d1");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Upload form state
  const [source, setSource] = useState<"camera" | "gallery" | "file">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState<DocCategory>("Drawings");
  const [title, setTitle] = useState("");
  const [docNo, setDocNo] = useState("");
  const [revision, setRevision] = useState("Rev 1");
  const [testResult, setTestResult] = useState<"Pass" | "Fail">("Pass");
  const [ipcNumber, setIpcNumber] = useState("");
  const [ipcAmount, setIpcAmount] = useState("");
  const [remarks, setRemarks] = useState("");
  const [formError, setFormError] = useState("");

  // Load real documents from Supabase when signed in with an active project
  useEffect(() => {
    if (!user || !activeProjectId) return;
    let cancelled = false;
    fetch(`/api/documents?projectId=${encodeURIComponent(activeProjectId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json || cancelled || !Array.isArray(json.documents)) return;
        const mapped: MockDocument[] = json.documents.map(
          (d: {
            id: string;
            title: string;
            category: DocCategory;
            doc_date?: string;
            doc_no?: string;
            revision?: string;
            file_type?: "PDF" | "XLSX" | "JPG";
            test_result?: "Pass" | "Fail";
            ipc_number?: string;
            ipc_amount?: number;
            pinned?: boolean;
            remarks?: string;
          }) => ({
            id: d.id,
            title: d.title,
            category: d.category,
            date: d.doc_date ?? "Today",
            docNo: d.doc_no ?? undefined,
            revision: d.revision ?? "Rev 1",
            type: d.file_type ?? "PDF",
            result: d.test_result ?? undefined,
            ipcNumber: d.ipc_number ?? undefined,
            ipcAmount: d.ipc_amount ? `Rs ${d.ipc_amount.toLocaleString()}` : undefined,
            pinned: Boolean(d.pinned),
            pages: [
              {
                title: d.title,
                summary: d.remarks ?? `${d.category} · ${d.revision ?? "Rev 1"}`,
                lines: [`Category: ${d.category}`, `Revision: ${d.revision ?? "Rev 1"}`],
              },
            ],
          }),
        );
        setDocs(mapped);
        if (mapped[0]) setPreviewDocId(mapped[0].id);
      })
      .catch(() => {
        // Offline fallback keeps current list
      });
    return () => {
      cancelled = true;
    };
  }, [user, activeProjectId]);

  const existingMatch = useMemo(() => {
    const clean = title.trim().toLowerCase();
    if (!clean) return undefined;
    return docs.find((d) => d.title.toLowerCase() === clean);
  }, [docs, title]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (selectedCategory === "All" && d.pinned && !q) {
        // Pinned Drawings & BOQ are shown in the big cards above when viewing All without search
        return false;
      }
      const matchCat = selectedCategory === "All" || d.category === selectedCategory;
      const matchQuery =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (d.docNo?.toLowerCase().includes(q) ?? false);
      return matchCat && matchQuery;
    });
  }, [docs, query, selectedCategory]);

  const showPinned = selectedCategory === "All" && query.trim() === "";

  function resetForm() {
    setTitle("");
    setDocNo("");
    setRevision("Rev 1");
    setTestResult("Pass");
    setIpcNumber("");
    setIpcAmount("");
    setRemarks("");
    setSelectedFile(null);
    setFormError("");
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter a document title.");
      return;
    }

    if (user && activeProjectId) {
      if (!selectedFile) {
        setFormError("Please choose a file (PDF, JPG/PNG, Excel, or Word) to upload.");
        return;
      }
      setUploading(true);
      setFormError("");
      try {
        const fd = new FormData();
        fd.append("projectId", activeProjectId);
        fd.append("category", category);
        fd.append("title", title.trim());
        fd.append("docNo", docNo.trim());
        fd.append("revision", revision.trim() || "Rev 1");
        fd.append("remarks", remarks.trim());
        if (category === "Test Reports") fd.append("testResult", testResult);
        if (category === "IPCs") {
          fd.append("ipcNumber", ipcNumber.trim());
          fd.append("ipcAmount", ipcAmount.trim());
        }
        fd.append("file", selectedFile);

        const res = await fetch("/api/documents", { method: "POST", body: fd });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setFormError(json.error ?? "Upload failed. Please try again.");
          return;
        }
        const d = json.document;
        const added: MockDocument = {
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
              summary: d.remarks ?? `${d.category} · ${d.revision}`,
              lines: [`Category: ${d.category}`, `Revision: ${d.revision}`],
            },
          ],
        };
        setDocs((prev) => [added, ...prev]);
        resetForm();
        setUploadOpen(false);
      } finally {
        setUploading(false);
      }
      return;
    }

    const newDoc: MockDocument = {
      id: `d-${Date.now()}`,
      title: title.trim(),
      category,
      date: "18 Dec 2026",
      docNo: docNo.trim() || undefined,
      revision: revision.trim() || "Rev 1",
      type: "PDF",
      result: category === "Test Reports" ? testResult : undefined,
      ipcNumber: category === "IPCs" ? ipcNumber.trim() || undefined : undefined,
      ipcAmount: category === "IPCs" ? ipcAmount.trim() || undefined : undefined,
      pages: [
        {
          title: title.trim(),
          summary: remarks.trim() || `Uploaded via ${source} (${category}).`,
          lines: [
            `Category: ${category}`,
            `Document No: ${docNo.trim() || "N/A"} | Revision: ${revision.trim() || "Rev 1"}`,
            `Date: 18 Dec 2026`,
            ...(category === "Test Reports" ? [`Test result: ${testResult}`] : []),
            ...(category === "IPCs" && ipcAmount.trim() ? [`IPC Amount: ${ipcAmount.trim()}`] : []),
          ],
        },
      ],
    };

    setDocs((prev) => [newDoc, ...prev]);
    resetForm();
    setUploadOpen(false);
  }

  return (
    <>
      <div className="lg:hidden">
        <PageHeader
          title="Project Data"
          action={
            <button
              type="button"
              aria-label="Upload document"
              onClick={() => setUploadOpen(true)}
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_6px_16px_rgba(214,128,60,0.13)]"
            >
              <Upload size={22} strokeWidth={1.9} aria-hidden="true" />
            </button>
          }
        />
      </div>

      <div className="lg:grid lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-7">

      {/* Search box */}
      <label className="relative mb-4 block">
        <span className="sr-only">Search documents</span>
        <Search
          size={20}
          strokeWidth={1.9}
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search documents"
          className="min-h-[52px] w-full rounded-full bg-white pl-12 pr-5 text-[16px] text-ink shadow-[0_8px_22px_rgba(214,128,60,0.13)] placeholder:text-muted"
        />
      </label>

      {/* Category chips (all 11 categories + All) */}
      <div
        role="region"
        aria-label="Document categories"
        className="no-scrollbar -mx-5 mb-5 flex gap-2.5 overflow-x-auto px-5 pb-1"
      >
        {CHIP_CATEGORIES.map((cat) => (
          <FilterChip
            key={cat}
            label={cat}
            selected={selectedCategory === cat}
            onClick={() => setSelectedCategory(cat)}
          />
        ))}
      </div>

      {/* Pinned offline cards */}
      {showPinned && (
        <section aria-labelledby="pinned-heading" className="mb-6">
          <h2 id="pinned-heading" className="mb-3 text-[13px] font-bold tracking-wide text-muted">
            PINNED · works offline
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/project-data/d-drawings"
              className="flex min-h-[142px] flex-col justify-between rounded-[24px] bg-orange-grad p-4 text-ink shadow-[0_8px_22px_rgba(214,128,60,0.22)]"
            >
              <Ruler size={24} strokeWidth={1.9} aria-hidden="true" />
              <div>
                <p className="text-[21px] font-extrabold leading-tight">Drawings</p>
                <p className="mt-1 text-[13px] font-bold text-ink/85">
                  {pinned.drawings.sheets} sheets · latest rev {pinned.drawings.latestRev}
                </p>
              </div>
            </Link>

            <Link
              href="/project-data/d-boq"
              className="flex min-h-[142px] flex-col justify-between rounded-[24px] bg-ink p-4 text-white shadow-[0_8px_22px_rgba(43,36,32,0.18)]"
            >
              <FileText size={24} strokeWidth={1.9} aria-hidden="true" />
              <div>
                <p className="text-[21px] font-extrabold leading-tight">BOQ</p>
                <p className="mt-1 text-[13px] font-medium text-white/85">
                  Revision {pinned.boq.revision} · {pinned.boq.status}
                </p>
              </div>
            </Link>
          </div>
        </section>
      )}

      {/* Recent / Filtered list */}
      <section aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="recent-heading" className="text-[13px] font-bold uppercase tracking-wide text-muted">
            {selectedCategory === "All" ? "Recent" : selectedCategory}
          </h2>
          <span className="text-[13px] font-bold text-muted">{filteredDocs.length} files</span>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="rounded-[24px] bg-white p-6 text-center shadow-[0_8px_22px_rgba(214,128,60,0.13)]">
            <p className="text-[16px] font-bold text-ink">No documents found</p>
            <p className="mt-1 text-[14px] text-muted">
              Try another category or upload a new file.
            </p>
            <Button onClick={() => setUploadOpen(true)} className="mt-4">
              Upload document
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {filteredDocs.map((doc) => {
              const badge = doc.result ?? doc.type;
              const tone =
                doc.result === "Pass" ? "green" : doc.result === "Fail" ? "red" : "sand";
              return (
                <li key={doc.id}>
                  <Link
                    href={`/project-data/${doc.id}`}
                    onMouseEnter={() => setPreviewDocId(doc.id)}
                    className="flex min-h-[76px] items-center gap-3.5 rounded-[24px] bg-white p-3.5 shadow-[0_8px_22px_rgba(214,128,60,0.13)]"
                  >
                    <IconTile icon={FileText} tone="sand" className="h-12 w-12" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-bold leading-snug text-ink">
                        {doc.title}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-muted">
                        {doc.category} · {doc.date}
                      </p>
                    </div>
                    <Tag tone={tone}>{badge}</Tag>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
        </div>

        {/* Desktop-only Preview Pane & Revision History (>= 1024 px) */}
        <aside className="hidden lg:col-span-5 lg:block">
          {(() => {
            const active = docs.find((d) => d.id === previewDocId) ?? docs[0];
            if (!active) return null;
            const firstPage = active.pages[0];
            return (
              <div className="sticky top-24 space-y-4">
                <div className="rounded-[24px] bg-white p-5 shadow-[0_8px_22px_rgba(214,128,60,0.13)]">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-wide text-muted">
                      Preview Pane
                    </span>
                    <Button onClick={() => setUploadOpen(true)} className="min-h-10 px-4 text-[13px]">
                      <Upload size={14} aria-hidden="true" />
                      Bulk upload
                    </Button>
                  </div>
                  <h3 className="text-[18px] font-extrabold text-ink">{active.title}</h3>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {active.category} · {active.revision ?? "Rev 1"} · {active.date}
                  </p>
                  {firstPage && (
                    <div className="mt-4 rounded-2xl bg-cream p-4">
                      <p className="font-bold text-ink">{firstPage.title}</p>
                      <p className="mt-1 text-[13px] text-muted">{firstPage.summary}</p>
                      <ul className="mt-3 space-y-1.5 text-[13px] text-ink">
                        {firstPage.lines.map((line, i) => (
                          <li key={i}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-grey-soft pt-3 text-[12px] text-muted">
                    <span>Revision history: {active.revision ?? "Rev 1"} (current)</span>
                    <Link
                      href={`/project-data/${active.id}`}
                      className="font-bold text-amber-dark hover:underline"
                    >
                      Open full viewer →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })()}
        </aside>
      </div>

      {/* Upload bottom sheet */}
      <BottomSheet open={uploadOpen} title="Upload document" onClose={() => setUploadOpen(false)}>
        <form onSubmit={handleUpload} className="space-y-4">
          {/* Source picker */}
          <div>
            <p className="mb-2 text-[14px] font-bold text-ink">Source (max 25 MB)</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "camera" as const, label: "Camera scan", Icon: Camera },
                { key: "gallery" as const, label: "Gallery", Icon: ImageIcon },
                { key: "file" as const, label: "File picker", Icon: FileUp },
              ].map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSource(key);
                    fileInputRef.current?.click();
                  }}
                  aria-pressed={source === key}
                  className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl p-2 text-[13px] font-bold ${
                    source === key ? "bg-ink text-white" : "bg-white text-ink"
                  }`}
                >
                  <Icon size={20} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={
                source === "camera" || source === "gallery"
                  ? "image/*"
                  : ".pdf,.jpg,.jpeg,.png,.xls,.xlsx,.doc,.docx"
              }
              capture={source === "camera" ? "environment" : undefined}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setSelectedFile(f);
                if (f && !title.trim()) {
                  setTitle(f.name.replace(/\.[^.]+$/, ""));
                }
                setFormError("");
              }}
              className="sr-only"
              aria-label="Choose document file"
            />
            {selectedFile && (
              <p className="mt-2 truncate rounded-xl bg-st-completed/60 px-3 py-1.5 text-[12px] font-bold text-ink">
                Attached: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(0)} KB)
              </p>
            )}
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Category *</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DocCategory)}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] font-medium text-ink"
            >
              {documentCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Title *</span>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError("");
              }}
              placeholder="e.g. Foundation Layout Rev D"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink placeholder:text-muted"
            />
          </label>

          {existingMatch && (
            <div className="rounded-2xl bg-st-delayed/50 p-3 text-[13px] font-bold text-ink">
              A file with this title exists. Uploading will offer “Replace as new revision” and keep old revisions in history.
            </div>
          )}

          {category === "Test Reports" && (
            <div>
              <p className="mb-1.5 text-[14px] font-bold text-ink">Test result</p>
              <div className="flex gap-2">
                <FilterChip label="Pass" selected={testResult === "Pass"} onClick={() => setTestResult("Pass")} />
                <FilterChip label="Fail" selected={testResult === "Fail"} onClick={() => setTestResult("Fail")} />
              </div>
            </div>
          )}

          {category === "IPCs" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[14px] font-bold text-ink">IPC number</span>
                <input
                  type="text"
                  value={ipcNumber}
                  onChange={(e) => setIpcNumber(e.target.value)}
                  placeholder="IPC-04"
                  className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[14px] font-bold text-ink">Amount</span>
                <input
                  type="text"
                  value={ipcAmount}
                  onChange={(e) => setIpcAmount(e.target.value)}
                  placeholder="Rs 2.5M"
                  className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[14px] font-bold text-ink">Doc number</span>
              <input
                type="text"
                value={docNo}
                onChange={(e) => setDocNo(e.target.value)}
                placeholder="Optional"
                className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[14px] font-bold text-ink">Revision</span>
              <input
                type="text"
                value={revision}
                onChange={(e) => setRevision(e.target.value)}
                placeholder="Rev 1"
                className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Remarks</span>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional notes"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>

          {formError && <p className="text-[14px] font-bold text-deep-2">{formError}</p>}

          <Button type="submit" disabled={uploading} className="w-full">
            {uploading
              ? "Uploading…"
              : existingMatch
                ? "Replace as new revision"
                : "Upload document"}
          </Button>
        </form>
      </BottomSheet>
    </>
  );
}

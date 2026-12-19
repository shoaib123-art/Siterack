"use client";

import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import Tag from "@/components/ui/Tag";
import {
  initialBoqImportRows,
  mockBoqImportSourceTotal,
  type BoqReviewRow,
} from "@/data/mock";
import type { SectionCheck } from "@/lib/boq/excel-parser";

type Step = "upload" | "review" | "confirmed";
type FileKind = "Excel (.xlsx)" | "Text PDF" | "Scanned PDF" | "Photo of pages";

export default function BoqImportClient() {
  const { user, activeProjectId } = useProject();
  const [step, setStep] = useState<Step>("upload");
  const [fileKind, setFileKind] = useState<FileKind>("Excel (.xlsx)");
  const [fileName, setFileName] = useState("sample-clean-boq.xlsx");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [providerUsed, setProviderUsed] = useState<string>("sample");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<BoqReviewRow[]>(initialBoqImportRows);
  const [sourceTotal, setSourceTotal] = useState<number>(mockBoqImportSourceTotal);
  const [sectionChecks, setSectionChecks] = useState<SectionCheck[]>([]);
  const [activeRowId, setActiveRowId] = useState<string>(initialBoqImportRows[0]?.id ?? "");
  const [savedRevision, setSavedRevision] = useState("Rev 3");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const checks = useMemo(() => {
    const grandTotal = rows.reduce((s, r) => s + r.amount, 0);
    const diff = Math.abs(grandTotal - sourceTotal);
    const rowMismatches = rows.filter(
      (r) => Math.abs(r.qty * r.rate - r.amount) > 1,
    ).length;
    const doubtfulCount = rows.reduce(
      (s, r) => s + (r.doubtfulFields?.length ?? 0),
      0,
    );
    return {
      grandTotal,
      sourceTotal,
      totalsMatch: diff < 1,
      diff,
      rowMismatches,
      doubtfulCount,
    };
  }, [rows, sourceTotal]);

  async function handleExtract() {
    setErrorMsg("");
    if (selectedFile) {
      setBusy(true);
      try {
        const fd = new FormData();
        fd.append("file", selectedFile);
        if (activeProjectId) fd.append("projectId", activeProjectId);
        const res = await fetch("/api/boq/extract", { method: "POST", body: fd });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json.error ?? "Could not extract BOQ from this file.");
          return;
        }
        if (!Array.isArray(json.rows) || json.rows.length === 0) {
          setErrorMsg(json.warnings?.[0] ?? "No BOQ rows found in this file.");
          return;
        }
        setRows(json.rows);
        setSourceTotal(json.sourceGrandTotal ?? json.extractedGrandTotal);
        setSectionChecks(json.sectionChecks ?? []);
        setProviderUsed(json.provider ?? "extractor");
        setActiveRowId(json.rows[0]?.id ?? "");
        setStep("review");
      } finally {
        setBusy(false);
      }
      return;
    }
    // Demo fallback when no file is picked
    setStep("review");
  }

  async function handleConfirm() {
    setErrorMsg("");
    if (user && activeProjectId) {
      setBusy(true);
      try {
        const res = await fetch("/api/boq/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: activeProjectId,
            fileName,
            sourceTotal,
            rows,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json.error ?? "Could not save confirmed BOQ revision.");
          return;
        }
        setSavedRevision(json.revision?.revision ?? "Rev 1");
        setStep("confirmed");
      } finally {
        setBusy(false);
      }
      return;
    }
    setStep("confirmed");
  }

  function updateCell(
    id: string,
    field: "itemNo" | "description" | "unit" | "qty" | "rate",
    raw: string,
  ) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r };
        if (field === "qty" || field === "rate") {
          const val = raw === "" ? 0 : Number(raw);
          if (Number.isNaN(val) || val < 0) return r;
          next[field] = val;
          next.amount = Number((next.qty * next.rate).toFixed(2));
        } else {
          next[field] = raw;
        }
        // Clear doubtful flag once the user has reviewed/edited that cell
        if (next.doubtfulFields) {
          next.doubtfulFields = next.doubtfulFields.filter((f) => f !== field);
        }
        return next;
      }),
    );
  }

  return (
    <>
      <PageHeader title="BOQ Import" />

      {/* Step indicator */}
      <div className="mb-5 flex items-center gap-2 text-[13px] font-bold">
        <span
          className={`rounded-full px-3.5 py-1.5 ${
            step === "upload" ? "bg-ink text-white" : "bg-st-completed text-ink"
          }`}
        >
          1. Upload
        </span>
        <span className="text-muted">→</span>
        <span
          className={`rounded-full px-3.5 py-1.5 ${
            step === "review"
              ? "bg-ink text-white"
              : step === "confirmed"
                ? "bg-st-completed text-ink"
                : "bg-white text-muted"
          }`}
        >
          2. Review &amp; Confirm
        </span>
      </div>

      {/* STEP 1: Upload */}
      {step === "upload" && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-[18px] font-bold text-ink">Choose BOQ source</h2>
            <p className="mt-1 text-[13px] text-muted">
              AI extraction creates a draft only. Nothing is saved to the tracking sheet until you review and confirm.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {(
                [
                  { kind: "Excel (.xlsx)" as const, Icon: FileSpreadsheet },
                  { kind: "Text PDF" as const, Icon: FileText },
                  { kind: "Scanned PDF" as const, Icon: Upload },
                  { kind: "Photo of pages" as const, Icon: Camera },
                ] as const
              ).map(({ kind, Icon }) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setFileKind(kind)}
                  aria-pressed={fileKind === kind}
                  className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl p-3 text-[13px] font-bold ${
                    fileKind === kind ? "bg-ink text-white" : "bg-grey-soft text-ink"
                  }`}
                >
                  <Icon size={20} aria-hidden="true" />
                  {kind}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.pdf,image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setSelectedFile(f);
                  if (previewUrl) URL.revokeObjectURL(previewUrl);
                  if (f) {
                    setFileName(f.name);
                    if (f.type.startsWith("image/") || f.type === "application/pdf") {
                      setPreviewUrl(URL.createObjectURL(f));
                    } else {
                      setPreviewUrl(null);
                    }
                  } else {
                    setPreviewUrl(null);
                  }
                  setErrorMsg("");
                }}
                className="sr-only"
                aria-label="Choose BOQ file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-grey-soft/80 px-4 text-[14px] font-bold text-ink"
              >
                <span className="truncate">{selectedFile ? selectedFile.name : `Choose file (or use sample: ${fileName})`}</span>
                <span className="ml-2 shrink-0 rounded-full bg-sand px-3 py-1 text-[12px] font-extrabold text-ink">
                  Browse
                </span>
              </button>
            </div>

            {errorMsg && (
              <p role="alert" className="mt-3 rounded-xl bg-st-critical p-3 text-[13px] font-bold text-ink">
                {errorMsg}
              </p>
            )}

            <Button onClick={handleExtract} disabled={busy} className="mt-5 w-full">
              {busy ? "Extracting BOQ…" : "Extract BOQ draft"}
            </Button>
          </Card>
        </div>
      )}

      {/* STEP 2: Editable review table beside source */}
      {step === "review" && (
        <div className="space-y-4">
          {/* Source preview card (shows uploaded image/PDF or original rows beside the review table) */}
          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[13px] font-bold uppercase tracking-wide text-muted">
                Source preview · {fileName}
              </p>
              <Tag>{providerUsed !== "sample" ? providerUsed : fileKind}</Tag>
            </div>
            {previewUrl && selectedFile?.type.startsWith("image/") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`Original BOQ photo ${fileName}`}
                className="mb-3 max-h-[260px] w-full rounded-2xl border border-grey object-contain bg-white"
              />
            )}
            {previewUrl && selectedFile?.type === "application/pdf" && (
              <iframe
                src={previewUrl}
                title={`Original BOQ PDF ${fileName}`}
                className="mb-3 h-[260px] w-full rounded-2xl border border-grey bg-white"
              />
            )}
            <div className="space-y-1.5 rounded-2xl bg-grey-soft/80 p-3 font-mono text-[11px] leading-relaxed text-ink">
              {rows.map((r) => (
                <p
                  key={r.id}
                  className={`rounded-lg px-2 py-1 ${
                    activeRowId === r.id ? "bg-st-delayed font-bold text-ink" : "text-muted"
                  }`}
                >
                  {r.sourceLine}
                </p>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-muted">
              Tap any row below to highlight its matching line in the original BOQ.
            </p>
          </Card>

          {/* Automatic totals & checks */}
          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-ink">Automatic checks</h2>
              {checks.totalsMatch && checks.rowMismatches === 0 ? (
                <Tag tone="green">Totals match</Tag>
              ) : (
                <Tag tone="amber">Check totals</Tag>
              )}
            </div>
            <dl className="space-y-1.5 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-muted">Extracted grand total</dt>
                <dd className="font-extrabold text-ink">
                  Rs {checks.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Source BOQ total</dt>
                <dd className="font-bold text-ink">
                  Rs {checks.sourceTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Qty × Rate = Amount</dt>
                <dd className="font-bold text-ink">
                  {checks.rowMismatches === 0 ? "All rows valid" : `${checks.rowMismatches} mismatch`}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Units normalised</dt>
                <dd className="font-bold text-ink">cum / sqm / rft / kg / nos (original kept)</dd>
              </div>
              {sectionChecks.length > 0 && (
                <div className="border-t border-grey-soft pt-2">
                  <p className="mb-1 text-[12px] font-bold text-muted">Section subtotals</p>
                  {sectionChecks.map((sc) => (
                    <div key={sc.section} className="flex justify-between text-[12px]">
                      <span className="text-muted">{sc.section}</span>
                      <span className={sc.matches ? "font-bold text-ink" : "font-bold text-deep-2"}>
                        Rs {sc.extractedSubtotal.toLocaleString()} {sc.matches ? "✓" : "≠ source"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </dl>
            {checks.doubtfulCount > 0 && (
              <p className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-st-delayed/60 px-3 py-2 text-[12px] font-bold text-ink">
                <AlertTriangle size={15} aria-hidden="true" className="shrink-0" />
                {checks.doubtfulCount} doubtful OCR cells highlighted in amber — tap to verify or edit.
              </p>
            )}
          </Card>

          {/* Editable review table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="BOQ review table">
              <table className="w-full border-collapse text-[13px]">
                <caption className="sr-only">Editable extracted BOQ review table</caption>
                <thead>
                  <tr className="border-b-2 border-grey-soft text-left text-[12px] font-bold text-muted">
                    <th scope="col" className="px-2.5 py-3 whitespace-nowrap">Item</th>
                    <th scope="col" className="min-w-[200px] px-2.5 py-3">Description (exact)</th>
                    <th scope="col" className="px-2.5 py-3 text-center whitespace-nowrap">Unit</th>
                    <th scope="col" className="px-2.5 py-3 text-right whitespace-nowrap">Qty</th>
                    <th scope="col" className="px-2.5 py-3 text-right whitespace-nowrap">Rate</th>
                    <th scope="col" className="px-2.5 py-3 text-right whitespace-nowrap">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const isDoubtful = (f: "qty" | "rate" | "unit" | "description") =>
                      row.doubtfulFields?.includes(f) ?? false;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setActiveRowId(row.id)}
                        className={`border-b border-grey-soft align-top last:border-0 ${
                          activeRowId === row.id ? "bg-cream/80" : ""
                        }`}
                      >
                        <td className="px-2.5 py-2.5 font-bold text-ink whitespace-nowrap">
                          {row.itemNo}
                          <span className="mt-1 block text-[10px] font-bold text-muted">
                            {row.section}
                          </span>
                        </td>
                        <td className="px-2.5 py-2">
                          <textarea
                            rows={3}
                            aria-label={`Description for item ${row.itemNo}`}
                            value={row.description}
                            onChange={(e) => updateCell(row.id, "description", e.target.value)}
                            className={`w-full rounded-xl px-2 py-1.5 text-[12px] leading-snug text-ink ${
                              isDoubtful("description")
                                ? "border-2 border-orange-2 bg-st-delayed/60"
                                : "bg-grey-soft/60"
                            }`}
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="text"
                            aria-label={`Unit for item ${row.itemNo}`}
                            value={row.unit}
                            onChange={(e) => updateCell(row.id, "unit", e.target.value)}
                            className="h-10 w-[56px] rounded-xl bg-grey-soft/80 px-1.5 text-center text-[13px] font-bold text-ink"
                          />
                          <span className="mt-0.5 block text-[10px] text-muted">
                            orig: {row.originalUnit}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            aria-label={`Quantity for item ${row.itemNo}`}
                            value={row.qty}
                            onChange={(e) => updateCell(row.id, "qty", e.target.value)}
                            className={`h-10 w-[76px] rounded-xl px-2 text-right text-[13px] font-extrabold text-ink ${
                              isDoubtful("qty")
                                ? "border-2 border-orange-2 bg-st-delayed/70"
                                : "bg-grey-soft/80"
                            }`}
                          />
                        </td>
                        <td className="px-2 py-2 text-right">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            aria-label={`Rate for item ${row.itemNo}`}
                            value={row.rate}
                            onChange={(e) => updateCell(row.id, "rate", e.target.value)}
                            className={`h-10 w-[86px] rounded-xl px-2 text-right text-[13px] font-extrabold text-ink ${
                              isDoubtful("rate")
                                ? "border-2 border-orange-2 bg-st-delayed/70"
                                : "bg-grey-soft/80"
                            }`}
                          />
                        </td>
                        <td className="px-2.5 py-3 text-right font-extrabold text-ink whitespace-nowrap">
                          {row.amount.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {errorMsg && (
            <p role="alert" className="rounded-xl bg-st-critical p-3 text-[13px] font-bold text-ink">
              {errorMsg}
            </p>
          )}

          <div className="flex gap-3">
            <Button variant="white" onClick={() => setStep("upload")} className="flex-1">
              Back
            </Button>
            <Button onClick={handleConfirm} disabled={busy} className="flex-[2]">
              {busy ? "Saving revision…" : "Confirm BOQ"}
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: Confirmed */}
      {step === "confirmed" && (
        <Card className="p-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-st-completed text-ink">
            <CheckCircle2 size={28} aria-hidden="true" />
          </div>
          <h2 className="text-[20px] font-extrabold text-ink">BOQ {savedRevision} confirmed</h2>
          <p className="mt-1.5 text-[14px] text-muted">
            {rows.length} BOQ lines verified (Rs{" "}
            {checks.grandTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })}). Ready for the tracking sheet.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <Button href="/progress" className="w-full">
              Open Progress tracking sheet
            </Button>
            <Link
              href="/more"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-grey-soft px-6 text-[15px] font-bold text-ink"
            >
              Back to More
            </Link>
          </div>
        </Card>
      )}
    </>
  );
}

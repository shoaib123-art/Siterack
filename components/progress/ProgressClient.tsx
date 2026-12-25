"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  FileSpreadsheet,
  FileText,
  GitMerge,
  Pencil,
  Plus,
  Ruler,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import CounterChip from "@/components/ui/CounterChip";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import StatusChip from "@/components/ui/StatusChip";
import UndoToast from "@/components/ui/UndoToast";
import { activities as initialActivities, TODAY, type Activity } from "@/data/mock";
import { activityStatus, percentDone, plannedPercent } from "@/lib/status";

type FilterKey = "all" | "not_started" | "in_progress" | "delayed" | "completed";

type TrackRow = Activity & {
  isExtra?: boolean;
  archived?: boolean;
  archiveReason?: string;
  overrunReason?: string;
  boqDescription: string;
};

function recalc(row: TrackRow): TrackRow {
  const pct = percentDone(row.done, row.today, row.boqQty);
  const status = activityStatus({
    pct,
    plannedPct: row.plannedPct,
    finish: row.finish,
    todayIso: TODAY,
    onHold: row.onHold,
  });
  return { ...row, pct, status };
}

function formatMillions(rs: number) {
  return `Rs ${(rs / 1_000_000).toFixed(1)}M`;
}

export default function ProgressClient() {
  const { user, activeProjectId } = useProject();
  const [rows, setRows] = useState<TrackRow[]>(() =>
    initialActivities.map((a) => ({
      ...a,
      boqDescription: `BOQ Item ${a.sno}.01 — ${a.name} (${a.section}), complete as per drawings and technical specifications.`,
    })),
  );
  const [unassignedBoqCount, setUnassignedBoqCount] = useState(0);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [reorderMode, setReorderMode] = useState(false);
  const [toast, setToast] = useState("");
  const [undoSnapshot, setUndoSnapshot] = useState<TrackRow[] | null>(null);

  // Load real activities & progress from Supabase when signed in with an active project
  useEffect(() => {
    if (!user || !activeProjectId) return;
    let cancelled = false;
    fetch(`/api/activities?projectId=${encodeURIComponent(activeProjectId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json || cancelled || !Array.isArray(json.activities)) return;
        setUnassignedBoqCount(Number(json.unassignedBoqCount ?? 0));
        const todayIso = new Date().toISOString().slice(0, 10);
        const mapped: TrackRow[] = json.activities.map(
          (
            a: {
              id: string;
              sort_order: number;
              name: string;
              section: string;
              unit: string;
              boq_qty: number;
              rate: number;
              done: number;
              planned_start?: string;
              planned_finish?: string;
              is_extra?: boolean;
              on_hold_reason?: string;
              boqLines?: { item_no: string; description: string }[];
            },
            idx: number,
          ) => {
            const start = a.planned_start ?? todayIso;
            const finish = a.planned_finish ?? "2027-03-30";
            const plannedPct = plannedPercent(start, finish, todayIso);
            const pct = percentDone(Number(a.done || 0), 0, Number(a.boq_qty || 0));
            const status = activityStatus({
              pct,
              plannedPct,
              finish,
              todayIso,
              onHold: Boolean(a.on_hold_reason),
            });
            const boqDesc =
              a.boqLines && a.boqLines.length > 0
                ? a.boqLines.map((b) => `[${b.item_no}] ${b.description}`).join(" | ")
                : `Tracking sheet activity (${a.section})`;
            return {
              id: a.id,
              sno: a.sort_order || idx + 1,
              name: a.name,
              unit: a.unit,
              boqQty: Number(a.boq_qty || 0),
              done: Number(a.done || 0),
              today: 0,
              rate: Number(a.rate || 0),
              section: a.section,
              start,
              finish,
              pct,
              plannedPct,
              status,
              isExtra: Boolean(a.is_extra),
              boqDescription: boqDesc,
            };
          },
        );
        setRows(mapped);
      })
      .catch(() => {
        // Offline fallback keeps current rows
      });
    return () => {
      cancelled = true;
    };
  }, [user, activeProjectId]);

  // Active bottom sheet
  const [sheet, setSheet] = useState<
    | null
    | { type: "boq"; row: TrackRow }
    | { type: "drawings"; row: TrackRow }
    | { type: "add" }
    | { type: "rename" }
    | { type: "delete" }
    | { type: "merge" }
  >(null);

  // Form states for sheets
  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState("cum");
  const [newBoqQty, setNewBoqQty] = useState("50");
  const [newSection, setNewSection] = useState("Superstructure");
  const [newIsExtra, setNewIsExtra] = useState(true);

  const [selectedId, setSelectedId] = useState<string>(initialActivities[0]?.id ?? "");
  const [renameValue, setRenameValue] = useState("");
  const [archiveReason, setArchiveReason] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState<string>(initialActivities[1]?.id ?? "");
  const [sheetError, setSheetError] = useState("");

  const activeRows = useMemo(() => rows.filter((r) => !r.archived), [rows]);

  const counts = useMemo(() => {
    return {
      not_started: activeRows.filter((r) => r.status === "not_started").length,
      in_progress: activeRows.filter((r) => r.status === "in_progress").length,
      delayed: activeRows.filter((r) => r.status === "delayed" || r.status === "critical").length,
      completed: activeRows.filter((r) => r.status === "completed").length,
    };
  }, [activeRows]);

  const totals = useMemo(() => {
    const totalRs = activeRows.reduce((s, r) => s + r.boqQty * r.rate, 0);
    const earnedRs = activeRows.reduce((s, r) => s + Math.min(r.done + r.today, r.boqQty) * r.rate, 0);
    return { earnedRs, totalRs };
  }, [activeRows]);

  const visibleRows = useMemo(() => {
    if (filter === "all") return activeRows;
    if (filter === "delayed") {
      return activeRows.filter((r) => r.status === "delayed" || r.status === "critical");
    }
    return activeRows.filter((r) => r.status === filter);
  }, [activeRows, filter]);

  function showToast(msg: string, snapshot?: TrackRow[]) {
    setToast(msg);
    setUndoSnapshot(snapshot ?? null);
    setTimeout(() => {
      setToast("");
      setUndoSnapshot(null);
    }, 5000);
  }

  function handleTodayChange(id: string, raw: string) {
    const parsed = raw === "" ? 0 : Number(raw);
    if (Number.isNaN(parsed) || parsed < 0) return;
    setRows((prev) =>
      prev.map((r) => (r.id === id ? recalc({ ...r, today: parsed }) : r)),
    );
  }

  function handleOverrunReasonChange(id: string, reason: string) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, overrunReason: reason } : r)));
  }

  async function handleSaveToday() {
    // SPEC S5.3: Cumulative quantity cannot exceed BOQ quantity without a typed reason.
    const missingReason = activeRows.find(
      (r) => r.today > 0 && r.done + r.today > r.boqQty && !r.overrunReason?.trim(),
    );
    if (missingReason) {
      showToast(`Enter a reason before exceeding BOQ qty on "${missingReason.name}".`);
      return;
    }

    const toSave = activeRows.filter((r) => r.today > 0);
    if (toSave.length === 0) {
      showToast("Enter a quantity in an orange box first.");
      return;
    }

    if (user && activeProjectId) {
      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: activeProjectId,
          entries: toSave.map((r) => ({
            activityId: r.id,
            qty: r.today,
            overrunReason: r.overrunReason,
          })),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Could not save quantities.");
        return;
      }
    }

    setRows((prev) =>
      prev.map((r) =>
        r.today > 0 ? recalc({ ...r, done: Number((r.done + r.today).toFixed(2)), today: 0 }) : r,
      ),
    );
    showToast(
      `Saved today’s quantities for ${toSave.length} ${toSave.length === 1 ? "activity" : "activities"}${user ? " to database" : ""}.`,
    );
  }

  function moveRow(id: string, dir: -1 | 1) {
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy.map((r, i) => ({ ...r, sno: i + 1 }));
    });
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    const qty = Number(newBoqQty);
    if (!newName.trim() || Number.isNaN(qty) || qty <= 0) {
      setSheetError("Enter an activity name and a BOQ quantity above 0.");
      return;
    }
    let createdId = `a-${Date.now()}`;
    if (user && activeProjectId) {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: activeProjectId,
          name: newName.trim(),
          unit: newUnit,
          boqQty: qty,
          section: newSection,
          isExtra: newIsExtra,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSheetError(err.error ?? "Could not save activity.");
        return;
      }
      const json = await res.json();
      if (json.activity?.id) createdId = json.activity.id;
    }
    const created: TrackRow = recalc({
      id: createdId,
      sno: rows.length + 1,
      name: newName.trim(),
      unit: newUnit,
      boqQty: qty,
      done: 0,
      today: 0,
      rate: newIsExtra ? 0 : 1000,
      section: newSection,
      start: TODAY,
      finish: "2027-03-30",
      pct: 0,
      plannedPct: 0,
      status: "not_started",
      isExtra: newIsExtra,
      boqDescription: newIsExtra
        ? "Extra site activity (not in original BOQ)."
        : `Linked BOQ item for ${newName.trim()}.`,
    });
    setRows((prev) => [...prev, created].map((r, i) => ({ ...r, sno: i + 1 })));
    setNewName("");
    setNewBoqQty("50");
    setSheetError("");
    setSheet(null);
    showToast(`Added "${created.name}".`);
  }

  async function handleRenameActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!renameValue.trim()) {
      setSheetError("Enter the new name.");
      return;
    }
    if (user && activeProjectId) {
      const res = await fetch(`/api/activities/${encodeURIComponent(selectedId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: renameValue.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSheetError(err.error ?? "Could not rename activity.");
        return;
      }
    }
    setRows((prev) =>
      prev.map((r) => (r.id === selectedId ? { ...r, name: renameValue.trim() } : r)),
    );
    setSheetError("");
    setSheet(null);
    showToast("Activity renamed.");
  }

  async function handleDeleteOrArchive(e: React.FormEvent) {
    e.preventDefault();
    const target = activeRows.find((r) => r.id === selectedId);
    if (!target) return;
    const hasProgress = target.done + target.today > 0;
    if (hasProgress && !archiveReason.trim()) {
      setSheetError("Activities with recorded progress cannot be deleted — type a reason to archive.");
      return;
    }
    if (user && activeProjectId) {
      const res = hasProgress
        ? await fetch(`/api/activities/${encodeURIComponent(target.id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ archived: true, archive_reason: archiveReason.trim() }),
          })
        : await fetch(`/api/activities/${encodeURIComponent(target.id)}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSheetError(err.error ?? "Could not update activity.");
        return;
      }
    }
    const previous = rows;
    if (hasProgress) {
      setRows((prev) =>
        prev.map((r) =>
          r.id === target.id ? { ...r, archived: true, archiveReason: archiveReason.trim() } : r,
        ),
      );
      showToast(`Archived "${target.name}" (reason logged).`, previous);
    } else {
      setRows((prev) =>
        prev.filter((r) => r.id !== target.id).map((r, i) => ({ ...r, sno: i + 1 })),
      );
      showToast(`Deleted "${target.name}".`, previous);
    }
    setArchiveReason("");
    setSheetError("");
    setSheet(null);
  }

  function handleMergeActivities(e: React.FormEvent) {
    e.preventDefault();
    if (selectedId === mergeTargetId) {
      setSheetError("Pick two different activities to merge.");
      return;
    }
    const first = activeRows.find((r) => r.id === selectedId);
    const second = activeRows.find((r) => r.id === mergeTargetId);
    if (!first || !second) return;

    const merged = recalc({
      ...first,
      name: `${first.name} + ${second.name}`,
      boqQty: first.boqQty + second.boqQty,
      done: first.done + second.done,
      today: first.today + second.today,
      boqDescription: `${first.boqDescription} | Merged with: ${second.boqDescription}`,
    });

    setRows((prev) =>
      prev
        .filter((r) => r.id !== second.id)
        .map((r) => (r.id === first.id ? merged : r))
        .map((r, i) => ({ ...r, sno: i + 1 })),
    );
    setSheetError("");
    setSheet(null);
    showToast(`Merged into "${merged.name}".`);
  }

  const toggleFilter = (key: FilterKey) =>
    setFilter((cur) => (cur === key ? "all" : key));

  const targetForDelete = activeRows.find((r) => r.id === selectedId);

  return (
    <>
      <PageHeader
        title="Progress"
        action={
          <button
            type="button"
            aria-label={reorderMode ? "Done reordering" : "Reorder activities"}
            aria-pressed={reorderMode}
            onClick={() => setReorderMode((v) => !v)}
            className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-[0_6px_16px_rgba(214,128,60,0.13)] ${
              reorderMode ? "bg-ink text-white" : "bg-white text-ink"
            }`}
          >
            <Pencil size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        }
      />

      {/* Status counter chips at top (tap to filter) */}
      <div className="mb-5 grid grid-cols-4 gap-2" role="group" aria-label="Filter by status">
        <CounterChip
          count={counts.not_started}
          label="Not started"
          bg="bg-st-not-started"
          active={filter === "not_started"}
          onClick={() => toggleFilter("not_started")}
        />
        <CounterChip
          count={counts.in_progress}
          label="In progress"
          bg="bg-st-in-progress"
          active={filter === "in_progress"}
          onClick={() => toggleFilter("in_progress")}
        />
        <CounterChip
          count={counts.delayed}
          label="Delayed"
          bg="bg-st-delayed"
          active={filter === "delayed"}
          onClick={() => toggleFilter("delayed")}
        />
        <CounterChip
          count={counts.completed}
          label="Done"
          bg="bg-st-completed"
          active={filter === "completed"}
          onClick={() => toggleFilter("completed")}
        />
      </div>

      {/* Section header + Earned value */}
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <h2 className="text-[22px] font-bold">Activities</h2>
        <p className="text-[14px] font-medium text-muted">
          Earned {formatMillions(totals.earnedRs)} of {formatMillions(totals.totalRs).replace("Rs ", "")}
        </p>
      </div>
      <p className="mb-3 text-[13px] leading-snug text-muted">
        Enter the measured quantity in the orange box. The % and status update by themselves. Swipe sideways for all columns.
      </p>

      {/* Activity management buttons */}
      <div className="no-scrollbar -mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1" role="toolbar" aria-label="Manage activities">
        <button
          type="button"
          onClick={() => {
            setSheetError("");
            setSheet({ type: "add" });
          }}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
        >
          <Plus size={16} aria-hidden="true" />
          Add activity
        </button>
        <button
          type="button"
          onClick={() => {
            const first = activeRows[0];
            if (first) {
              setSelectedId(first.id);
              setRenameValue(first.name);
            }
            setSheetError("");
            setSheet({ type: "rename" });
          }}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
        >
          <Pencil size={15} aria-hidden="true" />
          Rename
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeRows[0]) setSelectedId(activeRows[0].id);
            if (activeRows[1]) setMergeTargetId(activeRows[1].id);
            setSheetError("");
            setSheet({ type: "merge" });
          }}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
        >
          <GitMerge size={15} aria-hidden="true" />
          Merge
        </button>
        <button
          type="button"
          onClick={() => setReorderMode((v) => !v)}
          aria-pressed={reorderMode}
          className={`inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold shadow-[0_4px_12px_rgba(214,128,60,0.12)] ${
            reorderMode ? "bg-ink text-white" : "bg-white text-ink"
          }`}
        >
          <ArrowUp size={15} aria-hidden="true" />
          {reorderMode ? "Done reorder" : "Reorder"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeRows[0]) setSelectedId(activeRows[0].id);
            setArchiveReason("");
            setSheetError("");
            setSheet({ type: "delete" });
          }}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
        >
          <Trash2 size={15} aria-hidden="true" />
          Delete
        </button>
        <button
          type="button"
          onClick={() => {
            if (user && activeProjectId) {
              window.open(`/api/progress/export?projectId=${encodeURIComponent(activeProjectId)}&format=xlsx`, "_blank");
            } else {
              showToast("Sign in to export your live project tracking sheet to Excel.");
            }
          }}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
        >
          <FileSpreadsheet size={15} aria-hidden="true" />
          Excel
        </button>
        <button
          type="button"
          onClick={() => {
            if (user && activeProjectId) {
              window.open(`/api/progress/export?projectId=${encodeURIComponent(activeProjectId)}&format=pdf`, "_blank");
            } else {
              showToast("Sign in to export your live project tracking sheet to PDF.");
            }
          }}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
        >
          <Download size={15} aria-hidden="true" />
          PDF
        </button>
      </div>

      {unassignedBoqCount > 0 && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-2xl bg-st-delayed px-4 py-3 text-[13px] font-bold text-ink"
        >
          <AlertTriangle size={17} aria-hidden="true" className="shrink-0" />
          <span>
            {unassignedBoqCount} BOQ {unassignedBoqCount === 1 ? "line is" : "lines are"} not assigned to an activity — assign them so totals always match the BOQ.
          </span>
        </div>
      )}

      <UndoToast
        message={toast}
        onUndo={
          undoSnapshot
            ? () => {
                setRows(undoSnapshot);
                setToast("");
                setUndoSnapshot(null);
              }
            : undefined
        }
      />

      {activeRows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No activities in tracking sheet"
          description="Import a BOQ or add your first activity to start measuring daily site progress."
          actionLabel="Add activity"
          onAction={() => {
            setSheetError("");
            setSheet({ type: "add" });
          }}
        />
      ) : (
      /* Tracking sheet table (exact columns from SPEC S5.3 — NO Balance column) */
      <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_8px_22px_rgba(214,128,60,0.13)]">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Progress tracking sheet">
          <table className="w-full border-collapse text-[14px]">
            <caption className="sr-only">BOQ Progress Tracking Sheet</caption>
            <thead>
              <tr className="border-b-2 border-grey-soft text-left text-[13px] font-bold text-muted">
                <th scope="col" className="px-3 py-3 whitespace-nowrap">S.No</th>
                <th scope="col" className="sticky-col min-w-[184px] px-3 py-3 shadow-[2px_0_6px_rgba(43,36,32,0.05)]">
                  Activity
                </th>
                <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">Unit</th>
                <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">BOQ qty</th>
                <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">Done to date</th>
                <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">Today measured</th>
                <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">%</th>
                <th scope="col" className="px-3 py-3 whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted">
                    No activities match this filter. Tap the active status chip again to show all.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, idx) => {
                  const exceedsBoq = row.done + row.today > row.boqQty;
                  return (
                    <tr key={row.id} className="border-b border-grey-soft align-middle last:border-0">
                      <td className="px-3 py-2.5 font-bold text-ink">{row.sno}</td>
                      <td className="sticky-col min-w-[184px] px-3 py-2 shadow-[2px_0_6px_rgba(43,36,32,0.05)]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold leading-tight text-ink">{row.name}</p>
                            {row.isExtra && (
                              <span className="mt-0.5 inline-block rounded-full bg-sand px-1.5 py-0.5 text-[10px] font-bold text-amber-dark">
                                extra
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {reorderMode ? (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Move ${row.name} up`}
                                  disabled={idx === 0}
                                  onClick={() => moveRow(row.id, -1)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-grey-soft text-ink disabled:opacity-30"
                                >
                                  <ArrowUp size={13} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${row.name} down`}
                                  disabled={idx === visibleRows.length - 1}
                                  onClick={() => moveRow(row.id, 1)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-grey-soft text-ink disabled:opacity-30"
                                >
                                  <ArrowDown size={13} aria-hidden="true" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  aria-label={`BOQ lines for ${row.name}`}
                                  title="BOQ lines"
                                  onClick={() => setSheet({ type: "boq", row })}
                                  className="inline-flex h-6 items-center gap-0.5 rounded-full bg-grey-soft px-1.5 text-[10px] font-bold text-muted hover:text-ink"
                                >
                                  <FileText size={10} aria-hidden="true" />
                                  BOQ
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Drawings for ${row.name}`}
                                  title="Drawings"
                                  onClick={() => setSheet({ type: "drawings", row })}
                                  className="inline-flex h-6 items-center gap-0.5 rounded-full bg-sand/80 px-1.5 text-[10px] font-bold text-muted hover:text-ink"
                                >
                                  <Ruler size={10} aria-hidden="true" />
                                  DWG
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center text-muted">{row.unit}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-ink">{row.boqQty}</td>
                      <td className="px-3 py-2.5 text-right font-medium text-ink">{row.done}</td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          aria-label={`Today measured for ${row.name}`}
                          value={row.today === 0 ? "" : row.today}
                          placeholder="0"
                          onChange={(e) => handleTodayChange(row.id, e.target.value)}
                          className="h-11 w-[84px] rounded-xl border-2 border-orange-2 bg-sand/70 px-2 text-center text-[15px] font-extrabold text-ink placeholder:text-muted/70"
                        />
                        {exceedsBoq && (
                          <input
                            type="text"
                            aria-label={`Reason for exceeding BOQ quantity on ${row.name}`}
                            value={row.overrunReason ?? ""}
                            onChange={(e) => handleOverrunReasonChange(row.id, e.target.value)}
                            placeholder="Reason > BOQ"
                            className="mt-1.5 block w-[110px] rounded-lg border border-deep-2 bg-st-critical/40 px-2 py-1 text-[11px] font-bold text-ink placeholder:text-ink/70"
                          />
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-extrabold text-ink whitespace-nowrap">
                        {row.pct.toFixed(0)}%
                      </td>
                      <td className="px-3 py-3">
                        <StatusChip status={row.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Save today's quantities button (matches design/progress.png) + desktop export buttons */}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <div className="hidden gap-2 lg:flex">
          <Button
            variant="white"
            onClick={() => showToast("Exported tracking sheet to Excel (.xlsx) — mock.")}
            className="min-h-[54px] px-5 text-[14px] shadow-[0_6px_16px_rgba(214,128,60,0.12)]"
          >
            Export Excel
          </Button>
          <Button
            variant="soft"
            onClick={() => showToast("Exported tracking sheet to PDF — mock.")}
            className="min-h-[54px] px-5 text-[14px]"
          >
            Export PDF
          </Button>
        </div>
        <Button onClick={handleSaveToday} className="min-h-[54px] px-7">
          Save today’s quantities
        </Button>
      </div>

      {/* Bottom sheet: BOQ lines */}
      <BottomSheet
        open={sheet?.type === "boq"}
        title="BOQ lines"
        onClose={() => setSheet(null)}
      >
        {sheet?.type === "boq" && (
          <div className="space-y-3 rounded-[20px] bg-white p-4 shadow-[0_6px_16px_rgba(214,128,60,0.12)]">
            <p className="text-[16px] font-extrabold text-ink">{sheet.row.name}</p>
            <p className="text-[14px] leading-relaxed text-muted">{sheet.row.boqDescription}</p>
            <div className="grid grid-cols-3 gap-2 border-t border-grey-soft pt-3 text-[13px]">
              <div>
                <p className="text-muted">BOQ qty</p>
                <p className="font-extrabold text-ink">
                  {sheet.row.boqQty} {sheet.row.unit}
                </p>
              </div>
              <div>
                <p className="text-muted">Rate</p>
                <p className="font-extrabold text-ink">Rs {sheet.row.rate.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-muted">Amount</p>
                <p className="font-extrabold text-ink">
                  Rs {(sheet.row.boqQty * sheet.row.rate).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Bottom sheet: Drawings */}
      <BottomSheet
        open={sheet?.type === "drawings"}
        title="Linked drawings"
        onClose={() => setSheet(null)}
      >
        {sheet?.type === "drawings" && (
          <div className="space-y-3">
            <p className="text-[14px] text-muted">
              Latest drawings linked to <strong className="text-ink">{sheet.row.name}</strong>:
            </p>
            <Link
              href="/project-data/d-drawings"
              className="flex min-h-[68px] items-center justify-between rounded-[20px] bg-white p-4 shadow-[0_6px_16px_rgba(214,128,60,0.12)]"
            >
              <div>
                <p className="font-bold text-ink">Architectural & Structural Drawings</p>
                <p className="text-[13px] text-muted">24 sheets · latest rev C · available offline</p>
              </div>
              <span className="rounded-full bg-sand px-3 py-1 text-[12px] font-bold text-ink">Open</span>
            </Link>
          </div>
        )}
      </BottomSheet>

      {/* Bottom sheet: Add activity */}
      <BottomSheet open={sheet?.type === "add"} title="Add activity" onClose={() => setSheet(null)}>
        <form onSubmit={handleAddActivity} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Activity name *</span>
            <input
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setSheetError("");
              }}
              placeholder="e.g. Ramp for wheelchair access"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[14px] font-bold text-ink">Unit</span>
              <select
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
              >
                {["cum", "sqm", "rft", "kg", "nos"].map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[14px] font-bold text-ink">BOQ qty *</span>
              <input
                type="number"
                min="1"
                step="any"
                value={newBoqQty}
                onChange={(e) => setNewBoqQty(e.target.value)}
                className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Work section</span>
            <input
              type="text"
              value={newSection}
              onChange={(e) => setNewSection(e.target.value)}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-4">
            <input
              type="checkbox"
              checked={newIsExtra}
              onChange={(e) => setNewIsExtra(e.target.checked)}
              className="h-5 w-5 accent-orange-2"
            />
            <span className="text-[14px] font-bold text-ink">Not in BOQ (mark as “extra”)</span>
          </label>
          {sheetError && <p className="text-[14px] font-bold text-deep-2">{sheetError}</p>}
          <Button type="submit" className="w-full">
            Add activity
          </Button>
        </form>
      </BottomSheet>

      {/* Bottom sheet: Rename activity */}
      <BottomSheet open={sheet?.type === "rename"} title="Rename activity" onClose={() => setSheet(null)}>
        <form onSubmit={handleRenameActivity} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Choose activity</span>
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                const found = activeRows.find((r) => r.id === e.target.value);
                if (found) setRenameValue(found.name);
              }}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            >
              {activeRows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sno}. {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">New name *</span>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => {
                setRenameValue(e.target.value);
                setSheetError("");
              }}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          {sheetError && <p className="text-[14px] font-bold text-deep-2">{sheetError}</p>}
          <Button type="submit" className="w-full">
            Save name
          </Button>
        </form>
      </BottomSheet>

      {/* Bottom sheet: Delete / Archive activity */}
      <BottomSheet
        open={sheet?.type === "delete"}
        title="Delete or archive activity"
        onClose={() => setSheet(null)}
      >
        <form onSubmit={handleDeleteOrArchive} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Choose activity</span>
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setSheetError("");
              }}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            >
              {activeRows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sno}. {r.name} ({r.done + r.today > 0 ? "has progress — archive" : "0% — delete"})
                </option>
              ))}
            </select>
          </label>

          {targetForDelete && targetForDelete.done + targetForDelete.today > 0 ? (
            <label className="block">
              <span className="mb-1.5 block text-[14px] font-bold text-ink">
                Reason to archive (required because progress is recorded) *
              </span>
              <input
                type="text"
                value={archiveReason}
                onChange={(e) => {
                  setArchiveReason(e.target.value);
                  setSheetError("");
                }}
                placeholder="e.g. Scope revised by variation order"
                className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
              />
            </label>
          ) : (
            <p className="rounded-2xl bg-st-critical/40 p-3 text-[13px] font-bold text-ink">
              This activity has no recorded progress and will be deleted from the sheet.
            </p>
          )}

          {sheetError && <p className="text-[14px] font-bold text-deep-2">{sheetError}</p>}
          <Button type="submit" variant="dark" className="w-full">
            {targetForDelete && targetForDelete.done + targetForDelete.today > 0
              ? "Archive activity"
              : "Delete activity"}
          </Button>
        </form>
      </BottomSheet>

      {/* Bottom sheet: Merge activities */}
      <BottomSheet open={sheet?.type === "merge"} title="Merge activities" onClose={() => setSheet(null)}>
        <form onSubmit={handleMergeActivities} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Keep activity</span>
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setSheetError("");
              }}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            >
              {activeRows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sno}. {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Merge into it</span>
            <select
              value={mergeTargetId}
              onChange={(e) => {
                setMergeTargetId(e.target.value);
                setSheetError("");
              }}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            >
              {activeRows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sno}. {r.name}
                </option>
              ))}
            </select>
          </label>
          {sheetError && <p className="text-[14px] font-bold text-deep-2">{sheetError}</p>}
          <Button type="submit" className="w-full">
            Merge activities
          </Button>
        </form>
      </BottomSheet>
    </>
  );
}

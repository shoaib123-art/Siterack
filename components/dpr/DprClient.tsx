"use client";

import {
  Camera,
  CheckCircle2,
  Copy,
  FileDown,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import CheckInBanner, { type CheckInPayload } from "@/components/dpr/CheckInBanner";
import SignaturePad from "@/components/dpr/SignaturePad";
import { useProject } from "@/components/providers/ProjectProvider";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import FilterChip from "@/components/ui/FilterChip";
import PageHeader from "@/components/ui/PageHeader";
import Tag from "@/components/ui/Tag";
import UndoToast from "@/components/ui/UndoToast";
import {
  activities as trackingActivities,
  initialDprActivities,
  initialDprIssues,
  initialDprNotices,
  initialDprPhotos,
  project,
  type DprActivityRow,
  type DprIssue,
  type DprNotice,
  type DprPhoto,
} from "@/data/mock";
import { percentDone } from "@/lib/status";
import { browserSyncStorage, queueOfflineChange } from "@/lib/offline/idb";
import { detectTextConflict, type TextConflict } from "@/lib/offline/sync-queue";

const WEATHER_OPTIONS = ["Sunny", "Cloudy", "Rain", "Fog", "Hot", "Cold"] as const;
const SITE_STATUS_OPTIONS = ["Working", "Partly working", "Stopped"] as const;
const ISSUE_TYPES: DprIssue["type"][] = [
  "Material",
  "Labour",
  "Weather",
  "Drawings",
  "Payment",
  "Access",
  "Other",
];

export default function DprClient() {
  const { user, activeProjectId } = useProject();
  const [dprId, setDprId] = useState<string | undefined>(undefined);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [siteGeo, setSiteGeo] = useState({ lat: 34.0151, lng: 71.9747, radiusM: 100 });
  const [checkInData, setCheckInData] = useState<CheckInPayload>({
    checkinTime: new Date().toISOString(),
    checkinLat: null,
    checkinLng: null,
    checkinOk: true,
    awayReason: "",
    locationFlag: null,
  });
  const [awayReason, setAwayReason] = useState("");
  const [headerInfo, setHeaderInfo] = useState({
    projectName: project.name,
    siteName: `${project.site} · ${project.district}`,
    scope: project.scope,
    reportNo: project.reportNo,
    reportDate: project.reportDate,
  });
  const [dbActivities, setDbActivities] = useState<
    { id: string; name: string; section: string; unit: string; boqQty: number; done: number }[]
  >(() =>
    trackingActivities.map((a) => ({
      id: a.id,
      name: a.name,
      section: a.section,
      unit: a.unit,
      boqQty: a.boqQty,
      done: a.done,
    })),
  );
  const [yesterdayRows, setYesterdayRows] = useState<DprActivityRow[]>(initialDprActivities);
  const [dprStatus, setDprStatus] = useState<"Draft" | "Submitted">("Draft");
  const [draftSavedLabel, setDraftSavedLabel] = useState("");
  const [weather, setWeather] = useState<(typeof WEATHER_OPTIONS)[number]>("Sunny");
  const [siteStatus, setSiteStatus] = useState<(typeof SITE_STATUS_OPTIONS)[number]>("Working");
  const [stoppedReason, setStoppedReason] = useState("");

  // Activities in progress (labour, material & equipment live ONLY here)
  const [rows, setRows] = useState<DprActivityRow[]>(initialDprActivities);
  // Today's measured quantities keyed by tracking sheet activityId
  const [todayQty, setTodayQty] = useState<Record<string, number>>({});

  // Photos, tomorrow's plan, issues, notices
  const [photos, setPhotos] = useState<DprPhoto[]>(initialDprPhotos);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [tomorrowNote, setTomorrowNote] = useState(
    "Continue east wall brick masonry and complete shuttering for Column C5.",
  );
  const serverBaseTomorrowRef = useRef("");
  const [tomorrowConflict, setTomorrowConflict] = useState<TextConflict | null>(null);
  const [issues, setIssues] = useState<DprIssue[]>(initialDprIssues);
  const [notices, setNotices] = useState<DprNotice[]>(initialDprNotices);
  const [hasSignature, setHasSignature] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [pdfSignedUrl, setPdfSignedUrl] = useState<string | null>(null);
  const [hasServerPdf, setHasServerPdf] = useState(false);
  const [toast, setToast] = useState("");
  const [photoToDelete, setPhotoToDelete] = useState<DprPhoto | null>(null);
  const [undoPhotos, setUndoPhotos] = useState<DprPhoto[] | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Load real Today's DPR data from Supabase when signed in
  useEffect(() => {
    if (!user || !activeProjectId) return;
    let cancelled = false;
    fetch(`/api/dprs/today?projectId=${encodeURIComponent(activeProjectId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        setHeaderInfo({
          projectName: data.project?.name ?? project.name,
          siteName: data.site
            ? `${data.site.name}${data.site.district ? ` · ${data.site.district}` : ""}`
            : "Main Site",
          scope: data.project?.scope ?? "",
          reportNo: data.reportNo ?? "DPR-001",
          reportDate: data.todayIso ?? project.reportDate,
        });
        setSiteId(data.site?.id ?? null);
        if (data.site?.lat && data.site?.lng) {
          setSiteGeo({
            lat: Number(data.site.lat),
            lng: Number(data.site.lng),
            radiusM: Number(data.site.geofence_radius_m ?? 100),
          });
        }

        const acts = (data.activities ?? []).map(
          (a: { id: string; name: string; section: string; unit: string; boq_qty: number; done: number }) => ({
            id: a.id,
            name: a.name,
            section: a.section,
            unit: a.unit,
            boqQty: Number(a.boq_qty || 0),
            done: Number(a.done || 0),
          }),
        );
        setDbActivities(acts);

        const mapRows = (
          rawRows: {
            id: string;
            activity_id: string;
            skilled: number;
            unskilled: number;
            materials_json?: { name: string; status: "available" | "low" }[];
            equipment_json?: { name: string; status: "working" | "breakdown" }[];
          }[],
        ): DprActivityRow[] =>
          rawRows.map((r) => ({
            id: r.id,
            activityId: r.activity_id,
            name: acts.find((a: { id: string; name: string }) => a.id === r.activity_id)?.name ?? "Activity",
            skilled: Number(r.skilled || 0),
            unskilled: Number(r.unskilled || 0),
            materials: Array.isArray(r.materials_json) ? r.materials_json : [],
            equipment: Array.isArray(r.equipment_json) ? r.equipment_json : [],
          }));

        if (Array.isArray(data.yesterdayRows) && data.yesterdayRows.length > 0) {
          setYesterdayRows(mapRows(data.yesterdayRows));
        }

        if (data.dpr) {
          setDprId(data.dpr.id);
          setDprStatus(data.dpr.status === "submitted" ? "Submitted" : "Draft");
          setHasServerPdf(Boolean(data.dpr.pdf_url));
          if (data.dpr.weather) setWeather(data.dpr.weather);
          if (data.dpr.site_status) setSiteStatus(data.dpr.site_status);
          setStoppedReason(data.dpr.stopped_reason ?? "");
          const serverTomorrow = String(data.dpr.tomorrow_plan ?? "");
          const prevBase = serverBaseTomorrowRef.current;
          serverBaseTomorrowRef.current = serverTomorrow;
          // Check if an offline queued edit conflicts with the server version (SPEC S7)
          void browserSyncStorage.getAll().then((queued) => {
            const match = queued.find(
              (q) => q.type === "dpr_save" && q.dedupeKey === `dpr:${activeProjectId}:${data.todayIso}`,
            );
            const localTomorrow = String(
              (match?.payload as { tomorrowPlan?: string } | undefined)?.tomorrowPlan ?? "",
            );
            if (match && localTomorrow) {
              const conflict = detectTextConflict({
                baseText: prevBase,
                localText: localTomorrow,
                serverText: serverTomorrow,
              });
              if (conflict.hasConflict) {
                setTomorrowConflict(conflict);
                setTomorrowNote(localTomorrow);
                return;
              }
            }
            setTomorrowNote(serverTomorrow);
          });
          setRows(mapRows(data.activityRows ?? []));
          setPhotos(
            (data.photos ?? []).map(
              (p: { id: string; caption?: string; lat?: number; lng?: number; taken_at?: string }) => ({
                id: p.id,
                caption: p.caption ?? "Site photo",
                gps: p.lat && p.lng ? `${p.lat.toFixed(4)}° N, ${p.lng.toFixed(4)}° E` : "GPS recorded",
                takenAt: p.taken_at ? new Date(p.taken_at).toLocaleString() : "Today",
              }),
            ),
          );
          setIssues(
            (data.issues ?? []).map(
              (i: { id: string; type: DprIssue["type"]; description: string; owner: string }) => ({
                id: i.id,
                type: i.type,
                description: i.description,
                owner: i.owner,
              }),
            ),
          );
        } else {
          setDprId(undefined);
          setDprStatus("Draft");
          setRows(
            Array.isArray(data.yesterdayRows) && data.yesterdayRows.length > 0
              ? mapRows(data.yesterdayRows)
              : acts.slice(0, 3).map((a: { id: string; name: string }, i: number) => ({
                  id: `init-${i}`,
                  activityId: a.id,
                  name: a.name,
                  skilled: 0,
                  unskilled: 0,
                  materials: [],
                  equipment: [],
                })),
          );
          setPhotos([]);
          setIssues([]);
        }

        if (Array.isArray(data.notices)) {
          setNotices(
            data.notices.map(
              (n: { id: string; text: string; reference?: string; deadline?: string; status: DprNotice["status"] }) => ({
                id: n.id,
                text: n.text,
                reference: n.reference ?? "NTC",
                deadline: n.deadline ?? "TBD",
                status: n.status,
              }),
            ),
          );
        }
      })
      .catch(() => {
        // Offline fallback keeps current draft
      });
    return () => {
      cancelled = true;
    };
  }, [user, activeProjectId]);

  // Bottom sheets
  const [sheet, setSheet] = useState<
    | null
    | { type: "addActivity" }
    | { type: "addPhoto" }
    | { type: "addIssue" }
    | { type: "addNotice" }
    | { type: "addResource"; rowId: string; kind: "material" | "equipment" }
  >(null);

  // Sheet form fields
  const [resourceName, setResourceName] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoActivity, setPhotoActivity] = useState("");
  const [issueType, setIssueType] = useState<DprIssue["type"]>("Material");
  const [issueDesc, setIssueDesc] = useState("");
  const [issueOwner, setIssueOwner] = useState("Contractor");
  const [noticeText, setNoticeText] = useState("");
  const [noticeRef, setNoticeRef] = useState("NTC-012");
  const [noticeDeadline, setNoticeDeadline] = useState("22 Dec 2026");

  const locked = dprStatus === "Submitted";

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  // Calculated live from the Activities in progress table
  const totals = useMemo(() => {
    const skilled = rows.reduce((s, r) => s + r.skilled, 0);
    const unskilled = rows.reduce((s, r) => s + r.unskilled, 0);

    // Aggregate materials: if any row marks a material "low", show as low
    const matMap = new Map<string, "available" | "low">();
    for (const r of rows) {
      for (const m of r.materials) {
        const cur = matMap.get(m.name);
        matMap.set(m.name, cur === "low" || m.status === "low" ? "low" : "available");
      }
    }

    // Aggregate equipment: if any row marks "breakdown", show breakdown
    const eqMap = new Map<string, "working" | "breakdown">();
    for (const r of rows) {
      for (const eq of r.equipment) {
        const cur = eqMap.get(eq.name);
        eqMap.set(eq.name, cur === "breakdown" || eq.status === "breakdown" ? "breakdown" : "working");
      }
    }

    return {
      skilled,
      unskilled,
      materials: [...matMap.entries()].map(([name, status]) => ({ name, status })),
      equipment: [...eqMap.entries()].map(([name, status]) => ({ name, status })),
    };
  }, [rows]);

  // Quantities rows matched directly to tracking sheet activities
  const quantityRows = useMemo(() => {
    return rows
      .map((r) => {
        const match = dbActivities.find((a) => a.id === r.activityId);
        if (!match) return null;
        const today = todayQty[match.id] ?? 0;
        return {
          ...match,
          today,
          pct: percentDone(match.done, today, match.boqQty),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [rows, todayQty, dbActivities]);

  const availableToAdd = useMemo(() => {
    const usedIds = new Set(rows.map((r) => r.activityId));
    return dbActivities.filter((a) => !usedIds.has(a.id));
  }, [rows, dbActivities]);

  function updateLabour(id: string, field: "skilled" | "unskilled", raw: string) {
    if (locked) return;
    const val = raw === "" ? 0 : Math.max(0, Math.floor(Number(raw)));
    if (Number.isNaN(val)) return;
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
  }

  function toggleMaterialStatus(rowId: string, name: string) {
    if (locked) return;
    setRows((prev) =>
      prev.map((r) =>
        r.id !== rowId
          ? r
          : {
              ...r,
              materials: r.materials.map((m) =>
                m.name === name ? { ...m, status: m.status === "available" ? "low" : "available" } : m,
              ),
            },
      ),
    );
  }

  function toggleEquipmentStatus(rowId: string, name: string) {
    if (locked) return;
    setRows((prev) =>
      prev.map((r) =>
        r.id !== rowId
          ? r
          : {
              ...r,
              equipment: r.equipment.map((eq) =>
                eq.name === name
                  ? { ...eq, status: eq.status === "working" ? "breakdown" : "working" }
                  : eq,
              ),
            },
      ),
    );
  }

  function addActivityFromSheet(activityId: string) {
    const found = dbActivities.find((a) => a.id === activityId);
    if (!found) return;
    setRows((prev) => [
      ...prev,
      {
        id: `dpr-${Date.now()}`,
        activityId: found.id,
        name: found.name,
        skilled: 2,
        unskilled: 4,
        materials: [],
        equipment: [],
      },
    ]);
    setSheet(null);
    showToast(`Added "${found.name}" to Today’s DPR.`);
  }

  function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    if (sheet?.type !== "addResource" || !resourceName.trim()) return;
    const name = resourceName.trim();
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== sheet.rowId) return r;
        if (sheet.kind === "material") {
          return { ...r, materials: [...r.materials, { name, status: "available" }] };
        }
        return { ...r, equipment: [...r.equipment, { name, status: "working" }] };
      }),
    );
    setResourceName("");
    setSheet(null);
  }

  function handleCopyYesterday() {
    if (locked) return;
    setRows(yesterdayRows);
    showToast("Copied yesterday’s activities, labour, material, and equipment.");
  }

  async function saveDprToServer(targetStatus: "draft" | "submitted"): Promise<string | null> {
    if (!user || !activeProjectId) return null;
    const stableId = dprId ?? crypto.randomUUID();
    if (!dprId) setDprId(stableId);

    const payload = {
      id: stableId,
      projectId: activeProjectId,
      siteId,
      date: headerInfo.reportDate.match(/^\d{4}-\d{2}-\d{2}$/)
        ? headerInfo.reportDate
        : new Date().toISOString().slice(0, 10),
      reportNo: headerInfo.reportNo,
      weather,
      siteStatus,
      stoppedReason,
      tomorrowPlan: tomorrowNote,
      status: targetStatus,
      checkinTime: checkInData.checkinTime,
      checkinLat: checkInData.checkinLat,
      checkinLng: checkInData.checkinLng,
      checkinOk: checkInData.checkinOk,
      awayReason: awayReason.trim() || null,
      locationFlag: checkInData.locationFlag,
      signatureDataUrl: targetStatus === "submitted" ? signatureDataUrl : null,
      inspectorName: user?.email ?? project.user.name,
      rows: rows.map((r) => ({
        activityId: r.activityId,
        skilled: r.skilled,
        unskilled: r.unskilled,
        materials: r.materials,
        equipment: r.equipment,
      })),
      quantities: Object.entries(todayQty)
        .filter(([, q]) => q > 0)
        .map(([activityId, qty]) => ({ activityId, qty })),
      issues,
      notices,
    };

    const queueOffline = async () => {
      await queueOfflineChange({
        clientId: stableId,
        dedupeKey: `dpr:${activeProjectId}:${payload.date}`,
        type: "dpr_save",
        endpoint: "/api/dprs/today",
        payload,
      });
      setDraftSavedLabel(
        targetStatus === "submitted" ? "Queued offline · will submit when online" : "Draft · saved offline",
      );
      if (targetStatus === "submitted") {
        showToast(`${headerInfo.reportNo} saved offline. It will sync once automatically when internet returns.`);
      }
      return stableId;
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return queueOffline();
    }

    try {
      const res = await fetch("/api/dprs/today", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Could not save DPR.");
        return null;
      }
      const json = await res.json();
      const savedId = json.dpr?.id as string | undefined;
      if (savedId) setDprId(savedId);
      if (json.pdfSignedUrl) {
        setPdfSignedUrl(json.pdfSignedUrl as string);
        setHasServerPdf(true);
      }
      if (targetStatus === "draft") {
        setDraftSavedLabel("Draft · saved");
      }
      return savedId ?? stableId;
    } catch {
      return queueOffline();
    }
  }

  // Auto-save draft when signed in and editing
  useEffect(() => {
    if (!user || !activeProjectId || locked) return;
    const t = setTimeout(() => {
      void saveDprToServer("draft");
    }, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weather, siteStatus, stoppedReason, rows, tomorrowNote, issues, notices]);

  async function handleAddPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!photoCaption.trim()) return;

    if (user && activeProjectId && photoFile) {
      const ensuredDprId = dprId ?? (await saveDprToServer("draft"));
      if (ensuredDprId) {
        const matchedAct = rows.find((r) => r.name === photoActivity);
        const queuePhotoOffline = async () => {
          const photoClientId = crypto.randomUUID();
          await queueOfflineChange({
            clientId: photoClientId,
            dedupeKey: `photo:${photoClientId}`,
            type: "dpr_photo",
            endpoint: "/api/dprs/photos",
            payload: {
              projectId: activeProjectId,
              dprId: ensuredDprId,
              caption: photoCaption.trim(),
              activityId: matchedAct?.activityId,
              lat: String(checkInData.checkinLat ?? siteGeo.lat),
              lng: String(checkInData.checkinLng ?? siteGeo.lng),
              file: photoFile,
              fileName: photoFile.name,
            },
          });
          showToast("Photo saved offline on this device · will upload when online.");
        };

        if (typeof navigator !== "undefined" && !navigator.onLine) {
          await queuePhotoOffline();
        } else {
          const fd = new FormData();
          fd.append("projectId", activeProjectId);
          fd.append("dprId", ensuredDprId);
          fd.append("caption", photoCaption.trim());
          if (matchedAct) fd.append("activityId", matchedAct.activityId);
          fd.append("lat", String(checkInData.checkinLat ?? siteGeo.lat));
          fd.append("lng", String(checkInData.checkinLng ?? siteGeo.lng));
          fd.append("file", photoFile);

          try {
            const res = await fetch("/api/dprs/photos", { method: "POST", body: fd });
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              showToast(err.error ?? "Could not upload photo.");
              return;
            }
          } catch {
            await queuePhotoOffline();
          }
        }
      }
    }

    setPhotos((prev) => [
      ...prev,
      {
        id: `ph-${Date.now()}`,
        caption: photoCaption.trim(),
        activityName: photoActivity || undefined,
        gps: "34.0151° N, 71.9747° E",
        takenAt: new Date().toLocaleString(),
      },
    ]);
    setPhotoCaption("");
    setPhotoActivity("");
    setPhotoFile(null);
    setSheet(null);
    showToast("Photo stamped with GPS and date/time.");
  }

  function handleAddIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!issueDesc.trim()) return;
    setIssues((prev) => [
      ...prev,
      {
        id: `iss-${Date.now()}`,
        type: issueType,
        description: issueDesc.trim(),
        owner: issueOwner.trim() || "Contractor",
      },
    ]);
    setIssueDesc("");
    setSheet(null);
  }

  function handleAddNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!noticeText.trim()) return;
    setNotices((prev) => [
      ...prev,
      {
        id: `not-${Date.now()}`,
        text: noticeText.trim(),
        reference: noticeRef.trim() || "NTC-NEW",
        deadline: noticeDeadline.trim() || "TBD",
        status: "New",
      },
    ]);
    setNoticeText("");
    setSheet(null);
  }

  function cycleNoticeStatus(id: string) {
    if (locked) return;
    const order: DprNotice["status"][] = ["New", "Repeated", "Closed"];
    setNotices((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const next = order[(order.indexOf(n.status) + 1) % order.length];
        return { ...n, status: next };
      }),
    );
  }

  async function handleSubmitDpr() {
    if (siteStatus === "Stopped" && !stoppedReason.trim()) {
      showToast("Please enter a reason why site work is stopped.");
      return;
    }
    if (!checkInData.checkinOk && !awayReason.trim()) {
      showToast("You are outside the site geofence — please enter a reason before submitting.");
      return;
    }
    if (user && activeProjectId) {
      setSubmitting(true);
      try {
        const savedId = await saveDprToServer("submitted");
        if (!savedId) return;
      } finally {
        setSubmitting(false);
      }
    }
    setDprStatus("Submitted");
    showToast(`${headerInfo.reportNo} signed, PDF generated & filed in Progress Reports.`);
  }

  async function handleOpenPdf() {
    if (pdfSignedUrl) {
      window.open(pdfSignedUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (!dprId) return;
    const res = await fetch(`/api/dprs/${encodeURIComponent(dprId)}/pdf`, { cache: "no-store" });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error ?? "Could not open DPR PDF.");
      return;
    }
    const json = (await res.json()) as { signedUrl?: string };
    if (json.signedUrl) {
      setPdfSignedUrl(json.signedUrl);
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function handleReopenDpr(e: React.FormEvent) {
    e.preventDefault();
    if (!reopenReason.trim()) return;
    if (user && dprId) {
      const res = await fetch(`/api/dprs/${encodeURIComponent(dprId)}/reopen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reopenReason.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Only Admins can reopen a submitted DPR.");
        return;
      }
    }
    setDprStatus("Draft");
    setReopenReason("");
    setReopenOpen(false);
    showToast("DPR reopened by Admin (reason logged).");
  }

  return (
    <>
      <PageHeader
        title="Today’s DPR"
        action={
          <span
            className={`whitespace-nowrap text-[13px] font-bold ${
              dprStatus === "Submitted" ? "text-amber-dark" : "text-muted"
            }`}
          >
            {dprStatus === "Submitted" ? "Submitted" : draftSavedLabel || "Draft"}
          </span>
        }
      />

      {/* Step 0 – Live Geofenced Check-in Banner (SPEC S5.4 Step 0 & B8) */}
      <CheckInBanner
        siteLat={siteGeo.lat}
        siteLng={siteGeo.lng}
        radiusM={siteGeo.radiusM}
        locked={locked}
        awayReason={awayReason}
        onAwayReasonChange={setAwayReason}
        onCheckInResult={setCheckInData}
      />

      <UndoToast
        message={toast}
        onUndo={
          undoPhotos
            ? () => {
                setPhotos(undoPhotos);
                setToast("");
                setUndoPhotos(null);
              }
            : undefined
        }
      />

      {/* 1. Auto-filled header */}
      <Card className="mb-5 p-4">
        <dl className="divide-y divide-grey-soft text-[14px]">
          <div className="flex justify-between gap-3 py-2 first:pt-0">
            <dt className="text-muted">Project</dt>
            <dd className="text-right font-bold text-ink">{headerInfo.projectName}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2">
            <dt className="text-muted">Site</dt>
            <dd className="text-right font-bold text-ink">{headerInfo.siteName}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2">
            <dt className="text-muted">Scope</dt>
            <dd className="text-right font-bold text-ink">{headerInfo.scope}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2 last:pb-0">
            <dt className="text-muted">Report no. / Date</dt>
            <dd className="text-right font-bold text-ink">
              {headerInfo.reportNo} · {headerInfo.reportDate}
            </dd>
          </div>
        </dl>
        {!locked && (
          <button
            type="button"
            onClick={handleCopyYesterday}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-grey-soft text-[13px] font-bold text-ink"
          >
            <Copy size={15} aria-hidden="true" />
            Copy yesterday’s report
          </button>
        )}
      </Card>

      {/* 2. Weather and site status */}
      <section aria-labelledby="weather-heading" className="mb-6">
        <h2 id="weather-heading" className="mb-2.5 text-[18px] font-bold">
          Weather and site status
        </h2>
        <div className="no-scrollbar -mx-5 mb-2.5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Weather">
          {WEATHER_OPTIONS.map((w) => (
            <FilterChip
              key={w}
              label={w}
              selected={weather === w}
              onClick={() => !locked && setWeather(w)}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Site status">
          {SITE_STATUS_OPTIONS.map((s) => (
            <FilterChip
              key={s}
              label={s}
              selected={siteStatus === s}
              onClick={() => !locked && setSiteStatus(s)}
            />
          ))}
        </div>
        {siteStatus === "Stopped" && (
          <label className="mt-3 block">
            <span className="mb-1 block text-[13px] font-bold text-ink">Reason site stopped *</span>
            <input
              type="text"
              disabled={locked}
              value={stoppedReason}
              onChange={(e) => setStoppedReason(e.target.value)}
              placeholder="e.g. Heavy rain prevented concreting"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[14px] text-ink shadow-[0_6px_16px_rgba(214,128,60,0.12)]"
            />
          </label>
        )}
      </section>

      {/* 3. Activities in progress (table — labour, material & equipment entered ONLY here) */}
      <section aria-labelledby="activities-heading" className="mb-6">
        <h2 id="activities-heading" className="text-[18px] font-bold">
          Activities in progress
        </h2>
        <p className="mb-3 mt-0.5 text-[13px] text-muted">
          Labour, material and equipment are entered per activity. Swipe the table sideways.
        </p>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Activities in progress table">
            <table className="w-full border-collapse text-[14px]">
              <caption className="sr-only">Activities in progress with manpower, material and equipment</caption>
              <thead>
                <tr className="border-b-2 border-grey-soft text-left text-[13px] font-bold text-muted">
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">S.No</th>
                  <th scope="col" className="sticky-col min-w-[162px] px-3 py-3 shadow-[2px_0_6px_rgba(43,36,32,0.05)]">
                    Activity in progress
                  </th>
                  <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">Skilled</th>
                  <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">Unskilled</th>
                  <th scope="col" className="min-w-[170px] px-3 py-3 whitespace-nowrap">Material available</th>
                  <th scope="col" className="min-w-[160px] px-3 py-3 whitespace-nowrap">Equipment</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={row.id} className="border-b border-grey-soft align-top last:border-0">
                    <td className="px-3 py-3.5 font-bold text-ink">{idx + 1}</td>
                    <td className="sticky-col min-w-[162px] px-3 py-3.5 font-bold leading-snug text-ink shadow-[2px_0_6px_rgba(43,36,32,0.05)]">
                      {row.name}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        disabled={locked}
                        aria-label={`Skilled labour for ${row.name}`}
                        value={row.skilled}
                        onChange={(e) => updateLabour(row.id, "skilled", e.target.value)}
                        className="h-11 w-[62px] rounded-xl bg-grey-soft px-2 text-center text-[15px] font-extrabold text-ink"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        disabled={locked}
                        aria-label={`Unskilled labour for ${row.name}`}
                        value={row.unskilled}
                        onChange={(e) => updateLabour(row.id, "unskilled", e.target.value)}
                        className="h-11 w-[62px] rounded-xl bg-grey-soft px-2 text-center text-[15px] font-extrabold text-ink"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {row.materials.map((m) => (
                          <button
                            key={m.name}
                            type="button"
                            disabled={locked}
                            onClick={() => toggleMaterialStatus(row.id, m.name)}
                            title="Tap to toggle available / low"
                            className={`rounded-full px-2.5 py-1 text-[12px] font-bold text-ink ${
                              m.status === "low" ? "bg-st-delayed" : "bg-st-completed"
                            }`}
                          >
                            {m.status === "low" ? `${m.name} – low` : m.name}
                          </button>
                        ))}
                        {!locked && (
                          <button
                            type="button"
                            aria-label={`Add material for ${row.name}`}
                            onClick={() => {
                              setResourceName("");
                              setSheet({ type: "addResource", rowId: row.id, kind: "material" });
                            }}
                            className="rounded-full bg-grey-soft px-2.5 py-1 text-[12px] font-bold text-muted"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {row.equipment.map((eq) => (
                          <button
                            key={eq.name}
                            type="button"
                            disabled={locked}
                            onClick={() => toggleEquipmentStatus(row.id, eq.name)}
                            title="Tap to toggle working / breakdown"
                            className={`rounded-full px-2.5 py-1 text-[12px] font-bold text-ink ${
                              eq.status === "breakdown" ? "bg-st-critical" : "bg-st-completed"
                            }`}
                          >
                            {eq.name} – {eq.status}
                          </button>
                        ))}
                        {!locked && (
                          <button
                            type="button"
                            aria-label={`Add equipment for ${row.name}`}
                            onClick={() => {
                              setResourceName("");
                              setSheet({ type: "addResource", rowId: row.id, kind: "equipment" });
                            }}
                            className="rounded-full bg-grey-soft px-2.5 py-1 text-[12px] font-bold text-muted"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!locked && (
            <div className="p-3 pt-2">
              <Button
                variant="soft"
                onClick={() => setSheet({ type: "addActivity" })}
                className="w-full text-[15px]"
              >
                + Add activity from tracking sheet
              </Button>
            </div>
          )}
        </Card>
      </section>

      {/* 4. Today's totals (calculated from the table above) */}
      <section aria-labelledby="totals-heading" className="mb-6">
        <h2 id="totals-heading" className="mb-3 text-[18px] font-bold leading-snug">
          Today’s totals Manpower, Material &amp; Equipments
        </h2>
        <Card className="p-4">
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-sand/70 p-4">
              <p className="text-[30px] font-extrabold leading-none text-ink" data-testid="total-skilled">
                {totals.skilled}
              </p>
              <p className="mt-1.5 text-[14px] font-bold text-ink">Skilled labour</p>
            </div>
            <div className="rounded-2xl bg-sand/70 p-4">
              <p className="text-[30px] font-extrabold leading-none text-ink" data-testid="total-unskilled">
                {totals.unskilled}
              </p>
              <p className="mt-1.5 text-[14px] font-bold text-ink">Unskilled labour</p>
            </div>
          </div>

          <div className="mb-3">
            <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted">
              Material available
            </p>
            <div className="flex flex-wrap gap-1.5">
              {totals.materials.length === 0 ? (
                <span className="text-[13px] text-muted">None entered</span>
              ) : (
                totals.materials.map((m) => (
                  <Tag key={m.name} tone={m.status === "low" ? "amber" : "green"}>
                    {m.status === "low" ? `${m.name} – low` : m.name}
                  </Tag>
                ))
              )}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted">
              Equipment
            </p>
            <div className="flex flex-wrap gap-1.5">
              {totals.equipment.length === 0 ? (
                <span className="text-[13px] text-muted">None entered</span>
              ) : (
                totals.equipment.map((eq) => (
                  <Tag key={eq.name} tone={eq.status === "breakdown" ? "red" : "green"}>
                    {eq.name} – {eq.status}
                  </Tag>
                ))
              )}
            </div>
          </div>
        </Card>
      </section>

      {/* 5. Quantities done today (linked to tracking sheet rows) */}
      <section aria-labelledby="quantities-heading" className="mb-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="quantities-heading" className="text-[18px] font-bold">
            Quantities done today
          </h2>
          <Link
            href="/progress"
            className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-ink px-4 text-[13px] font-bold text-white"
          >
            Open tracking sheet
          </Link>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Quantities done today table">
            <table className="w-full border-collapse text-[14px]">
              <caption className="sr-only">Quantities executed today</caption>
              <thead>
                <tr className="border-b-2 border-grey-soft text-left text-[13px] font-bold text-muted">
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">S.No</th>
                  <th scope="col" className="sticky-col min-w-[152px] px-3 py-3 shadow-[2px_0_6px_rgba(43,36,32,0.05)]">
                    Activity
                  </th>
                  <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">Unit</th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">BOQ qty</th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">Done to date</th>
                  <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">Today measured</th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">%</th>
                </tr>
              </thead>
              <tbody>
                {quantityRows.map((row, idx) => (
                  <tr key={row.id} className="border-b border-grey-soft last:border-0">
                    <td className="px-3 py-3.5 font-bold text-ink">{idx + 1}</td>
                    <td className="sticky-col min-w-[152px] px-3 py-3.5 font-bold leading-snug text-ink shadow-[2px_0_6px_rgba(43,36,32,0.05)]">
                      {row.name}
                    </td>
                    <td className="px-3 py-3.5 text-center text-muted">{row.unit}</td>
                    <td className="px-3 py-3.5 text-right font-bold text-ink">{row.boqQty}</td>
                    <td className="px-3 py-3.5 text-right text-ink">{row.done}</td>
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        disabled={locked}
                        aria-label={`Today measured for ${row.name}`}
                        value={row.today === 0 ? "" : row.today}
                        placeholder="0"
                        onChange={(e) => {
                          const v = e.target.value === "" ? 0 : Number(e.target.value);
                          if (!Number.isNaN(v) && v >= 0) {
                            setTodayQty((prev) => ({ ...prev, [row.id]: v }));
                          }
                        }}
                        className="h-11 w-[78px] rounded-xl border-2 border-orange-2 bg-sand/70 px-2 text-center text-[15px] font-extrabold text-ink placeholder:text-muted/70"
                      />
                    </td>
                    <td className="px-3 py-3.5 text-right font-extrabold text-ink whitespace-nowrap">
                      {row.pct.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-grey-soft px-4 py-3 text-[12px] leading-snug text-muted">
            Enter measured quantities in the orange boxes. The tracking sheet and progress update automatically.
          </p>
        </Card>
      </section>

      {/* Quick pill bar matching bottom of design/dpr.png */}
      <div className="mb-6 grid grid-cols-2 gap-3">
        <a
          href="#dpr-photos"
          className="flex min-h-12 items-center justify-center rounded-full bg-white px-4 text-[16px] font-bold text-ink shadow-[0_8px_22px_rgba(214,128,60,0.13)]"
        >
          Photos ({photos.length})
        </a>
        <a
          href="#dpr-tomorrow"
          className="flex min-h-12 items-center justify-center rounded-full bg-white px-4 text-[16px] font-bold text-ink shadow-[0_8px_22px_rgba(214,128,60,0.13)]"
        >
          Tomorrow’s plan
        </a>
      </div>

      {/* 6. Photos */}
      <section id="dpr-photos" aria-labelledby="photos-heading" className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="photos-heading" className="text-[18px] font-bold">
            Photos ({photos.length})
          </h2>
          {!locked && (
            <button
              type="button"
              onClick={() => setSheet({ type: "addPhoto" })}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
            >
              <Camera size={16} aria-hidden="true" />
              Take photo
            </button>
          )}
        </div>
        {photos.length === 0 ? (
          <EmptyState
            icon={Camera}
            title="No site photos yet"
            description="Take a geotagged photo to stamp GPS, date, and time into today’s DPR."
            actionLabel={locked ? undefined : "Take photo"}
            onAction={locked ? undefined : () => setSheet({ type: "addPhoto" })}
          />
        ) : (
        <div className="space-y-2.5">
          {photos.map((ph) => (
            <Card key={ph.id} className="flex items-start gap-3 p-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sand text-ink">
                <Camera size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold leading-snug text-ink">{ph.caption}</p>
                {ph.activityName && (
                  <p className="mt-0.5 text-[12px] font-bold text-amber-dark">{ph.activityName}</p>
                )}
                <p className="mt-0.5 text-[12px] text-muted">
                  {ph.takenAt} · {ph.gps}
                </p>
              </div>
              {!locked && (
                <button
                  type="button"
                  aria-label={`Remove photo ${ph.caption}`}
                  onClick={() => setPhotoToDelete(ph)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </Card>
          ))}
        </div>
        )}
      </section>

      {/* 7. Tomorrow's plan */}
      <section id="dpr-tomorrow" aria-labelledby="tomorrow-heading" className="mb-6">
        <h2 id="tomorrow-heading" className="mb-2.5 text-[18px] font-bold">
          Tomorrow’s plan
        </h2>
        <Card className="p-4">
          <label className="block">
            <span className="sr-only">Planned activities and note for tomorrow</span>
            <textarea
              rows={3}
              disabled={locked}
              value={tomorrowNote}
              onChange={(e) => setTomorrowNote(e.target.value)}
              placeholder="Activities planned and short note for tomorrow…"
              className="w-full resize-none rounded-2xl bg-grey-soft/70 p-3 text-[14px] text-ink placeholder:text-muted"
            />
          </label>
          {tomorrowConflict?.hasConflict && (
            <div className="mt-3 rounded-2xl bg-st-delayed/60 p-3 text-[13px] text-ink">
              <p className="font-bold">Two versions of Tomorrow’s plan exist (offline vs server):</p>
              <p className="mt-1 text-[12px]">
                <strong>Yours (offline):</strong> {tomorrowConflict.localText}
              </p>
              <p className="mt-1 text-[12px]">
                <strong>Server:</strong> {tomorrowConflict.serverText}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTomorrowNote(tomorrowConflict.localText);
                    setTomorrowConflict(null);
                  }}
                  className="rounded-full bg-white px-3 py-1 text-[12px] font-bold text-ink"
                >
                  Keep mine
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTomorrowNote(tomorrowConflict.serverText);
                    setTomorrowConflict(null);
                  }}
                  className="rounded-full bg-white px-3 py-1 text-[12px] font-bold text-ink"
                >
                  Use server
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTomorrowNote(`${tomorrowConflict.localText}\n${tomorrowConflict.serverText}`);
                    setTomorrowConflict(null);
                  }}
                  className="rounded-full bg-ink px-3 py-1 text-[12px] font-bold text-white"
                >
                  Keep both
                </button>
              </div>
            </div>
          )}
        </Card>
      </section>

      {/* 8. Issues and hindrances */}
      <section aria-labelledby="issues-heading" className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="issues-heading" className="text-[18px] font-bold">
            Issues and hindrances
          </h2>
          {!locked && (
            <button
              type="button"
              onClick={() => setSheet({ type: "addIssue" })}
              className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
            >
              <Plus size={15} aria-hidden="true" />
              Add issue
            </button>
          )}
        </div>
        <div className="space-y-2.5">
          {issues.map((iss) => (
            <Card key={iss.id} className="p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <Tag tone="amber">{iss.type}</Tag>
                <span className="text-[12px] font-bold text-muted">Action: {iss.owner}</span>
              </div>
              <p className="text-[14px] font-medium leading-snug text-ink">{iss.description}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 9. Notices to contractor */}
      <section aria-labelledby="notices-heading" className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="notices-heading" className="text-[18px] font-bold">
            Notices to contractor
          </h2>
          {!locked && (
            <button
              type="button"
              onClick={() => setSheet({ type: "addNotice" })}
              className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
            >
              <Plus size={15} aria-hidden="true" />
              Add notice
            </button>
          )}
        </div>
        <div className="space-y-2.5">
          {notices.map((n) => (
            <Card key={n.id} className="p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-extrabold text-muted">
                  {n.reference} · Due {n.deadline}
                </span>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => cycleNoticeStatus(n.id)}
                  className={`rounded-full px-3 py-1 text-[12px] font-bold text-ink ${
                    n.status === "Closed"
                      ? "bg-st-completed"
                      : n.status === "Repeated"
                        ? "bg-st-critical"
                        : "bg-st-delayed"
                  }`}
                >
                  {n.status}
                </button>
              </div>
              <p className="text-[14px] font-medium leading-snug text-ink">{n.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 10. Sign-off */}
      <section aria-labelledby="signoff-heading" className="mb-4">
        <h2 id="signoff-heading" className="mb-2.5 text-[18px] font-bold">
          Sign-off
        </h2>
        <Card className="space-y-4 p-4">
          <div className="flex items-center justify-between text-[14px]">
            <span className="text-muted">Inspector</span>
            <span className="font-bold text-ink">{project.user.name}</span>
          </div>

          <SignaturePad
            disabled={locked}
            onSignedChange={(signed, dataUrl) => {
              setHasSignature(signed);
              setSignatureDataUrl(dataUrl ?? null);
            }}
          />

          {locked ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-2xl bg-st-completed p-3 text-[14px] font-bold text-ink">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>Submitted &amp; locked (PDF filed in Progress Reports)</span>
              </div>
              {(pdfSignedUrl || hasServerPdf) && (
                <Button
                  variant="soft"
                  onClick={handleOpenPdf}
                  className="w-full text-[15px]"
                >
                  <FileDown size={16} aria-hidden="true" />
                  Open DPR PDF
                </Button>
              )}
              <Button
                variant="soft"
                onClick={() => setReopenOpen(true)}
                className="w-full text-[15px]"
              >
                <Lock size={16} aria-hidden="true" />
                Reopen DPR (Admin)
              </Button>
            </div>
          ) : (
            <Button onClick={handleSubmitDpr} disabled={submitting} className="min-h-[56px] w-full text-[18px]">
              {submitting ? "Submitting DPR…" : `Sign and submit DPR${hasSignature ? " ✓" : ""}`}
            </Button>
          )}
        </Card>
      </section>

      {/* Bottom sheets */}
      <BottomSheet
        open={sheet?.type === "addActivity"}
        title="Add activity from tracking sheet"
        onClose={() => setSheet(null)}
      >
        {availableToAdd.length === 0 ? (
          <p className="text-[14px] text-muted">All tracking sheet activities are already in today’s DPR.</p>
        ) : (
          <ul className="space-y-2">
            {availableToAdd.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => addActivityFromSheet(a.id)}
                  className="flex min-h-[56px] w-full items-center justify-between rounded-2xl bg-white px-4 py-3 text-left shadow-[0_4px_12px_rgba(214,128,60,0.1)]"
                >
                  <div>
                    <p className="font-bold text-ink">{a.name}</p>
                    <p className="text-[12px] text-muted">
                      {a.section} · BOQ {a.boqQty} {a.unit}
                    </p>
                  </div>
                  <span className="rounded-full bg-sand px-3 py-1 text-[12px] font-bold text-ink">Add</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </BottomSheet>

      <BottomSheet
        open={sheet?.type === "addResource"}
        title={sheet?.type === "addResource" && sheet.kind === "equipment" ? "Add equipment" : "Add material"}
        onClose={() => setSheet(null)}
      >
        <form onSubmit={handleAddResource} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Name *</span>
            <input
              type="text"
              value={resourceName}
              onChange={(e) => setResourceName(e.target.value)}
              placeholder={
                sheet?.type === "addResource" && sheet.kind === "equipment"
                  ? "e.g. Water pump"
                  : "e.g. Binding wire"
              }
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <Button type="submit" className="w-full">
            Add to activity
          </Button>
        </form>
      </BottomSheet>

      <BottomSheet open={sheet?.type === "addPhoto"} title="Add geotagged photo" onClose={() => setSheet(null)}>
        <form onSubmit={handleAddPhoto} className="space-y-4">
          <div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="sr-only"
              aria-label="Capture or pick site photo"
            />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-sand text-[14px] font-bold text-ink"
            >
              <Camera size={18} aria-hidden="true" />
              {photoFile ? `Attached: ${photoFile.name}` : "Capture or choose photo"}
            </button>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Caption *</span>
            <input
              type="text"
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              placeholder="e.g. Curing in progress on north wall"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Activity tag (optional)</span>
            <select
              value={photoActivity}
              onChange={(e) => setPhotoActivity(e.target.value)}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            >
              <option value="">None</option>
              {rows.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-[12px] text-muted">GPS coordinates and date/time will be stamped automatically.</p>
          <Button type="submit" className="w-full">
            Save photo
          </Button>
        </form>
      </BottomSheet>

      <BottomSheet open={sheet?.type === "addIssue"} title="Add issue or hindrance" onClose={() => setSheet(null)}>
        <form onSubmit={handleAddIssue} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Type</span>
            <select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value as DprIssue["type"])}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            >
              {ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Description *</span>
            <textarea
              rows={3}
              value={issueDesc}
              onChange={(e) => setIssueDesc(e.target.value)}
              placeholder="Describe the issue clearly…"
              className="w-full rounded-2xl bg-white p-3 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Who must act</span>
            <input
              type="text"
              value={issueOwner}
              onChange={(e) => setIssueOwner(e.target.value)}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <Button type="submit" className="w-full">
            Add issue
          </Button>
        </form>
      </BottomSheet>

      <BottomSheet open={sheet?.type === "addNotice"} title="Add notice to contractor" onClose={() => setSheet(null)}>
        <form onSubmit={handleAddNotice} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Notice text *</span>
            <textarea
              rows={3}
              value={noticeText}
              onChange={(e) => setNoticeText(e.target.value)}
              placeholder="Instruction to contractor…"
              className="w-full rounded-2xl bg-white p-3 text-[15px] text-ink"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[14px] font-bold text-ink">Reference</span>
              <input
                type="text"
                value={noticeRef}
                onChange={(e) => setNoticeRef(e.target.value)}
                className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[14px] font-bold text-ink">Deadline</span>
              <input
                type="text"
                value={noticeDeadline}
                onChange={(e) => setNoticeDeadline(e.target.value)}
                className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
              />
            </label>
          </div>
          <Button type="submit" className="w-full">
            Add notice
          </Button>
        </form>
      </BottomSheet>

      <BottomSheet open={reopenOpen} title="Reopen submitted DPR (Admin)" onClose={() => setReopenOpen(false)}>
        <form onSubmit={handleReopenDpr} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Reason for reopening *</span>
            <textarea
              rows={3}
              required
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="e.g. Correcting brick masonry measurement after site re-check"
              className="w-full rounded-2xl bg-white p-3 text-[15px] text-ink"
            />
          </label>
          <p className="text-[12px] text-muted">This reason will be permanently recorded in the audit log.</p>
          <Button type="submit" variant="dark" className="w-full">
            Reopen DPR
          </Button>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(photoToDelete)}
        title="Remove site photo?"
        message={
          photoToDelete
            ? `Remove "${photoToDelete.caption}" from today’s DPR? You can undo for 5 seconds.`
            : ""
        }
        confirmLabel="Remove"
        onCancel={() => setPhotoToDelete(null)}
        onConfirm={() => {
          if (!photoToDelete) return;
          const prev = photos;
          setPhotos((list) => list.filter((p) => p.id !== photoToDelete.id));
          setPhotoToDelete(null);
          setUndoPhotos(prev);
          setToast("Photo removed.");
          setTimeout(() => {
            setToast("");
            setUndoPhotos(null);
          }, 5000);
        }}
      />
    </>
  );
}

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import * as XLSX from "xlsx";
import { STATUS_LABEL, type Status } from "../status";

export interface ExportTrackingRow {
  sno: number;
  name: string;
  section: string;
  unit: string;
  boqQty: number;
  done: number;
  today: number;
  pct: number;
  rate: number;
  status: Status;
}

export interface TrackingExportInput {
  projectName: string;
  projectCode?: string;
  exportDate: string;
  rows: ExportTrackingRow[];
}

function cleanPdf(text: string | number | null | undefined): string {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00B7/g, " - ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Build an Excel (.xlsx) buffer for the Progress tracking sheet (B12). */
export function buildTrackingExcel(input: TrackingExportInput): Uint8Array {
  let totalBoqAmt = 0;
  let totalEarnedAmt = 0;

  const sheetRows: (string | number)[][] = [
    ["SiteTrack — Progress Tracking Sheet"],
    ["Project", input.projectName, "Code", input.projectCode || "-", "Exported", input.exportDate],
    [],
    [
      "S.No",
      "Activity",
      "Section",
      "Unit",
      "BOQ Qty",
      "Done to Date",
      "Today Measured",
      "% Done",
      "Rate",
      "BOQ Amount",
      "Earned Value",
      "Status",
    ],
  ];

  for (const r of input.rows) {
    const boqAmt = Number((r.boqQty * r.rate).toFixed(2));
    const earnedAmt = Number((Math.min(r.done + r.today, r.boqQty) * r.rate).toFixed(2));
    totalBoqAmt += boqAmt;
    totalEarnedAmt += earnedAmt;

    sheetRows.push([
      r.sno,
      r.name,
      r.section,
      r.unit,
      r.boqQty,
      r.done,
      r.today,
      Number(r.pct.toFixed(1)),
      r.rate,
      boqAmt,
      earnedAmt,
      STATUS_LABEL[r.status] ?? r.status,
    ]);
  }

  const overallPct = totalBoqAmt > 0 ? Number(((totalEarnedAmt / totalBoqAmt) * 100).toFixed(1)) : 0;
  sheetRows.push([]);
  sheetRows.push([
    "",
    "TOTAL",
    "",
    "",
    "",
    "",
    "",
    overallPct,
    "",
    Number(totalBoqAmt.toFixed(2)),
    Number(totalEarnedAmt.toFixed(2)),
    "",
  ]);

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  ws["!cols"] = [
    { wch: 6 },
    { wch: 36 },
    { wch: 16 },
    { wch: 8 },
    { wch: 12 },
    { wch: 13 },
    { wch: 14 },
    { wch: 9 },
    { wch: 12 },
    { wch: 15 },
    { wch: 15 },
    { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Progress Sheet");
  const out = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new Uint8Array(out);
}

/** Build an A4 Landscape PDF for the Progress tracking sheet (B12). */
export async function buildTrackingPdf(input: TrackingExportInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Progress Tracking Sheet - ${cleanPdf(input.projectName)}`);
  pdfDoc.setCreator("SiteTrack");

  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // A4 Landscape
  const PAGE_W = 841.89;
  const PAGE_H = 595.28;
  const MARGIN = 32;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  const C_INK = rgb(0.169, 0.141, 0.125);
  const C_MUTED = rgb(0.42, 0.38, 0.35);
  const C_AMBER = rgb(0.839, 0.502, 0.235);
  const C_BORDER = rgb(0.84, 0.81, 0.78);
  const C_ALT = rgb(0.975, 0.97, 0.965);
  const C_WHITE = rgb(1, 1, 1);

  const cols = [
    { label: "S.No", w: 32, align: "center" as const },
    { label: "Activity", w: 235, align: "left" as const },
    { label: "Section", w: 96, align: "left" as const },
    { label: "Unit", w: 42, align: "center" as const },
    { label: "BOQ Qty", w: 66, align: "right" as const },
    { label: "Done", w: 66, align: "right" as const },
    { label: "Today", w: 58, align: "right" as const },
    { label: "% Done", w: 56, align: "right" as const },
    { label: "Earned Value", w: 68, align: "right" as const },
    { label: "Status", w: 58.89, align: "center" as const },
  ];

  const totalBoq = input.rows.reduce((s, r) => s + r.boqQty * r.rate, 0);
  const totalEarned = input.rows.reduce((s, r) => s + Math.min(r.done + r.today, r.boqQty) * r.rate, 0);
  const overallPct = totalBoq > 0 ? (totalEarned / totalBoq) * 100 : 0;

  const pages = [pdfDoc.addPage([PAGE_W, PAGE_H])];
  let page = pages[0];
  let y = PAGE_H - MARGIN;

  const drawHeader = () => {
    page.drawRectangle({ x: MARGIN, y: y - 42, width: CONTENT_W, height: 42, color: C_INK });
    page.drawRectangle({ x: MARGIN, y: y - 42, width: CONTENT_W, height: 3, color: C_AMBER });
    page.drawText("SITETRACK  |  PROGRESS TRACKING SHEET", {
      x: MARGIN + 10,
      y: y - 16,
      size: 8.5,
      font: fontBold,
      color: C_AMBER,
    });
    page.drawText(cleanPdf(input.projectName), {
      x: MARGIN + 10,
      y: y - 32,
      size: 13,
      font: fontBold,
      color: C_WHITE,
    });
    const rightTxt = cleanPdf(
      `Overall: ${overallPct.toFixed(1)}%  |  Earned: Rs ${(totalEarned / 1_000_000).toFixed(2)}M / ${(totalBoq / 1_000_000).toFixed(2)}M  |  ${input.exportDate}`,
    );
    page.drawText(rightTxt, {
      x: PAGE_W - MARGIN - 10 - fontBold.widthOfTextAtSize(rightTxt, 8.5),
      y: y - 26,
      size: 8.5,
      font: fontBold,
      color: C_WHITE,
    });
    y -= 50;

    // Table header
    page.drawRectangle({ x: MARGIN, y: y - 20, width: CONTENT_W, height: 20, color: C_INK });
    let cx = MARGIN;
    for (const c of cols) {
      const tw = fontBold.widthOfTextAtSize(c.label, 8);
      let tx = cx + 4;
      if (c.align === "right") tx = cx + c.w - tw - 4;
      else if (c.align === "center") tx = cx + (c.w - tw) / 2;
      page.drawText(c.label, { x: tx, y: y - 13.5, size: 8, font: fontBold, color: C_WHITE });
      cx += c.w;
    }
    y -= 20;
  };

  drawHeader();

  input.rows.forEach((r, idx) => {
    const rowH = 19;
    if (y - rowH < MARGIN + 24) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      pages.push(page);
      y = PAGE_H - MARGIN;
      drawHeader();
    }

    if (idx % 2 === 1) {
      page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, color: C_ALT });
    }
    page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, borderColor: C_BORDER, borderWidth: 0.4 });

    const earned = Math.min(r.done + r.today, r.boqQty) * r.rate;
    const vals = [
      String(r.sno),
      cleanPdf(r.name).slice(0, 44),
      cleanPdf(r.section).slice(0, 18),
      cleanPdf(r.unit),
      r.boqQty.toLocaleString(),
      r.done.toLocaleString(),
      r.today > 0 ? `+${r.today.toLocaleString()}` : "0",
      `${r.pct.toFixed(1)}%`,
      earned >= 1_000_000 ? `${(earned / 1_000_000).toFixed(2)}M` : Math.round(earned).toLocaleString(),
      cleanPdf(STATUS_LABEL[r.status] ?? r.status),
    ];

    let cx = MARGIN;
    cols.forEach((c, ci) => {
      if (ci > 0) {
        page.drawLine({ start: { x: cx, y }, end: { x: cx, y: y - rowH }, thickness: 0.4, color: C_BORDER });
      }
      const txt = vals[ci];
      const f = ci === 7 ? fontBold : fontReg;
      const tw = f.widthOfTextAtSize(txt, 7.8);
      let tx = cx + 4;
      if (c.align === "right") tx = cx + c.w - tw - 4;
      else if (c.align === "center") tx = cx + (c.w - tw) / 2;
      page.drawText(txt, { x: tx, y: y - 13, size: 7.8, font: f, color: C_INK });
      cx += c.w;
    });
    y -= rowH;
  });

  // Running footers
  pages.forEach((p, idx) => {
    const lbl = `Page ${idx + 1} of ${pages.length}`;
    p.drawText(`SiteTrack Progress Export  |  ${cleanPdf(input.projectName)}`, {
      x: MARGIN,
      y: MARGIN - 12,
      size: 7.5,
      font: fontReg,
      color: C_MUTED,
    });
    p.drawText(lbl, {
      x: PAGE_W - MARGIN - fontReg.widthOfTextAtSize(lbl, 7.5),
      y: MARGIN - 12,
      size: 7.5,
      font: fontReg,
      color: C_MUTED,
    });
  });

  return pdfDoc.save();
}

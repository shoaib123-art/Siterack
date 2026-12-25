import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import * as XLSX from "xlsx";

export interface CompiledDprSummary {
  reportNo: string;
  date: string;
  site: string;
  siteStatus: string;
  checkin: string;
  skilled: number;
  unskilled: number;
}

export interface CompiledReportInput {
  period: "weekly" | "monthly";
  organisationName: string;
  logoBytes?: Uint8Array;
  logoMimeType?: string;
  projectName: string;
  projectCode?: string;
  fromDate: string;
  toDate: string;
  overallPct: number;
  behindDays: number;
  sections: { name: string; pct: number }[];
  dprs: CompiledDprSummary[];
  openNotices: { reference: string; status: string; text: string }[];
}

export interface DocumentRegisterRow {
  category: string;
  title: string;
  docNo: string;
  revision: string;
  docDate: string;
  fileType: string;
  remarks: string;
}

function clean(text: string | number | null | undefined): string {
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

export async function buildCompiledReportPdf(input: CompiledReportInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const titleLabel =
    input.period === "monthly" ? "MONTHLY PROGRESS REPORT" : "WEEKLY PROGRESS REPORT";
  pdfDoc.setTitle(`${titleLabel} - ${clean(input.projectName)}`);
  pdfDoc.setCreator("SiteTrack");

  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  const C_INK = rgb(0.169, 0.141, 0.125);
  const C_MUTED = rgb(0.42, 0.38, 0.35);
  const C_AMBER = rgb(0.839, 0.502, 0.235);
  const C_CREAM = rgb(0.985, 0.965, 0.945);
  const C_BORDER = rgb(0.84, 0.81, 0.78);
  const C_WHITE = rgb(1, 1, 1);

  const pages = [pdfDoc.addPage([PAGE_W, PAGE_H])];
  let page = pages[0];
  let y = PAGE_H - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN + 24) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      pages.push(page);
      y = PAGE_H - MARGIN;
    }
  };

  // Header band with optional organisation logo
  const headerH = 56;
  page.drawRectangle({ x: MARGIN, y: y - headerH, width: CONTENT_W, height: headerH, color: C_INK });
  page.drawRectangle({ x: MARGIN, y: y - headerH, width: CONTENT_W, height: 3.5, color: C_AMBER });

  let titleX = MARGIN + 12;
  if (input.logoBytes && input.logoBytes.length > 0) {
    try {
      const isPng =
        input.logoMimeType?.includes("png") ||
        (input.logoBytes[0] === 0x89 && input.logoBytes[1] === 0x50);
      const img = isPng
        ? await pdfDoc.embedPng(input.logoBytes)
        : await pdfDoc.embedJpg(input.logoBytes);
      const sc = Math.min(36 / img.width, 36 / img.height);
      const lw = img.width * sc;
      const lh = img.height * sc;
      page.drawImage(img, {
        x: MARGIN + 10,
        y: y - headerH + (headerH - lh) / 2 + 1,
        width: lw,
        height: lh,
      });
      titleX = MARGIN + 18 + lw;
    } catch {
      // ignore invalid logo
    }
  }

  page.drawText(clean(input.organisationName).toUpperCase(), {
    x: titleX,
    y: y - 19,
    size: 8.5,
    font: fontBold,
    color: C_AMBER,
  });
  page.drawText(titleLabel, {
    x: titleX,
    y: y - 37,
    size: 14,
    font: fontBold,
    color: C_WHITE,
  });

  const periodTxt = clean(`${input.fromDate} to ${input.toDate}`);
  page.drawText(periodTxt, {
    x: PAGE_W - MARGIN - 12 - fontBold.widthOfTextAtSize(periodTxt, 8.5),
    y: y - 30,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });
  y -= headerH + 12;

  // Executive KPI summary
  const totalSkilled = input.dprs.reduce((s, d) => s + d.skilled, 0);
  const totalUnskilled = input.dprs.reduce((s, d) => s + d.unskilled, 0);
  const kpiW = CONTENT_W / 4;
  const kpis = [
    ["Overall Progress", `${input.overallPct.toFixed(1)}%`],
    ["Behind Plan", `${input.behindDays} days`],
    ["Submitted DPRs", String(input.dprs.length)],
    ["Total Man-Days", `${totalSkilled + totalUnskilled}`],
  ];
  page.drawRectangle({ x: MARGIN, y: y - 44, width: CONTENT_W, height: 44, color: C_CREAM, borderColor: C_BORDER, borderWidth: 0.6 });
  kpis.forEach(([lbl, val], idx) => {
    const kx = MARGIN + idx * kpiW + 10;
    page.drawText(lbl, { x: kx, y: y - 15, size: 8, font: fontBold, color: C_MUTED });
    page.drawText(val, { x: kx, y: y - 33, size: 13, font: fontBold, color: C_INK });
  });
  y -= 58;

  // Project title
  page.drawText(`Project: ${clean(input.projectName)}${input.projectCode ? ` (${clean(input.projectCode)})` : ""}`, {
    x: MARGIN,
    y,
    size: 10,
    font: fontBold,
    color: C_INK,
  });
  y -= 18;

  // Section Progress
  page.drawText("1. PROGRESS BY WORK SECTION", { x: MARGIN, y, size: 9.5, font: fontBold, color: C_AMBER });
  y -= 14;
  if (input.sections.length === 0) {
    page.drawText("No active sections recorded.", { x: MARGIN + 4, y, size: 8.5, font: fontReg, color: C_MUTED });
    y -= 16;
  } else {
    for (const sec of input.sections) {
      ensureSpace(18);
      page.drawText(`${clean(sec.name)}: ${sec.pct.toFixed(1)}%`, { x: MARGIN + 6, y, size: 8.5, font: fontBold, color: C_INK });
      const barX = MARGIN + 180;
      const barW = CONTENT_W - 190;
      page.drawRectangle({ x: barX, y: y - 2, width: barW, height: 8, color: rgb(0.92, 0.9, 0.88) });
      page.drawRectangle({ x: barX, y: y - 2, width: (Math.min(100, sec.pct) / 100) * barW, height: 8, color: C_AMBER });
      y -= 16;
    }
  }
  y -= 8;

  // Submitted DPRs table
  ensureSpace(40);
  page.drawText(`2. SUBMITTED DAILY PROGRESS REPORTS (${input.dprs.length})`, { x: MARGIN, y, size: 9.5, font: fontBold, color: C_AMBER });
  y -= 14;

  const cols = [
    { l: "Date", w: 68 },
    { l: "Report No.", w: 66 },
    { l: "Site", w: 120 },
    { l: "Check-in", w: 92 },
    { l: "Status", w: 72 },
    { l: "Skilled", w: 50 },
    { l: "Unskilled", w: 55.28 },
  ];
  page.drawRectangle({ x: MARGIN, y: y - 18, width: CONTENT_W, height: 18, color: C_INK });
  let cx = MARGIN;
  for (const c of cols) {
    page.drawText(c.l, { x: cx + 4, y: y - 12, size: 7.8, font: fontBold, color: C_WHITE });
    cx += c.w;
  }
  y -= 18;

  if (input.dprs.length === 0) {
    ensureSpace(18);
    page.drawRectangle({ x: MARGIN, y: y - 18, width: CONTENT_W, height: 18, borderColor: C_BORDER, borderWidth: 0.5 });
    page.drawText("No DPRs submitted during this period.", { x: MARGIN + 6, y: y - 12, size: 8.2, font: fontReg, color: C_MUTED });
    y -= 18;
  } else {
    for (const d of input.dprs) {
      ensureSpace(18);
      page.drawRectangle({ x: MARGIN, y: y - 18, width: CONTENT_W, height: 18, borderColor: C_BORDER, borderWidth: 0.4 });
      const vals = [d.date, d.reportNo, d.site.slice(0, 22), d.checkin, d.siteStatus, String(d.skilled), String(d.unskilled)];
      cx = MARGIN;
      cols.forEach((c, idx) => {
        page.drawText(clean(vals[idx]), { x: cx + 4, y: y - 12, size: 7.8, font: fontReg, color: C_INK });
        cx += c.w;
      });
      y -= 18;
    }
  }
  y -= 14;

  // Open Notices
  ensureSpace(32);
  page.drawText(`3. OPEN NOTICES TO CONTRACTOR (${input.openNotices.length})`, { x: MARGIN, y, size: 9.5, font: fontBold, color: C_AMBER });
  y -= 14;
  if (input.openNotices.length === 0) {
    page.drawText("No open contractor notices.", { x: MARGIN + 4, y, size: 8.5, font: fontReg, color: C_MUTED });
  } else {
    for (const n of input.openNotices) {
      ensureSpace(16);
      page.drawText(clean(`[${n.reference} - ${n.status}] ${n.text}`).slice(0, 96), {
        x: MARGIN + 4,
        y,
        size: 8.2,
        font: fontReg,
        color: C_INK,
      });
      y -= 14;
    }
  }

  // Footers
  pages.forEach((p, idx) => {
    const lbl = `Page ${idx + 1} of ${pages.length}`;
    p.drawText(`${clean(input.organisationName)}  |  ${titleLabel}`, {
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

export function buildCompiledReportExcel(input: CompiledReportInput): Uint8Array {
  const wb = XLSX.utils.book_new();
  const title = input.period === "monthly" ? "Monthly Progress Report" : "Weekly Progress Report";

  const summaryRows: (string | number)[][] = [
    [title],
    ["Organisation", input.organisationName, "Project", input.projectName],
    ["Period", `${input.fromDate} to ${input.toDate}`, "Overall Progress %", input.overallPct],
    [],
    ["Date", "Report No.", "Site", "Check-in", "Site Status", "Skilled", "Unskilled"],
    ...input.dprs.map((d) => [d.date, d.reportNo, d.site, d.checkin, d.siteStatus, d.skilled, d.unskilled]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, ws, "DPR Summary");

  const secWs = XLSX.utils.aoa_to_sheet([
    ["Work Section", "Progress %"],
    ...input.sections.map((s) => [s.name, s.pct]),
  ]);
  XLSX.utils.book_append_sheet(wb, secWs, "Sections");

  return new Uint8Array(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer);
}

export function buildDocumentRegisterExcel(projectName: string, rows: DocumentRegisterRow[]): Uint8Array {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ["SiteTrack — Document Register", projectName],
    [],
    ["Category", "Title", "Doc No.", "Revision", "Date", "Type", "Remarks"],
    ...rows.map((r) => [r.category, r.title, r.docNo, r.revision, r.docDate, r.fileType, r.remarks]),
  ]);
  XLSX.utils.book_append_sheet(wb, ws, "Document Register");
  return new Uint8Array(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer);
}

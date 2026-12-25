import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export interface DprPdfActivityRow {
  sno: number;
  name: string;
  skilled: number;
  unskilled: number;
  materials: { name: string; status: "available" | "low" }[];
  equipment: { name: string; status: "working" | "breakdown" }[];
}

export interface DprPdfQuantityRow {
  sno: number;
  name: string;
  unit: string;
  boqQty: number;
  doneToDate: number;
  todayQty: number;
  percent: number;
}

export interface DprPdfPhoto {
  caption: string;
  activityName?: string;
  gps: string;
  takenAt: string;
  bytes?: Uint8Array;
  mimeType?: string;
}

export interface DprPdfIssue {
  type: string;
  description: string;
  owner: string;
}

export interface DprPdfNotice {
  reference: string;
  deadline: string;
  status: string;
  text: string;
}

export interface DprPdfInput {
  organisationName: string;
  logoBytes?: Uint8Array;
  logoMimeType?: string;
  projectName: string;
  projectCode?: string;
  employer?: string;
  consultant?: string;
  contractor?: string;
  siteName: string;
  scope?: string;
  reportNo: string;
  dateIso: string;
  weather: string;
  siteStatus: string;
  stoppedReason?: string | null;
  checkinTime?: string | null;
  checkinOk?: boolean | null;
  awayReason?: string | null;
  locationFlag?: string | null;
  rows: DprPdfActivityRow[];
  quantities: DprPdfQuantityRow[];
  photos: DprPdfPhoto[];
  tomorrowPlan: string;
  issues: DprPdfIssue[];
  notices: DprPdfNotice[];
  inspectorName: string;
  signatureDataUrl?: string | null;
}

// Sanitize text for WinAnsi encoding used by PDF StandardFonts
function clean(text: string | number | null | undefined): string {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00B7/g, " - ")
    .replace(/\u00B0/g, " deg")
    .replace(/\u00B2/g, "2")
    .replace(/\u00B3/g, "3")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = clean(text);
  if (!safe) return [""];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // If a single word exceeds maxWidth, hard-split it
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let chunk = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, size) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function formatDayName(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateIso;
  return d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function decodeDataUrlPng(dataUrl: string): Uint8Array | null {
  const match = /^data:image\/png;base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  try {
    return Uint8Array.from(Buffer.from(match[1], "base64"));
  } catch {
    return null;
  }
}

export async function generateDprPdf(input: DprPdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${clean(input.reportNo)} - ${clean(input.projectName)}`);
  pdfDoc.setAuthor(clean(input.consultant || input.organisationName || "SiteTrack"));
  pdfDoc.setCreator("SiteTrack DPR Engine");

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4 portrait width (pt)
  const PAGE_H = 841.89; // A4 portrait height (pt)
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  // Brand & neutral palette (matching SiteTrack warm ink & amber)
  const C_INK = rgb(0.169, 0.141, 0.125); // #2B2420
  const C_MUTED = rgb(0.42, 0.38, 0.35);
  const C_AMBER = rgb(0.839, 0.502, 0.235); // #D6803C
  const C_HEADER_BG = rgb(0.169, 0.141, 0.125);
  const C_CREAM = rgb(0.985, 0.965, 0.945);
  const C_ROW_ALT = rgb(0.975, 0.97, 0.965);
  const C_BORDER = rgb(0.84, 0.81, 0.78);
  const C_GREEN_BG = rgb(0.87, 0.95, 0.89);
  const C_GREEN_TXT = rgb(0.11, 0.42, 0.21);
  const C_RED_BG = rgb(0.98, 0.89, 0.88);
  const C_RED_TXT = rgb(0.66, 0.16, 0.14);
  const C_WHITE = rgb(1, 1, 1);

  const pages: PDFPage[] = [];
  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = PAGE_H - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN + 26) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      pages.push(page);
      y = PAGE_H - MARGIN;
      // Continuation mini-header
      page.drawText(
        `${clean(input.reportNo)}  |  ${clean(input.projectName)}  |  ${clean(input.dateIso)}`,
        { x: MARGIN, y: y - 10, size: 8, font: fontBold, color: C_MUTED },
      );
      page.drawLine({
        start: { x: MARGIN, y: y - 15 },
        end: { x: PAGE_W - MARGIN, y: y - 15 },
        thickness: 0.5,
        color: C_BORDER,
      });
      y -= 26;
    }
  };

  const drawSectionTitle = (title: string) => {
    ensureSpace(28);
    y -= 6;
    page.drawRectangle({
      x: MARGIN,
      y: y - 18,
      width: CONTENT_W,
      height: 18,
      color: C_CREAM,
      borderColor: C_BORDER,
      borderWidth: 0.5,
    });
    page.drawRectangle({
      x: MARGIN,
      y: y - 18,
      width: 3.5,
      height: 18,
      color: C_AMBER,
    });
    page.drawText(clean(title).toUpperCase(), {
      x: MARGIN + 10,
      y: y - 12.5,
      size: 9,
      font: fontBold,
      color: C_INK,
    });
    y -= 24;
  };

  // ==================== HEADER BAND ====================
  const headerH = 56;
  page.drawRectangle({
    x: MARGIN,
    y: y - headerH,
    width: CONTENT_W,
    height: headerH,
    color: C_HEADER_BG,
  });
  page.drawRectangle({
    x: MARGIN,
    y: y - headerH,
    width: CONTENT_W,
    height: 3.5,
    color: C_AMBER,
  });

  let titleOffsetX = MARGIN + 12;
  if (input.logoBytes && input.logoBytes.length > 0) {
    try {
      const isPng = input.logoMimeType?.includes("png") || (input.logoBytes[0] === 0x89 && input.logoBytes[1] === 0x50);
      const logoImg = isPng ? await pdfDoc.embedPng(input.logoBytes) : await pdfDoc.embedJpg(input.logoBytes);
      const maxLogo = 36;
      const sc = Math.min(maxLogo / logoImg.width, maxLogo / logoImg.height);
      const lw = logoImg.width * sc;
      const lh = logoImg.height * sc;
      page.drawImage(logoImg, {
        x: MARGIN + 10,
        y: y - headerH + (headerH - lh) / 2 + 1,
        width: lw,
        height: lh,
      });
      titleOffsetX = MARGIN + 18 + lw;
    } catch {
      // Ignore corrupt logo image
    }
  }

  page.drawText(clean(input.consultant || input.organisationName || "CONSULTANT SUPERVISION").toUpperCase(), {
    x: titleOffsetX,
    y: y - 19,
    size: 8.5,
    font: fontBold,
    color: C_AMBER,
  });
  page.drawText("DAILY PROGRESS REPORT (DPR)", {
    x: titleOffsetX,
    y: y - 37,
    size: 15,
    font: fontBold,
    color: C_WHITE,
  });

  const rightMeta1 = clean(input.reportNo);
  const rightMeta2 = clean(formatDayName(input.dateIso));
  const w1 = fontBold.widthOfTextAtSize(rightMeta1, 12);
  const w2 = fontRegular.widthOfTextAtSize(rightMeta2, 8.5);
  page.drawText(rightMeta1, {
    x: PAGE_W - MARGIN - 12 - w1,
    y: y - 24,
    size: 12,
    font: fontBold,
    color: C_WHITE,
  });
  page.drawText(rightMeta2, {
    x: PAGE_W - MARGIN - 12 - w2,
    y: y - 39,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.88, 0.85, 0.82),
  });
  y -= headerH + 8;

  // ==================== GEOFENCE / CHECK-IN STRIP ====================
  const isAway = input.checkinOk === false;
  const checkInText = isAway
    ? `SUBMITTED AWAY FROM SITE${input.awayReason ? ` - Reason: ${clean(input.awayReason)}` : ""}`
    : `Site check-in verified inside geofence${input.checkinTime ? ` at ${clean(new Date(input.checkinTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }))}` : ""}`;
  page.drawRectangle({
    x: MARGIN,
    y: y - 18,
    width: CONTENT_W,
    height: 18,
    color: isAway ? C_RED_BG : C_GREEN_BG,
  });
  page.drawText(clean(checkInText), {
    x: MARGIN + 8,
    y: y - 12.5,
    size: 8.5,
    font: fontBold,
    color: isAway ? C_RED_TXT : C_GREEN_TXT,
  });
  y -= 24;

  // ==================== PROJECT METADATA GRID ====================
  const metaPairs: [string, string, string, string][] = [
    ["Project", input.projectName, "Project Code", input.projectCode || "-"],
    ["Site / Location", input.siteName, "Employer", input.employer || "-"],
    ["Consultant", input.consultant || input.organisationName || "-", "Contractor", input.contractor || "-"],
    ["Scope of Work", input.scope || "-", "Weather / Site Status", `${input.weather} | ${input.siteStatus}${input.stoppedReason ? ` (${input.stoppedReason})` : ""}`],
  ];

  const halfW = CONTENT_W / 2;
  const labelW = 78;
  for (const [l1, v1, l2, v2] of metaPairs) {
    const lines1 = wrapText(v1, fontRegular, 8.5, halfW - labelW - 10);
    const lines2 = wrapText(v2, fontRegular, 8.5, halfW - labelW - 10);
    const rowLines = Math.max(lines1.length, lines2.length);
    const rowH = Math.max(18, rowLines * 11 + 6);
    ensureSpace(rowH);

    page.drawRectangle({
      x: MARGIN,
      y: y - rowH,
      width: CONTENT_W,
      height: rowH,
      borderColor: C_BORDER,
      borderWidth: 0.5,
    });
    page.drawLine({
      start: { x: MARGIN + halfW, y },
      end: { x: MARGIN + halfW, y: y - rowH },
      thickness: 0.5,
      color: C_BORDER,
    });

    page.drawText(clean(l1), { x: MARGIN + 6, y: y - 12, size: 8, font: fontBold, color: C_MUTED });
    lines1.forEach((ln, idx) => {
      page.drawText(ln, { x: MARGIN + labelW, y: y - 12 - idx * 11, size: 8.5, font: fontRegular, color: C_INK });
    });

    page.drawText(clean(l2), { x: MARGIN + halfW + 6, y: y - 12, size: 8, font: fontBold, color: C_MUTED });
    lines2.forEach((ln, idx) => {
      page.drawText(ln, { x: MARGIN + halfW + labelW, y: y - 12 - idx * 11, size: 8.5, font: fontRegular, color: C_INK });
    });

    y -= rowH;
  }
  y -= 8;

  // ==================== SECTION 1: ACTIVITIES IN PROGRESS ====================
  drawSectionTitle("1. Activities in Progress (Manpower, Material & Equipment)");

  const actCols = [
    { label: "S.No", w: 28, align: "center" as const },
    { label: "Activity in Progress", w: 162, align: "left" as const },
    { label: "Skilled", w: 42, align: "right" as const },
    { label: "Unskilled", w: 48, align: "right" as const },
    { label: "Materials Available", w: 122, align: "left" as const },
    { label: "Equipment Status", w: 121.28, align: "left" as const },
  ];

  const drawTableHeader = (cols: { label: string; w: number; align: "left" | "center" | "right" }[]) => {
    ensureSpace(22);
    page.drawRectangle({
      x: MARGIN,
      y: y - 19,
      width: CONTENT_W,
      height: 19,
      color: C_INK,
    });
    let cx = MARGIN;
    for (const col of cols) {
      const lbl = clean(col.label);
      const tw = fontBold.widthOfTextAtSize(lbl, 7.8);
      let tx = cx + 4;
      if (col.align === "right") tx = cx + col.w - tw - 4;
      else if (col.align === "center") tx = cx + (col.w - tw) / 2;
      page.drawText(lbl, { x: tx, y: y - 13, size: 7.8, font: fontBold, color: C_WHITE });
      cx += col.w;
    }
    y -= 19;
  };

  drawTableHeader(actCols);

  let totalSkilled = 0;
  let totalUnskilled = 0;
  const lowMaterials: string[] = [];
  const brokenEquip: string[] = [];

  if (input.rows.length === 0) {
    ensureSpace(18);
    page.drawRectangle({ x: MARGIN, y: y - 18, width: CONTENT_W, height: 18, borderColor: C_BORDER, borderWidth: 0.5 });
    page.drawText("No activities recorded for today.", { x: MARGIN + 8, y: y - 12, size: 8.5, font: fontRegular, color: C_MUTED });
    y -= 18;
  } else {
    input.rows.forEach((row, idx) => {
      totalSkilled += row.skilled;
      totalUnskilled += row.unskilled;
      const matText =
        row.materials.length > 0
          ? row.materials
              .map((m) => {
                if (m.status === "low") lowMaterials.push(m.name);
                return m.status === "low" ? `${m.name} [LOW]` : m.name;
              })
              .join(", ")
          : "-";
      const eqText =
        row.equipment.length > 0
          ? row.equipment
              .map((e) => {
                if (e.status === "breakdown") brokenEquip.push(e.name);
                return e.status === "breakdown" ? `${e.name} [BREAKDOWN]` : e.name;
              })
              .join(", ")
          : "-";

      const cellLines = [
        [String(row.sno)],
        wrapText(row.name, fontRegular, 8, actCols[1].w - 8),
        [String(row.skilled)],
        [String(row.unskilled)],
        wrapText(matText, fontRegular, 7.8, actCols[4].w - 8),
        wrapText(eqText, fontRegular, 7.8, actCols[5].w - 8),
      ];
      const maxL = Math.max(...cellLines.map((l) => l.length));
      const rowH = Math.max(18, maxL * 10.5 + 6);
      ensureSpace(rowH);

      if (idx % 2 === 1) {
        page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, color: C_ROW_ALT });
      }
      page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, borderColor: C_BORDER, borderWidth: 0.5 });

      let cx = MARGIN;
      actCols.forEach((col, ci) => {
        if (ci > 0) {
          page.drawLine({ start: { x: cx, y }, end: { x: cx, y: y - rowH }, thickness: 0.4, color: C_BORDER });
        }
        cellLines[ci].forEach((ln, li) => {
          const sz = ci >= 4 ? 7.8 : 8;
          const tw = fontRegular.widthOfTextAtSize(ln, sz);
          let tx = cx + 4;
          if (col.align === "right") tx = cx + col.w - tw - 4;
          else if (col.align === "center") tx = cx + (col.w - tw) / 2;
          page.drawText(ln, { x: tx, y: y - 11.5 - li * 10.5, size: sz, font: fontRegular, color: C_INK });
        });
        cx += col.w;
      });
      y -= rowH;
    });
  }

  // Totals row
  ensureSpace(22);
  const totH = 20;
  page.drawRectangle({
    x: MARGIN,
    y: y - totH,
    width: CONTENT_W,
    height: totH,
    color: C_CREAM,
    borderColor: C_BORDER,
    borderWidth: 0.6,
  });
  page.drawText("TODAY'S TOTALS", { x: MARGIN + 34, y: y - 13, size: 8.2, font: fontBold, color: C_INK });
  const skStr = String(totalSkilled);
  const unStr = String(totalUnskilled);
  page.drawText(skStr, {
    x: MARGIN + actCols[0].w + actCols[1].w + actCols[2].w - fontBold.widthOfTextAtSize(skStr, 8.5) - 4,
    y: y - 13,
    size: 8.5,
    font: fontBold,
    color: C_INK,
  });
  page.drawText(unStr, {
    x: MARGIN + actCols[0].w + actCols[1].w + actCols[2].w + actCols[3].w - fontBold.widthOfTextAtSize(unStr, 8.5) - 4,
    y: y - 13,
    size: 8.5,
    font: fontBold,
    color: C_INK,
  });
  const totalSummary = `Total Labour: ${totalSkilled + totalUnskilled} | Low Mat: ${lowMaterials.length} | Breakdowns: ${brokenEquip.length}`;
  page.drawText(clean(totalSummary), {
    x: MARGIN + actCols[0].w + actCols[1].w + actCols[2].w + actCols[3].w + 6,
    y: y - 13,
    size: 7.5,
    font: fontBold,
    color: C_MUTED,
  });
  y -= totH + 8;

  // ==================== SECTION 2: QUANTITIES DONE TODAY ====================
  drawSectionTitle("2. Quantities Done Today");
  const qtyCols = [
    { label: "S.No", w: 28, align: "center" as const },
    { label: "Activity", w: 210, align: "left" as const },
    { label: "Unit", w: 42, align: "center" as const },
    { label: "BOQ Qty", w: 62, align: "right" as const },
    { label: "Done to Date", w: 66, align: "right" as const },
    { label: "Today", w: 60, align: "right" as const },
    { label: "% Done", w: 55.28, align: "right" as const },
  ];
  drawTableHeader(qtyCols);

  if (input.quantities.length === 0) {
    ensureSpace(18);
    page.drawRectangle({ x: MARGIN, y: y - 18, width: CONTENT_W, height: 18, borderColor: C_BORDER, borderWidth: 0.5 });
    page.drawText("No measured quantities entered today.", { x: MARGIN + 8, y: y - 12, size: 8.5, font: fontRegular, color: C_MUTED });
    y -= 18;
  } else {
    input.quantities.forEach((q, idx) => {
      const nameLines = wrapText(q.name, fontRegular, 8, qtyCols[1].w - 8);
      const rowH = Math.max(17, nameLines.length * 10.5 + 5);
      ensureSpace(rowH);

      if (idx % 2 === 1) {
        page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, color: C_ROW_ALT });
      }
      page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, borderColor: C_BORDER, borderWidth: 0.5 });

      const vals = [
        [String(q.sno)],
        nameLines,
        [clean(q.unit)],
        [q.boqQty.toLocaleString()],
        [q.doneToDate.toLocaleString()],
        [q.todayQty > 0 ? `+${q.todayQty.toLocaleString()}` : "0"],
        [`${q.percent.toFixed(1)}%`],
      ];

      let cx = MARGIN;
      qtyCols.forEach((col, ci) => {
        if (ci > 0) {
          page.drawLine({ start: { x: cx, y }, end: { x: cx, y: y - rowH }, thickness: 0.4, color: C_BORDER });
        }
        vals[ci].forEach((ln, li) => {
          const isHighlight = ci === 5 && q.todayQty > 0;
          const f = isHighlight || ci === 6 ? fontBold : fontRegular;
          const tw = f.widthOfTextAtSize(ln, 8);
          let tx = cx + 4;
          if (col.align === "right") tx = cx + col.w - tw - 4;
          else if (col.align === "center") tx = cx + (col.w - tw) / 2;
          page.drawText(ln, {
            x: tx,
            y: y - 11.5 - li * 10.5,
            size: 8,
            font: f,
            color: isHighlight ? C_AMBER : C_INK,
          });
        });
        cx += col.w;
      });
      y -= rowH;
    });
  }
  y -= 8;

  // ==================== SECTION 3: SITE PHOTOS ====================
  if (input.photos.length > 0) {
    drawSectionTitle(`3. Site Photographs (${input.photos.length})`);
    const cardW = (CONTENT_W - 10) / 2;
    for (let i = 0; i < input.photos.length; i += 2) {
      const pair = input.photos.slice(i, i + 2);
      const hasAnyImage = pair.some((p) => p.bytes && p.bytes.length > 0);
      const cardH = hasAnyImage ? 142 : 44;
      ensureSpace(cardH + 6);

      for (let j = 0; j < pair.length; j++) {
        const ph = pair[j];
        const px = MARGIN + j * (cardW + 10);
        page.drawRectangle({
          x: px,
          y: y - cardH,
          width: cardW,
          height: cardH,
          borderColor: C_BORDER,
          borderWidth: 0.6,
          color: C_WHITE,
        });

        let textTop = y - 12;
        if (ph.bytes && ph.bytes.length > 0) {
          try {
            const isPng = ph.mimeType?.includes("png") || (ph.bytes[0] === 0x89 && ph.bytes[1] === 0x50);
            const img = isPng ? await pdfDoc.embedPng(ph.bytes) : await pdfDoc.embedJpg(ph.bytes);
            const boxW = cardW - 10;
            const boxH = 92;
            const scale = Math.min(boxW / img.width, boxH / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            page.drawImage(img, {
              x: px + 5 + (boxW - dw) / 2,
              y: y - 5 - boxH + (boxH - dh) / 2,
              width: dw,
              height: dh,
            });
            textTop = y - 106;
          } catch {
            textTop = y - 14;
          }
        }

        const capLines = wrapText(ph.caption || "Site photo", fontBold, 8, cardW - 12).slice(0, 2);
        capLines.forEach((ln, li) => {
          page.drawText(ln, { x: px + 6, y: textTop - li * 10, size: 8, font: fontBold, color: C_INK });
        });
        const metaLine = clean(`${ph.takenAt} | ${ph.gps}${ph.activityName ? ` | ${ph.activityName}` : ""}`);
        page.drawText(metaLine.slice(0, 62), {
          x: px + 6,
          y: y - cardH + 7,
          size: 6.8,
          font: fontRegular,
          color: C_MUTED,
        });
      }
      y -= cardH + 8;
    }
  }

  // ==================== SECTION 4: TOMORROW'S PLAN ====================
  drawSectionTitle("4. Tomorrow's Plan");
  const planLines = wrapText(input.tomorrowPlan || "Not specified.", fontRegular, 8.5, CONTENT_W - 16);
  const planH = Math.max(24, planLines.length * 11.5 + 12);
  ensureSpace(planH);
  page.drawRectangle({ x: MARGIN, y: y - planH, width: CONTENT_W, height: planH, borderColor: C_BORDER, borderWidth: 0.5 });
  planLines.forEach((ln, idx) => {
    page.drawText(ln, { x: MARGIN + 8, y: y - 13 - idx * 11.5, size: 8.5, font: fontRegular, color: C_INK });
  });
  y -= planH + 8;

  // ==================== SECTION 5: ISSUES & HINDRANCES ====================
  drawSectionTitle(`5. Issues and Hindrances (${input.issues.length})`);
  if (input.issues.length === 0) {
    ensureSpace(18);
    page.drawText("No issues or hindrances reported today.", { x: MARGIN + 6, y: y - 11, size: 8.5, font: fontRegular, color: C_MUTED });
    y -= 20;
  } else {
    const issCols = [
      { label: "Type", w: 72, align: "left" as const },
      { label: "Description", w: 351.28, align: "left" as const },
      { label: "Action By", w: 100, align: "left" as const },
    ];
    drawTableHeader(issCols);
    for (const iss of input.issues) {
      const descLines = wrapText(iss.description, fontRegular, 8, issCols[1].w - 8);
      const rowH = Math.max(18, descLines.length * 10.5 + 5);
      ensureSpace(rowH);
      page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, borderColor: C_BORDER, borderWidth: 0.5 });
      page.drawText(clean(iss.type), { x: MARGIN + 5, y: y - 12, size: 8, font: fontBold, color: C_AMBER });
      descLines.forEach((ln, li) => {
        page.drawText(ln, { x: MARGIN + issCols[0].w + 5, y: y - 12 - li * 10.5, size: 8, font: fontRegular, color: C_INK });
      });
      page.drawText(clean(iss.owner), { x: MARGIN + issCols[0].w + issCols[1].w + 5, y: y - 12, size: 8, font: fontRegular, color: C_INK });
      y -= rowH;
    }
    y -= 8;
  }

  // ==================== SECTION 6: NOTICES TO CONTRACTOR ====================
  drawSectionTitle(`6. Notices to Contractor (${input.notices.length})`);
  if (input.notices.length === 0) {
    ensureSpace(18);
    page.drawText("No open notices.", { x: MARGIN + 6, y: y - 11, size: 8.5, font: fontRegular, color: C_MUTED });
    y -= 20;
  } else {
    const notCols = [
      { label: "Reference", w: 72, align: "left" as const },
      { label: "Deadline", w: 68, align: "left" as const },
      { label: "Status", w: 62, align: "center" as const },
      { label: "Notice Details", w: 321.28, align: "left" as const },
    ];
    drawTableHeader(notCols);
    for (const n of input.notices) {
      const txtLines = wrapText(n.text, fontRegular, 8, notCols[3].w - 8);
      const rowH = Math.max(18, txtLines.length * 10.5 + 5);
      ensureSpace(rowH);
      page.drawRectangle({ x: MARGIN, y: y - rowH, width: CONTENT_W, height: rowH, borderColor: C_BORDER, borderWidth: 0.5 });
      page.drawText(clean(n.reference || "-"), { x: MARGIN + 5, y: y - 12, size: 8, font: fontBold, color: C_INK });
      page.drawText(clean(n.deadline || "-"), { x: MARGIN + notCols[0].w + 5, y: y - 12, size: 8, font: fontRegular, color: C_INK });
      page.drawText(clean(n.status), { x: MARGIN + notCols[0].w + notCols[1].w + 10, y: y - 12, size: 8, font: fontBold, color: C_AMBER });
      txtLines.forEach((ln, li) => {
        page.drawText(ln, { x: MARGIN + notCols[0].w + notCols[1].w + notCols[2].w + 5, y: y - 12 - li * 10.5, size: 8, font: fontRegular, color: C_INK });
      });
      y -= rowH;
    }
    y -= 8;
  }

  // ==================== SECTION 7: SIGN-OFF ====================
  drawSectionTitle("7. Sign-off & Verification");
  ensureSpace(78);
  const signH = 70;
  page.drawRectangle({ x: MARGIN, y: y - signH, width: CONTENT_W, height: signH, borderColor: C_BORDER, borderWidth: 0.6 });
  page.drawLine({ start: { x: MARGIN + halfW, y }, end: { x: MARGIN + halfW, y: y - signH }, thickness: 0.5, color: C_BORDER });

  page.drawText("Prepared & Signed by (Consultant Inspector)", { x: MARGIN + 8, y: y - 13, size: 8, font: fontBold, color: C_MUTED });
  page.drawText(clean(input.inspectorName || "Resident Engineer"), { x: MARGIN + 8, y: y - 26, size: 9.5, font: fontBold, color: C_INK });
  page.drawText(`Submitted: ${clean(formatDayName(input.dateIso))}`, { x: MARGIN + 8, y: y - 39, size: 8, font: fontRegular, color: C_MUTED });

  page.drawText("Inspector Signature", { x: MARGIN + halfW + 8, y: y - 13, size: 8, font: fontBold, color: C_MUTED });
  let drewSig = false;
  if (input.signatureDataUrl) {
    const pngBytes = decodeDataUrlPng(input.signatureDataUrl);
    if (pngBytes) {
      try {
        const sigImg = await pdfDoc.embedPng(pngBytes);
        const maxW = halfW - 24;
        const maxH = 42;
        const sc = Math.min(maxW / sigImg.width, maxH / sigImg.height);
        page.drawImage(sigImg, {
          x: MARGIN + halfW + 10,
          y: y - signH + 8,
          width: sigImg.width * sc,
          height: sigImg.height * sc,
        });
        drewSig = true;
      } catch {
        drewSig = false;
      }
    }
  }
  if (!drewSig) {
    page.drawText("Signed electronically in SiteTrack", {
      x: MARGIN + halfW + 10,
      y: y - 42,
      size: 8.5,
      font: fontRegular,
      color: C_MUTED,
    });
  }

  // ==================== RUNNING FOOTERS ON ALL PAGES ====================
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: MARGIN, y: MARGIN + 12 },
      end: { x: PAGE_W - MARGIN, y: MARGIN + 12 },
      thickness: 0.5,
      color: C_BORDER,
    });
    p.drawText(
      `Generated by SiteTrack  |  ${clean(input.reportNo)}  |  Confidential Site Record`,
      { x: MARGIN, y: MARGIN + 2, size: 7.5, font: fontRegular, color: C_MUTED },
    );
    const pgLabel = `Page ${idx + 1} of ${totalPages}`;
    p.drawText(pgLabel, {
      x: PAGE_W - MARGIN - fontRegular.widthOfTextAtSize(pgLabel, 7.5),
      y: MARGIN + 2,
      size: 7.5,
      font: fontRegular,
      color: C_MUTED,
    });
  });

  return pdfDoc.save();
}

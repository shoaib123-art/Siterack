import * as XLSX from "xlsx";

export type ExtractedBoqRow = {
  id: string;
  section: string;
  itemNo: string;
  description: string;
  originalUnit: string;
  unit: string;
  qty: number;
  rate: number;
  amount: number;
  doubtfulFields?: ("qty" | "rate" | "unit" | "description")[];
  sourceLine: string;
};

export type SectionCheck = {
  section: string;
  extractedSubtotal: number;
  sourceSubtotal: number | null;
  matches: boolean;
};

export type BoqParseResult = {
  rows: ExtractedBoqRow[];
  extractedGrandTotal: number;
  sourceGrandTotal: number | null;
  grandTotalMatches: boolean;
  sectionChecks: SectionCheck[];
  sheetName: string;
  warnings: string[];
};

/** Normalises common construction BOQ units while keeping the original string intact (SPEC S6). */
export function normaliseUnit(raw: string): string {
  const clean = raw.trim();
  const lower = clean.toLowerCase().replace(/\./g, "").replace(/\s+/g, "");
  if (["m3", "m³", "cum", "cubicmeter", "cubicmetre", "cu_m", "cft", "cuft"].includes(lower)) {
    return "cum";
  }
  if (["m2", "m²", "sqm", "sqmeter", "sqmetre", "sft", "sqft"].includes(lower)) {
    return "sqm";
  }
  if (["rft", "rm", "rmt", "lft", "m", "meter", "metre", "ft"].includes(lower)) {
    return "rft";
  }
  if (["kg", "kgs", "kilogram", "ton", "tons", "mt", "tonne"].includes(lower)) {
    return "kg";
  }
  if (["no", "nos", "nr", "each", "ea", "unit", "units", "job", "ls", "lumpsum", "set", "sets"].includes(lower)) {
    return "nos";
  }
  return clean || "nos";
}

function parseNumber(val: unknown): number | null {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (typeof val !== "string") return null;
  const cleaned = val.replace(/[,RsPKR$\s]/gi, "").trim();
  if (!cleaned || cleaned === "-" || cleaned === "—") return null;
  const num = Number(cleaned);
  return Number.isNaN(num) ? null : num;
}

type ColMap = {
  itemNo: number;
  description: number;
  unit: number;
  qty: number;
  rate: number;
  amount: number;
};

function detectHeaderRow(grid: unknown[][]): { headerRowIdx: number; cols: ColMap } | null {
  for (let r = 0; r < Math.min(grid.length, 25); r++) {
    const row = grid[r];
    if (!Array.isArray(row)) continue;
    const cells = row.map((c) => String(c ?? "").trim().toLowerCase());

    const find = (patterns: RegExp[]) =>
      cells.findIndex((c) => patterns.some((p) => p.test(c)));

    const description = find([/description/, /particular/, /item\s*desc/, /work\s*item/]);
    const qty = find([/\bqty\b/, /quantity/, /quantities/]);
    const rate = find([/\brate\b/, /unit\s*rate/]);
    const amount = find([/\bamount\b/, /total\s*price/, /\btotal\b/]);

    if (description !== -1 && (qty !== -1 || rate !== -1 || amount !== -1)) {
      const itemNo = find([/item\s*no/, /s\.?\s*no/, /\bsr\b/, /^no\.?$/, /ref/]);
      const unit = find([/\bunit\b/, /\buom\b/]);
      return {
        headerRowIdx: r,
        cols: {
          itemNo: itemNo !== -1 ? itemNo : Math.max(0, description - 1),
          description,
          unit: unit !== -1 ? unit : description + 1,
          qty: qty !== -1 ? qty : description + 2,
          rate: rate !== -1 ? rate : description + 3,
          amount: amount !== -1 ? amount : description + 4,
        },
      };
    }
  }
  return null;
}

/**
 * Parses an Excel (.xlsx / .xls / .csv) BOQ buffer into structured rows,
 * preserving exact descriptions word-for-word and running SPEC S6 checks.
 */
export function parseExcelBoq(buffer: ArrayBuffer | Buffer): BoqParseResult {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames[0] ?? "Sheet1";
  const sheet = wb.Sheets[sheetName];
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "" });

  const warnings: string[] = [];
  const detected = detectHeaderRow(grid);
  if (!detected) {
    return {
      rows: [],
      extractedGrandTotal: 0,
      sourceGrandTotal: null,
      grandTotalMatches: false,
      sectionChecks: [],
      sheetName,
      warnings: ["Could not find BOQ header columns (Description, Qty, Rate, Amount)."],
    };
  }

  const { headerRowIdx, cols } = detected;
  const rows: ExtractedBoqRow[] = [];
  let currentSection = "General";
  let sourceGrandTotal: number | null = null;
  const sectionSourceTotals = new Map<string, number>();

  for (let r = headerRowIdx + 1; r < grid.length; r++) {
    const raw = grid[r];
    if (!Array.isArray(raw)) continue;

    const itemNo = String(raw[cols.itemNo] ?? "").trim();
    const description = String(raw[cols.description] ?? "").trim();
    const originalUnit = String(raw[cols.unit] ?? "").trim();
    const qty = parseNumber(raw[cols.qty]);
    const rate = parseNumber(raw[cols.rate]);
    const amount = parseNumber(raw[cols.amount]);

    const joined = `${itemNo} ${description}`.trim();
    if (!joined && qty === null && rate === null && amount === null) continue;

    // Detect Grand Total row
    if (/grand\s*total|total\s*cost|total\s*amount|total\s*of\s*boq/i.test(joined)) {
      const candidate =
        amount ??
        raw
          .map(parseNumber)
          .filter((n): n is number => n !== null)
          .pop() ??
        null;
      if (candidate !== null && candidate > 0) {
        sourceGrandTotal = candidate;
      }
      continue;
    }

    // Detect Section Sub-Total row
    if (/sub[\s-]*total|^total\b/i.test(joined) && qty === null) {
      const candidate =
        amount ??
        raw
          .map(parseNumber)
          .filter((n): n is number => n !== null)
          .pop() ??
        null;
      if (candidate !== null && candidate > 0) {
        sectionSourceTotals.set(currentSection, candidate);
      }
      continue;
    }

    // Detect Section Heading row (text in description or itemNo, no numeric qty/rate/amount)
    if (description && qty === null && rate === null && amount === null && !originalUnit) {
      currentSection = description;
      continue;
    }

    // Standard BOQ line item
    if (description && (qty !== null || rate !== null || amount !== null)) {
      const safeQty = qty ?? 0;
      const safeRate = rate ?? 0;
      const computedAmount = Number((safeQty * safeRate).toFixed(2));
      const safeAmount = amount ?? computedAmount;

      const doubtfulFields: ("qty" | "rate" | "unit" | "description")[] = [];
      if (qty === null) doubtfulFields.push("qty");
      if (rate === null) doubtfulFields.push("rate");
      if (!originalUnit) doubtfulFields.push("unit");
      if (amount !== null && Math.abs(computedAmount - amount) > Math.max(1, amount * 0.005)) {
        doubtfulFields.push("qty", "rate");
      }

      rows.push({
        id: `xl-${r + 1}`,
        section: currentSection,
        itemNo: itemNo || String(rows.length + 1),
        description, // copied word-for-word
        originalUnit: originalUnit || "-",
        unit: normaliseUnit(originalUnit),
        qty: safeQty,
        rate: safeRate,
        amount: safeAmount,
        doubtfulFields: doubtfulFields.length > 0 ? [...new Set(doubtfulFields)] : undefined,
        sourceLine: `Row ${r + 1}: ${itemNo || "-"} | ${description.slice(0, 80)} | ${originalUnit || "-"} | ${safeQty} × ${safeRate} = ${safeAmount}`,
      });
    }
  }

  const extractedGrandTotal = Number(rows.reduce((s, r) => s + r.amount, 0).toFixed(2));

  // Build section checks
  const secTotals = new Map<string, number>();
  for (const row of rows) {
    secTotals.set(row.section, Number(((secTotals.get(row.section) ?? 0) + row.amount).toFixed(2)));
  }

  const sectionChecks: SectionCheck[] = [...secTotals.entries()].map(([section, extractedSubtotal]) => {
    const src = sectionSourceTotals.get(section) ?? null;
    return {
      section,
      extractedSubtotal,
      sourceSubtotal: src,
      matches: src === null ? true : Math.abs(extractedSubtotal - src) <= 1,
    };
  });

  const grandTotalMatches =
    sourceGrandTotal === null ? true : Math.abs(extractedGrandTotal - sourceGrandTotal) <= 1;

  if (!grandTotalMatches && sourceGrandTotal !== null) {
    warnings.push(
      `Extracted grand total (${extractedGrandTotal.toLocaleString()}) differs from source total (${sourceGrandTotal.toLocaleString()}).`,
    );
  }

  return {
    rows,
    extractedGrandTotal,
    sourceGrandTotal,
    grandTotalMatches,
    sectionChecks,
    sheetName,
    warnings,
  };
}

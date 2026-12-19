import {
  normaliseUnit,
  type BoqParseResult,
  type ExtractedBoqRow,
} from "@/lib/boq/excel-parser";

export interface BoqVisionProvider {
  name: string;
  extractFromDocument(input: {
    buffer: Buffer;
    mimeType: string;
    fileName: string;
  }): Promise<BoqParseResult & { provider: string }>;
}

const EXTRACTION_PROMPT = `You are extracting a construction Bill of Quantities (BOQ) from an uploaded PDF or photo.
Return ONLY valid JSON with this exact shape:
{
  "sourceGrandTotal": number | null,
  "rows": [
    {
      "section": "string (section heading above this item)",
      "itemNo": "string",
      "description": "string (copied word for word from the document)",
      "originalUnit": "string (exact unit as printed, e.g. M3, M2, Ton, Nos)",
      "qty": number,
      "rate": number,
      "amount": number,
      "doubtfulFields": ["qty" | "rate" | "unit" | "description"]
    }
  ]
}
Rules:
- Copy every item description word for word. Do not summarize.
- Mark any blurry, handwritten, rotated, or uncertain cell in doubtfulFields.
- If qty * rate differs from amount by more than 1%, include "qty" and "rate" in doubtfulFields.
- Never invent rows not visible in the document.`;

type RawVisionPayload = {
  sourceGrandTotal?: number | null;
  rows?: {
    section?: string;
    itemNo?: string;
    description?: string;
    originalUnit?: string;
    qty?: number;
    rate?: number;
    amount?: number;
    doubtfulFields?: ("qty" | "rate" | "unit" | "description")[];
  }[];
};

function normalizeVisionPayload(
  raw: RawVisionPayload,
  fileName: string,
  provider: string,
): BoqParseResult & { provider: string } {
  const rows: ExtractedBoqRow[] = (raw.rows ?? []).map((r, i) => {
    const qty = Number(r.qty ?? 0) || 0;
    const rate = Number(r.rate ?? 0) || 0;
    const computed = Number((qty * rate).toFixed(2));
    const amount = Number(r.amount ?? computed) || computed;
    const originalUnit = String(r.originalUnit ?? "").trim() || "-";
    const doubtful = new Set<"qty" | "rate" | "unit" | "description">(r.doubtfulFields ?? []);
    if (Math.abs(computed - amount) > Math.max(1, amount * 0.005)) {
      doubtful.add("qty");
      doubtful.add("rate");
    }
    return {
      id: `ocr-${i + 1}`,
      section: String(r.section ?? "General").trim() || "General",
      itemNo: String(r.itemNo ?? i + 1).trim(),
      description: String(r.description ?? "").trim(),
      originalUnit,
      unit: normaliseUnit(originalUnit),
      qty,
      rate,
      amount,
      doubtfulFields: doubtful.size > 0 ? [...doubtful] : undefined,
      sourceLine: `${r.itemNo ?? i + 1} | ${String(r.description ?? "").slice(0, 75)} | ${originalUnit} | ${qty} × ${rate} = ${amount}`,
    };
  });

  const extractedGrandTotal = Number(rows.reduce((s, r) => s + r.amount, 0).toFixed(2));
  const sourceGrandTotal =
    typeof raw.sourceGrandTotal === "number" ? raw.sourceGrandTotal : null;
  const grandTotalMatches =
    sourceGrandTotal === null ? true : Math.abs(extractedGrandTotal - sourceGrandTotal) <= 1;

  return {
    rows,
    extractedGrandTotal,
    sourceGrandTotal,
    grandTotalMatches,
    sectionChecks: [],
    sheetName: fileName,
    warnings:
      rows.length === 0
        ? ["No BOQ line items were detected. Try a clearer photo or add rows manually."]
        : ["OCR/Vision draft — review every highlighted cell before confirming."],
    provider,
  };
}

/** Provider 1: Google Gemini Vision (configured via GEMINI_API_KEY in .env.local). */
const geminiProvider: BoqVisionProvider = {
  name: "gemini-vision",
  async extractFromDocument({ buffer, mimeType, fileName }) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

    const model = process.env.GEMINI_VISION_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: EXTRACTION_PROMPT },
              {
                inlineData: {
                  mimeType: mimeType || "application/pdf",
                  data: buffer.toString("base64"),
                },
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini Vision API error (${res.status})`);
    }
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const parsed = JSON.parse(text) as RawVisionPayload;
    return normalizeVisionPayload(parsed, fileName, this.name);
  },
};

/** Provider 2: OpenAI Vision (configured via OPENAI_API_KEY in .env.local). */
const openaiProvider: BoqVisionProvider = {
  name: "openai-vision",
  async extractFromDocument({ buffer, mimeType, fileName }) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is not set");

    const model = process.env.OPENAI_VISION_MODEL || "gpt-4o-mini";
    const dataUrl = `data:${mimeType || "image/jpeg"};base64,${buffer.toString("base64")}`;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: EXTRACTION_PROMPT },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI Vision API error (${res.status})`);
    }
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(text) as RawVisionPayload;
    return normalizeVisionPayload(parsed, fileName, this.name);
  },
};

/**
 * Provider 3: Local text-PDF parser (zero API key required).
 * Extracts numeric BOQ rows from selectable text PDFs; for scanned PDFs/photos without an API key,
 * clearly explains how to enable GEMINI_API_KEY or OPENAI_API_KEY in .env.local.
 */
const localTextPdfProvider: BoqVisionProvider = {
  name: "local-text-pdf",
  async extractFromDocument({ buffer, mimeType, fileName }) {
    if (mimeType === "application/pdf") {
      // Lightweight text extraction for uncompressed text-layer PDFs
      const latin = buffer.toString("latin1");
      const matches = [...latin.matchAll(/\(([^()]{4,240})\)/g)].map((m) => m[1].trim());
      const rows: ExtractedBoqRow[] = [];

      // Look for lines matching: itemNo, description, unit, qty, rate, amount
      const lineRegex = /^(\d+(?:\.\d+)?)\s+(.+?)\s+(m3|m2|cum|sqm|rft|kg|ton|nos?)\s+([\d,.]+)\s+([\d,.]+)\s+([\d,.]+)$/i;
      for (const line of matches) {
        const m = line.match(lineRegex);
        if (!m) continue;
        const qty = Number(m[4].replace(/,/g, ""));
        const rate = Number(m[5].replace(/,/g, ""));
        const amount = Number(m[6].replace(/,/g, ""));
        if (Number.isNaN(qty) || Number.isNaN(rate) || Number.isNaN(amount)) continue;
        rows.push({
          id: `pdf-${rows.length + 1}`,
          section: "General",
          itemNo: m[1],
          description: m[2],
          originalUnit: m[3],
          unit: normaliseUnit(m[3]),
          qty,
          rate,
          amount,
          doubtfulFields: ["qty", "rate"], // OCR/PDF results are always reviewed (SPEC S6)
          sourceLine: line,
        });
      }

      if (rows.length > 0) {
        const total = Number(rows.reduce((s, r) => s + r.amount, 0).toFixed(2));
        return {
          rows,
          extractedGrandTotal: total,
          sourceGrandTotal: total,
          grandTotalMatches: true,
          sectionChecks: [],
          sheetName: fileName,
          warnings: ["Extracted from text PDF layer. Review all highlighted cells before confirming."],
          provider: this.name,
        };
      }
    }

    return {
      rows: [],
      extractedGrandTotal: 0,
      sourceGrandTotal: null,
      grandTotalMatches: false,
      sectionChecks: [],
      sheetName: fileName,
      warnings: [
        "This looks like a scanned PDF or photo. Add GEMINI_API_KEY or OPENAI_API_KEY to .env.local to run automatic OCR/Vision extraction, or upload an Excel BOQ.",
      ],
      provider: this.name,
    };
  },
};

/** Selects the active BOQ vision provider (replaceable via BOQ_VISION_PROVIDER env var). */
export function getBoqVisionProvider(): BoqVisionProvider {
  const preferred = process.env.BOQ_VISION_PROVIDER?.toLowerCase();
  if (preferred === "openai" && process.env.OPENAI_API_KEY) return openaiProvider;
  if (preferred === "gemini" && process.env.GEMINI_API_KEY) return geminiProvider;
  if (process.env.GEMINI_API_KEY) return geminiProvider;
  if (process.env.OPENAI_API_KEY) return openaiProvider;
  return localTextPdfProvider;
}

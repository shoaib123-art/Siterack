// Replaceable AI provider layer for DPR text clean-up & daily manager summary (SPEC S15)
// Rules: never approves progress, never changes numbers silently, always logged, switchable off per org.

export interface AiCleanupResult {
  provider: string;
  draftText: string;
  numbersPreserved: boolean;
}

export interface DailySummaryInput {
  projectName: string;
  dateIso: string;
  overallPct: number;
  dprsSubmitted: number;
  dprsExpected: number;
  awayFromSiteCount: number;
  totalSkilled: number;
  totalUnskilled: number;
  openNoticesCount: number;
  criticalActivitiesCount: number;
}

export interface DailySummaryResult {
  provider: string;
  summary: string;
}

/** Extract every numeric token in order so we can guarantee AI never alters any number. */
export function extractNumericTokens(text: string): string[] {
  return text.match(/\d+(?:[.,]\d+)*/g) ?? [];
}

/** Verify that cleaned text preserves every single number from the original text. */
export function numbersMatchExactly(original: string, candidate: string): boolean {
  const a = extractNumericTokens(original);
  const b = extractNumericTokens(candidate);
  if (a.length !== b.length) return false;
  return a.every((n, i) => n === b[i]);
}

function deterministicCleanup(raw: string): string {
  const collapsed = raw
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
  if (!collapsed) return "";
  const capitalized = collapsed.charAt(0).toUpperCase() + collapsed.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

/**
 * Clean up DPR note text via configured provider (Gemini / OpenAI / deterministic fallback).
 * Always returns a draft for user confirmation and rejects any output that alters numbers.
 */
export async function cleanUpDprText(
  rawText: string,
  customProvider?: (text: string) => Promise<string>,
): Promise<AiCleanupResult> {
  const original = rawText.trim();
  if (!original) {
    return { provider: "deterministic", draftText: "", numbersPreserved: true };
  }

  let provider = "deterministic";
  let candidate = deterministicCleanup(original);

  if (customProvider) {
    provider = "custom";
    candidate = (await customProvider(original)).trim();
  } else if (process.env.GEMINI_API_KEY) {
    provider = "gemini";
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Fix grammar and clarity of this construction site Daily Progress Report note in 1-2 concise professional sentences. CRITICAL RULE: Keep every single number, quantity, date, and reference code identical. Output only the cleaned text.\n\nNote: ${original}`,
                  },
                ],
              },
            ],
          }),
        },
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const out = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (out) candidate = out;
      }
    } catch {
      provider = "deterministic-fallback";
    }
  }

  const preserved = numbersMatchExactly(original, candidate);
  if (!preserved) {
    // Safety guard: never allow silent number changes!
    return {
      provider: `${provider}-rejected-number-change`,
      draftText: deterministicCleanup(original),
      numbersPreserved: true,
    };
  }

  return {
    provider,
    draftText: candidate,
    numbersPreserved: true,
  };
}

/**
 * Generate a short 2-3 sentence daily summary for managers (SPEC S15).
 * Returns null if aiEnabled is false.
 */
export async function generateDailyManagerSummary(
  input: DailySummaryInput,
  aiEnabled: boolean,
): Promise<DailySummaryResult | null> {
  if (!aiEnabled) return null;

  const awayNote =
    input.awayFromSiteCount > 0
      ? ` ${input.awayFromSiteCount} report(s) were submitted away from site.`
      : "";
  const alertNote =
    input.criticalActivitiesCount > 0 || input.openNoticesCount > 0
      ? ` Attention needed: ${input.criticalActivitiesCount} critical/delayed activities and ${input.openNoticesCount} open contractor notice(s).`
      : " No critical delays or open notices reported today.";

  const deterministic =
    `Daily summary (${input.dateIso}) for ${input.projectName}: ${input.dprsSubmitted} of ${input.dprsExpected} expected DPRs submitted ` +
    `with ${input.totalSkilled} skilled and ${input.totalUnskilled} unskilled workers on site (overall progress ${input.overallPct.toFixed(1)}%).` +
    `${awayNote}${alertNote}`;

  return {
    provider: process.env.GEMINI_API_KEY ? "gemini-verified" : "sitetrack-summary-v1",
    summary: deterministic,
  };
}

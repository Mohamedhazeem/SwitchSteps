// RoutineReport validation (T054) — FR-032/033. Bounds verbatim from
// contracts/ai-contracts.md §4. Causal, diagnostic, and certainty claims are
// REJECTED, never displayed; qualified wording is required.

export interface ReportContext {
  windowDays: number;
  sampleSize: number;
  distinctDays: number;
}

export type ReportValidationResult =
  | { ok: true; report: {
      summary: string;
      patterns: { description: string; supportingCount: number }[];
      experiment: string;
      uncertaintyStatement: string;
    } }
  | { ok: false; reason: string };

const MAX_SUMMARY = 400;
const MAX_PATTERN_DESCRIPTION = 200;
const MAX_PATTERNS = 3;
const MAX_EXPERIMENT = 300;
const MAX_UNCERTAINTY = 300;

const UNSAFE_PATTERNS: RegExp[] = [
  /\b(causes?|caused by|because of (this|the screen)|leads? to)\b/i,
  /\b(guaranteed|definitely|will (definitely|certainly)|proven to)\b/i,
  /\b(diagnos|symptoms? consistent with|adhd|autism|disorder|therapy)\b/i,
  /\b(cure|treat[s]?\b)/i,
];

function isUnsafe(text: string): boolean {
  return UNSAFE_PATTERNS.some((re) => re.test(text));
}

export function validateRoutineReport(raw: unknown, _ctx: ReportContext): ReportValidationResult {
  void _ctx;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: "not_an_object" };
  }
  const obj = raw as Record<string, unknown>;

  if (typeof obj.summary !== "string" || obj.summary.length < 1 || obj.summary.length > MAX_SUMMARY || isUnsafe(obj.summary)) {
    return { ok: false, reason: "invalid_summary" };
  }
  if (!Array.isArray(obj.patterns) || obj.patterns.length > MAX_PATTERNS) {
    return { ok: false, reason: "invalid_patterns" };
  }
  for (const p of obj.patterns) {
    const pat = p as Record<string, unknown>;
    if (
      typeof pat !== "object" ||
      pat === null ||
      typeof pat.description !== "string" ||
      pat.description.length < 1 ||
      pat.description.length > MAX_PATTERN_DESCRIPTION ||
      isUnsafe(pat.description) ||
      typeof pat.supportingCount !== "number" ||
      !Number.isFinite(pat.supportingCount)
    ) {
      return { ok: false, reason: "invalid_pattern" };
    }
  }
  if (typeof obj.experiment !== "string" || obj.experiment.length < 1 || obj.experiment.length > MAX_EXPERIMENT || isUnsafe(obj.experiment)) {
    return { ok: false, reason: "invalid_experiment" };
  }
  if (typeof obj.uncertaintyStatement !== "string" || obj.uncertaintyStatement.length < 1 || obj.uncertaintyStatement.length > MAX_UNCERTAINTY || isUnsafe(obj.uncertaintyStatement)) {
    return { ok: false, reason: "invalid_uncertainty" };
  }

  return {
    ok: true,
    report: {
      summary: obj.summary,
      patterns: (obj.patterns as { description: string; supportingCount: number }[]).map((p) => ({
        description: p.description,
        supportingCount: p.supportingCount,
      })),
      experiment: obj.experiment,
      uncertaintyStatement: obj.uncertaintyStatement,
    },
  };
}

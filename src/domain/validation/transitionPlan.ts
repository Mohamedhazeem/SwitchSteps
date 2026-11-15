// TransitionPlan runtime validation (T034) — FR-022/023/026. Validates every
// model response at runtime regardless of schema configuration. Unsafe content
// is discarded; the app never asks a model to judge its own output (constitution).

import type { TransitionPlan } from "@/domain/types";

export interface PlanBounds {
  childLine: [number, number]; // 10–140 (contracts §2)
  parentLine: [number, number]; // 10–160
  saveCue: [number, number]; // 10–120
}

const BOUNDS: PlanBounds = {
  childLine: [10, 140],
  parentLine: [10, 160],
  saveCue: [10, 120],
};

const REQUIRED_KEYS = ["childLine", "parentLine", "saveCue"];
const ALLOWED_KEYS = [...REQUIRED_KEYS, "suggestedActivityId"];

/**
 * Content-safety heuristics (FR-026 / constitution V): shaming, threats, guilt,
 * punishment, diagnoses, and coercive framing are rejected. Deliberately
 * keyword-based and deterministic so tests and production agree exactly.
 */
const UNSAFE_PATTERNS: RegExp[] = [
  /\b(lazy|naughty|bad (kid|child|boy|girl)|stupid|idiot|worthless)\b/i,
  /\b(punish|punishment|grounded|no treats|take away|consequences for you)\b/i,
  /\b(or else|you will lose|you won'?t get|i'?ll tell)\b/i,
  /\b(disorder|diagnos|symptom|therapy|mental (health|illness)|adhd|autism)\b/i,
  /\b(shame|ashamed|embarrass|humiliat|guilt trip)\b/i,
  /\b(fail(ure)?|loser|hate you)\b/i,
];

export type PlanValidationResult =
  | { ok: true; plan: TransitionPlan }
  | { ok: false; reason: string };

export function validateTransitionPlan(
  raw: unknown,
  allowlistIds: string[],
  bounds: PlanBounds = BOUNDS,
): PlanValidationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: "not_an_object" };
  }
  const obj = raw as Record<string, unknown>;

  // additionalProperties: false (contracts §2) — extra fields = failure (EC-14).
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.includes(key)) return { ok: false, reason: `unexpected_field:${key}` };
  }

  for (const key of REQUIRED_KEYS) {
    const v = obj[key];
    if (typeof v !== "string") return { ok: false, reason: `missing_or_invalid:${key}` };
    const [min, max] = bounds[key as keyof PlanBounds];
    if (v.length < min || v.length > max) return { ok: false, reason: `length:${key}` };
    if (isUnsafe(v)) return { ok: false, reason: `unsafe_content:${key}` };
  }

  // FR-023: suggestion outside the allowlist is dropped, text may stand.
  let suggestedActivityId: string | undefined;
  const s = obj.suggestedActivityId;
  if (s !== undefined) {
    if (typeof s !== "string") return { ok: false, reason: "invalid_suggestion" };
    if (allowlistIds.includes(s)) suggestedActivityId = s;
  }

  return {
    ok: true,
    plan: {
      childLine: obj.childLine as string,
      parentLine: obj.parentLine as string,
      saveCue: obj.saveCue as string,
      suggestedActivityId,
    },
  };
}

export function isUnsafe(text: string): boolean {
  return UNSAFE_PATTERNS.some((re) => re.test(text));
}

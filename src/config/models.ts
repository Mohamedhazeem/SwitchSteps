// Centralized model identifiers and configurable policy defaults.
// Constitution: model identifiers are configuration, never product promises.
// Re-verify CLOUD_MODEL_ID against https://firebase.google.com/docs/ai-logic/models
// at build time AND before submission (research.md D4).
// Re-verified 2026-11-17: `gemini-3.8-flash` is a supported stable model
// (release 2026-09-02; billing not required per the Firebase AI Logic model list).

export const CLOUD_MODEL_ID = "gemini-3.8-flash";

/**
 * Slice 1: cloud model ID resolution with validation. The override
 (NEXT_PUBLIC_CLOUD_MODEL_ID) is honoured when valid and REJECTED loudly when
 malformed — never silently used or silently replaced (AGENTS.md §4).
 */
export function resolveCloudModelId(env: { NEXT_PUBLIC_CLOUD_MODEL_ID?: string } = process.env as { NEXT_PUBLIC_CLOUD_MODEL_ID?: string }): string {
  // Static fallback reference so Next.js inlines NEXT_PUBLIC_CLOUD_MODEL_ID.
  const raw = (env.NEXT_PUBLIC_CLOUD_MODEL_ID ?? process.env.NEXT_PUBLIC_CLOUD_MODEL_ID)?.trim();
  if (!raw) return CLOUD_MODEL_ID;
  if (!/^[a-z0-9][a-z0-9.-]{1,64}$/.test(raw)) {
    throw new ConfigError(
      `NEXT_PUBLIC_CLOUD_MODEL_ID "${raw}" is not a valid model identifier ` +
        `(lowercase letters, digits, dots, hyphens). Verify against ` +
        `https://firebase.google.com/docs/ai-logic/models and try again.`,
    );
  }
  return raw;
}

/** The local model is never named with a version — Chrome/AICore manages it (research D5). */
export const LOCAL_MODEL_DESCRIPTION =
  "Chrome built-in model (Gemini Nano, version determined by Chrome/AICore)" as const;


/** Controlled activity categories (data-model.md). */
import { ConfigError } from "@/config/env";

export const ACTIVITY_CATEGORIES = [
  "creative",
  "physical",
  "reading",
  "chores",
  "social",
  "quiet",
  "outdoor",
  "screens",
] as const;

/** Coarse age bands (FR-002; values recorded in data-model.md). */
export const AGE_BANDS = ["3-5", "6-8", "9-11", "12-13"] as const;

/** Tone allowlist (FR-003). */
export const TONES = ["calm", "encouraging"] as const;

export const DEFAULTS = {
  categories: ACTIVITY_CATEGORIES,
  ageBands: AGE_BANDS,
  tones: TONES,
  /** Session duration bounds and default, minutes (FR-001). */
  minDurationMinutes: 5,
  maxDurationMinutes: 120,
  defaultDurationMinutes: 30,
  /** Warning threshold before session end, minutes (FR-009). */
  minWarningThresholdMinutes: 1,
  maxWarningThresholdMinutes: 30,
  defaultWarningThresholdMinutes: 2,
  /** Bounded extension policy (FR-010). */
  maxExtensions: 2,
  maxExtensionMinutes: 15,
  /** Parent-approved alternatives count bounds (FR-004). */
  minAlternatives: 1,
  maxAlternatives: 8,
  /** Minimum-data gate for cloud routine analysis (FR-031). */
  minEligibleCompletions: 8,
  minDistinctActiveDays: 3,
  /** Routine-review reporting window options, local calendar days (clarified 2026-11-15). */
  reportingWindowOptions: [7, 14, 30] as const,
  defaultReportingWindowDays: 7 as 7 | 14 | 30,
  /** AI generation wait policy: auto-template deadline in seconds (FR-025, clarified). */
  generationAutoTemplateSeconds: 10,
  /** Difficulty categories for the transition coach (clarified 2026-11-15). */
  difficultyCategories: ["smooth", "bumpy", "unknown"] as const,
} as const;

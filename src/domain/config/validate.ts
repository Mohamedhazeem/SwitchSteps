// Configuration validation (T021) — pure; bounds are injected (application passes
// DEFAULTS from src/config/models.ts). Verbatim bounds from data-model.md:
// duration 5…120, threshold 1…30, extension policy {0–5, 1–30}, alternatives
// 1–8 with unique IDs and non-empty labels ≤40 chars (FR-001…004, EC-32/33).

import type { Activity, ParentConfiguration } from "@/domain/types";

export interface ConfigBounds {
  minDurationMinutes: number;
  maxDurationMinutes: number;
  minWarningThresholdMinutes: number;
  maxWarningThresholdMinutes: number;
  maxExtensions: number;
  maxExtensionMinutes: number;
  minAlternatives: number;
  maxAlternatives: number;
  categories: readonly string[];
  ageBands: readonly string[];
  tones: readonly string[];
}

export type ConfigIssueCode =
  | "duplicate_activity_id"
  | "invalid_label"
  | "invalid_category"
  | "invalid_duration"
  | "invalid_threshold"
  | "invalid_extension_policy"
  | "invalid_alternatives_count"
  | "invalid_tone"
  | "invalid_age_band"
  | "empty_catalog";

export type ConfigValidationResult = { ok: true } | { ok: false; errors: { code: ConfigIssueCode; field: string }[] };

const MAX_LABEL_CHARS = 40;

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function validateActivity(a: unknown, field: string, errors: { code: ConfigIssueCode; field: string }[]): void {
  const act = a as Partial<Activity>;
  if (!isNonEmptyString(act.label) || act.label.length > MAX_LABEL_CHARS) {
    errors.push({ code: "invalid_label", field });
  }
}

export function validateConfiguration(
  config: ParentConfiguration,
  bounds: ConfigBounds,
): ConfigValidationResult {
  const errors: { code: ConfigIssueCode; field: string }[] = [];

  // Activity catalog (FR-001): at least one screen activity.
  if (!Array.isArray(config.activityCatalog) || config.activityCatalog.length < 1) {
    errors.push({ code: "empty_catalog", field: "activityCatalog" });
  }
  const catalogCategories = bounds.categories as readonly string[];
  for (const a of config.activityCatalog ?? []) {
    if (!catalogCategories.includes((a as Activity).category)) {
      errors.push({ code: "invalid_category", field: "activityCatalog.category" });
    }
    validateActivity(a, "activityCatalog", errors);
  }

  // Session duration (FR-001): 5…120 minutes.
  const d = config.defaultDurationMinutes;
  if (!Number.isInteger(d) || d < bounds.minDurationMinutes || d > bounds.maxDurationMinutes) {
    errors.push({ code: "invalid_duration", field: "defaultDurationMinutes" });
  }

  // Warning threshold (FR-009 bounds): 1…30 minutes.
  const t = config.warningThresholdMinutes;
  if (!Number.isInteger(t) || t < bounds.minWarningThresholdMinutes || t > bounds.maxWarningThresholdMinutes) {
    errors.push({ code: "invalid_threshold", field: "warningThresholdMinutes" });
  }

  // Extension policy (FR-010 bounds): maxCount 0–5, maxMinutesEach 1–30.
  const ep = config.extensionPolicy;
  if (
    !ep ||
    !Number.isInteger(ep.maxCount) ||
    ep.maxCount < 0 ||
    ep.maxCount > 5 ||
    !Number.isInteger(ep.maxMinutesEach) ||
    ep.maxMinutesEach < 1 ||
    ep.maxMinutesEach > 30
  ) {
    errors.push({ code: "invalid_extension_policy", field: "extensionPolicy" });
  }

  // Approved alternatives (FR-004): 1–8; unique IDs; non-empty labels ≤40 chars.
  const alts = config.approvedAlternatives ?? [];
  if (alts.length < bounds.minAlternatives || alts.length > bounds.maxAlternatives) {
    errors.push({ code: "invalid_alternatives_count", field: "approvedAlternatives" });
  }
  const seen = new Set<string>();
  for (const a of alts) {
    if (seen.has(a.id)) errors.push({ code: "duplicate_activity_id", field: "approvedAlternatives.id" });
    seen.add(a.id);
    if (!catalogCategories.includes(a.category)) {
      errors.push({ code: "invalid_category", field: "approvedAlternatives.category" });
    }
    validateActivity(a, "approvedAlternatives", errors);
  }

  // Tone (FR-003): small fixed allowlist.
  if (!bounds.tones.includes(config.tone as string)) {
    errors.push({ code: "invalid_tone", field: "tone" });
  }

  // Optional age band (FR-002): controlled list or unset.
  if (
    config.optionalAgeBand !== undefined &&
    !(bounds.ageBands as readonly string[]).includes(config.optionalAgeBand as string)
  ) {
    errors.push({ code: "invalid_age_band", field: "optionalAgeBand" });
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

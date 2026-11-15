// T017 — Configuration validation (TDD, written before src/domain/config/validate.ts).
// Bounds quoted verbatim from data-model.md: duration 5…120, threshold 1…30,
// extension policy {0–5, 1–30}, alternatives 1–8 with unique IDs and non-empty
// labels ≤40 chars. FR-001…004, EC-32/33.
import { describe, expect, it } from "vitest";
import { validateConfiguration } from "@/domain/config/validate";
import { DEFAULTS } from "@/config/models";

const activity = (id: string, label = "Reading") => ({ id, label, category: "reading" as const, saveRelevant: true });

const valid = {
  id: "household" as const,
  activityCatalog: [activity("cur-1", "Video game")],
  defaultDurationMinutes: 30,
  warningThresholdMinutes: 2,
  extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
  tone: "calm" as const,
  approvedAlternatives: [activity("alt-1", "Lego"), activity("alt-2", "Walk")],
  cloudFallbackConsent: false,
  cloudAnalysisConsent: false,
  schemaVersion: 1,
  createdAt: "2026-11-15T10:00:00.000+01:00",
  updatedAt: "2026-11-15T10:00:00.000+01:00",
};

describe("validateConfiguration (FR-001…FR-004)", () => {
  it("accepts a fully valid configuration", () => {
    expect(validateConfiguration(valid, DEFAULTS)).toEqual({ ok: true });
  });

  it("rejects duration outside 5…120 (FR-001)", () => {
    expect(validateConfiguration({ ...valid, defaultDurationMinutes: 4 }, DEFAULTS).ok).toBe(false);
    expect(validateConfiguration({ ...valid, defaultDurationMinutes: 121 }, DEFAULTS).ok).toBe(false);
  });

  it("rejects warning threshold outside 1…30 (FR-009 bounds)", () => {
    expect(validateConfiguration({ ...valid, warningThresholdMinutes: 0 }, DEFAULTS).ok).toBe(false);
    expect(validateConfiguration({ ...valid, warningThresholdMinutes: 31 }, DEFAULTS).ok).toBe(false);
  });

  it("rejects extension policy outside {0–5, 1–30} (FR-010 bounds)", () => {
    expect(
      validateConfiguration({ ...valid, extensionPolicy: { maxCount: 6, maxMinutesEach: 15 } }, DEFAULTS).ok,
    ).toBe(false);
    expect(
      validateConfiguration({ ...valid, extensionPolicy: { maxCount: 2, maxMinutesEach: 31 } }, DEFAULTS).ok,
    ).toBe(false);
  });

  it("rejects zero approved alternatives (FR-004, EC-32 lower bound)", () => {
    expect(validateConfiguration({ ...valid, approvedAlternatives: [] }, DEFAULTS).ok).toBe(false);
  });

  it("rejects more than 8 approved alternatives (FR-004 upper bound)", () => {
    const nine = Array.from({ length: 9 }, (_, i) => activity(`alt-${i}`));
    expect(validateConfiguration({ ...valid, approvedAlternatives: nine }, DEFAULTS).ok).toBe(false);
  });

  it("accepts a single alternative (EC-32)", () => {
    expect(validateConfiguration({ ...valid, approvedAlternatives: [activity("alt-1")] }, DEFAULTS)).toEqual({ ok: true });
  });

  it("rejects duplicate activity IDs (FR-004, EC-33)", () => {
    const dup = [activity("alt-1", "Lego"), activity("alt-1", "Walk")];
    const r = validateConfiguration({ ...valid, approvedAlternatives: dup }, DEFAULTS);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors.some((e) => e.code === "duplicate_activity_id")).toBe(true);
  });

  it("rejects empty and overlong labels (FR-004: non-empty, ≤40 chars)", () => {
    expect(validateConfiguration({ ...valid, approvedAlternatives: [activity("alt-1", "")] }, DEFAULTS).ok).toBe(false);
    const long = activity("alt-1", "x".repeat(41));
    expect(validateConfiguration({ ...valid, approvedAlternatives: [long] }, DEFAULTS).ok).toBe(false);
  });

  it("rejects unknown tone / age band / category enums (FR-002/003)", () => {
    expect(validateConfiguration({ ...valid, tone: "sarcastic" as never }, DEFAULTS).ok).toBe(false);
    expect(validateConfiguration({ ...valid, optionalAgeBand: "13-99" as never }, DEFAULTS).ok).toBe(false);
    expect(
      validateConfiguration(
        { ...valid, activityCatalog: [{ ...activity("cur-1"), category: "crypto" as never }] },
        DEFAULTS,
      ).ok,
    ).toBe(false);
  });

  it("accepts unset optional age band (FR-002)", () => {
    const withoutBand = valid as unknown as Record<string, unknown>;
    delete withoutBand.optionalAgeBand;
    expect(validateConfiguration(valid, DEFAULTS)).toEqual({ ok: true });
  });
});

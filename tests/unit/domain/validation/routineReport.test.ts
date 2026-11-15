// T052 — RoutineReport validation (TDD, before src/domain/validation/routineReport.ts).
// Bounds verbatim from contracts/ai-contracts.md §4: summary ≤400, ≤3 patterns
// (description ≤200 + counts), one experiment ≤300, uncertainty statement ≤300
// required. Causal/diagnostic/certainty claims are rejected, never displayed (FR-033).
import { describe, expect, it } from "vitest";
import { validateRoutineReport } from "@/domain/validation/routineReport";

const valid = {
  summary: "Transitions this week were mostly calm. Observations are descriptive only.",
  patterns: [{ description: "Evening transitions were smoother.", supportingCount: 5 }],
  experiment: "Try a five-minute warning before save time.",
  uncertaintyStatement: "Small sample; may be associated with, not proof of, change.",
};

describe("validateRoutineReport (FR-032/033)", () => {
  it("accepts a qualified report", () => {
    expect(validateRoutineReport(valid, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(true);
  });

  it("rejects causal claims (FR-033, EC-39)", () => {
    const causal = {
      ...valid,
      summary: "Reducing screen time causes better sleep, guaranteed by the data.",
    };
    expect(validateRoutineReport(causal, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
  });

  it("rejects certainty and guaranteed-improvement framing", () => {
    const certain = { ...valid, experiment: "Do this and the behaviour will definitely improve." };
    expect(validateRoutineReport(certain, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
  });

  it("rejects diagnostic framing", () => {
    const diagnostic = { ...valid, patterns: [{ description: "Symptoms consistent with ADHD were observed.", supportingCount: 2 }] };
    expect(validateRoutineReport(diagnostic, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
  });

  it("rejects more than 3 patterns and length-bound violations (contracts §4)", () => {
    const four = {
      ...valid,
      patterns: [1, 2, 3, 4].map((i) => ({ description: `Pattern ${i}`, supportingCount: i })),
    };
    expect(validateRoutineReport(four, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
    expect(validateRoutineReport({ ...valid, summary: "x".repeat(401) }, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
    expect(validateRoutineReport({ ...valid, experiment: "x".repeat(301) }, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
    expect(
      validateRoutineReport({ ...valid, uncertaintyStatement: "" }, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok,
    ).toBe(false);
  });

  it("rejects malformed input (EC-13 family)", () => {
    expect(validateRoutineReport(null, { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
    expect(validateRoutineReport("text", { windowDays: 7, sampleSize: 9, distinctDays: 4 }).ok).toBe(false);
  });
});

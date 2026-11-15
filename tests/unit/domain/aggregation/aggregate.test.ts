// T051 — Local aggregation + minimum-data gate (TDD, before src/domain/aggregation/aggregate.ts).
// Gate: eligibleCompletedCount >= 8 && distinctActiveDays >= 3 over the selected
// window (7/14/30 local calendar days, family timezone — clarified 2026-11-15).
// Cancelled/abandoned/incomplete excluded from eligible denominators (FR-031/FR-030).
// Empty groups / zero denominators never produce NaN or misleading percentages (EC-36).
import { describe, expect, it } from "vitest";
import { aggregateForWindow, passesMinimumDataGate } from "@/domain/aggregation/aggregate";
import type { Session } from "@/domain/types";


// 2026-11-15T12:00:00Z
const NOW = Date.UTC(2026, 10, 15, 12, 0, 0);

function completedSession(dayOffset: number, hour = 10, outcome: "completed" | "cancelled" | "abandoned" = "completed"): Session {
  return {
    sessionId: `s-${dayOffset}-${hour}-${outcome}`,
    activityId: "cur-1",
    activityLabel: "Video game",
    plannedDurationMinutes: 30,
    extensionMinutes: 0,
    endTimestamp: Date.UTC(2026, 10, 15 - dayOffset, hour),
    state: outcome === "completed" ? "COMPLETED" : outcome === "cancelled" ? "CANCELLED" : "ABANDONED",
    extensionCount: 0,
    difficulty: "unknown",
    saveState: outcome === "completed" ? "saved" : "unset",
    outcome: { outcome, endedAt: Date.UTC(2026, 10, 15 - dayOffset, hour, 30) },
  };
}

describe("passesMinimumDataGate (FR-031)", () => {
  it("blocks below 8 eligible completions", () => {
    expect(passesMinimumDataGate({ eligibleCompletedCount: 7, distinctActiveDays: 5 })).toBe(false);
    expect(passesMinimumDataGate({ eligibleCompletedCount: 8, distinctActiveDays: 5 })).toBe(true);
  });

  it("blocks below 3 distinct active days (8 events on one day)", () => {
    expect(passesMinimumDataGate({ eligibleCompletedCount: 8, distinctActiveDays: 1 })).toBe(false);
    expect(passesMinimumDataGate({ eligibleCompletedCount: 8, distinctActiveDays: 3 })).toBe(true);
  });
});

describe("aggregateForWindow (FR-030)", () => {
  it("counts only eligible completions; cancelled/abandoned reported separately", () => {
    const sessions = [
      completedSession(1, 10, "completed"),
      completedSession(1, 18, "completed"),
      completedSession(2, 10, "completed"),
      completedSession(3, 10, "cancelled"),
      completedSession(4, 10, "abandoned"),
    ];
    const agg = aggregateForWindow(sessions, { windowDays: 7, now: NOW, timezone: "Europe/Berlin", utcOffsetMinutes: 60 });
    expect(agg.eligibleCompletedCount).toBe(3);
    expect(agg.countsByOutcome["completed"]).toBe(3);
    expect(agg.countsByOutcome["cancelled"]).toBe(1);
    expect(agg.countsByOutcome["abandoned"]).toBe(1);
    expect(agg.distinctActiveDays).toBe(2); // days 1 and 2 (local calendar)
  });

  it("zero sessions produce zeroed counts, never NaN (EC-36)", () => {
    const agg = aggregateForWindow([], { windowDays: 7, now: NOW, timezone: "UTC", utcOffsetMinutes: 0 });
    expect(agg.eligibleCompletedCount).toBe(0);
    expect(agg.distinctActiveDays).toBe(0);
    expect(agg.countsByOutcome["completed"] ?? 0).toBe(0);
    expect(Number.isNaN(agg.eligibleCompletedCount)).toBe(false);
    expect(agg.sampleSize).toBe(0);
  });

  it("excludes sessions outside the selected window", () => {
    const sessions = [
      completedSession(1), // inside 7-day window
      completedSession(10), // outside 7-day window
    ];
    const agg7 = aggregateForWindow(sessions, { windowDays: 7, now: NOW, timezone: "UTC", utcOffsetMinutes: 0 });
    expect(agg7.eligibleCompletedCount).toBe(1);
    const agg30 = aggregateForWindow(sessions, { windowDays: 30, now: NOW, timezone: "UTC", utcOffsetMinutes: 0 });
    expect(agg30.eligibleCompletedCount).toBe(2);
  });

  it("groups by time-of-day bucket without identifiers or free text (FR-030)", () => {
    const sessions = [
      completedSession(1, 9, "completed"), // morning
      completedSession(2, 14, "completed"), // afternoon
      completedSession(3, 20, "completed"), // evening
    ];
    const agg = aggregateForWindow(sessions, { windowDays: 7, now: NOW, timezone: "UTC", utcOffsetMinutes: 0 });
    expect(agg.countsByTimeOfDayBucket["morning"]).toBe(1);
    expect(agg.countsByTimeOfDayBucket["afternoon"]).toBe(1);
    expect(agg.countsByTimeOfDayBucket["evening"]).toBe(1);
    expect(JSON.stringify(agg)).not.toMatch(/Video game/); // labels never enter aggregates
  });

  it("handles timezone boundary consistently (FR-030, EC-36 family)", () => {
    const sessions = [completedSession(1, 23, "completed")]; // 23:00 local inside the window
    const agg = aggregateForWindow(sessions, { windowDays: 7, now: NOW, timezone: "UTC", utcOffsetMinutes: 0 });
    expect(agg.eligibleCompletedCount).toBe(1);
    expect(agg.windowStart).toBeDefined();
    expect(agg.windowEnd).toBeDefined();
  });

  it("counts save-point usage and advance-choice usage honestly", () => {
    const s1 = { ...completedSession(1), saveState: "saved" as const, selectedAlternativeId: "alt-1" };
    const s2 = { ...completedSession(2, 18, "completed"), saveState: "not_applicable" as const };
    const agg = aggregateForWindow([s1, s2], { windowDays: 7, now: NOW, timezone: "UTC", utcOffsetMinutes: 0 });
    expect(agg.savePointUsageCount).toBe(1);
    expect(agg.advanceChoiceUsageCount).toBe(1);
  });
});

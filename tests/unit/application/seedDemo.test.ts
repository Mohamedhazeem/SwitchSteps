// Slice 11 — demo hardening: the demo household must pass the routine-review
// minimum-data gate (>=8 completions across >=3 distinct days) and seed a
// usable active session. The seed use case replaces local data explicitly.
import { describe, expect, it } from "vitest";
import { DEMO_CONFIG, demoHistory } from "@/config/demoHousehold";
import { aggregateForWindow, passesMinimumDataGate } from "@/domain/aggregation/aggregate";
import { seedDemoHousehold } from "@/application/seedDemo";
import { createInMemoryRepositories } from "@/adapters/storage/memory";
import { systemClock } from "@/adapters/platform/clock";

const NOW = new Date("2026-11-16T12:00:00.000Z").getTime();

describe("demo household (Slice 11 demo hardening)", () => {
  it("seeds ten completed transitions across at least three distinct days", () => {
    const sessions = demoHistory(NOW);
    expect(sessions).toHaveLength(10);
    const days = new Set(sessions.map((s) => new Date(s.endTimestamp).toISOString().slice(0, 10)));
    expect(days.size).toBeGreaterThanOrEqual(3);
    expect(
      sessions.every((s) => s.outcome?.outcome === "completed" || s.outcome?.outcome === "extended_completed"),
    ).toBe(true);
  });

  it("passes the routine-review minimum-data gate for the default 7-day window", () => {
    const summary = aggregateForWindow(demoHistory(NOW), {
      windowDays: 7,
      now: NOW,
      timezone: "UTC",
      utcOffsetMinutes: 0,
    });
    expect(summary.eligibleCompletedCount).toBeGreaterThanOrEqual(8);
    expect(summary.distinctActiveDays).toBeGreaterThanOrEqual(3);
    expect(passesMinimumDataGate(summary)).toBe(true);
  });

  it("demo config enables both separate consents and has approved alternatives", () => {
    expect(DEMO_CONFIG.cloudFallbackConsent).toBe(true);
    expect(DEMO_CONFIG.cloudAnalysisConsent).toBe(true);
    expect(DEMO_CONFIG.approvedAlternatives.length).toBeGreaterThanOrEqual(1);
  });
});

describe("seedDemoHousehold (Slice 11)", () => {
  it("loads config, one active session, and ten completed transitions", async () => {
    const repos = createInMemoryRepositories();
    let n = 0;
    const result = await seedDemoHousehold({ repos, clock: systemClock(), newId: () => `id-${++n}` });

    expect(result.historyCount).toBe(10);
    expect(await repos.config.load()).not.toBeNull();
    expect(await repos.sessions.active()).not.toBeNull();

    const history = await repos.sessions.history();
    expect(history.filter((s) => s.outcome)).toHaveLength(10);
  });

  it("replaces prior local data (explicit demo reset)", async () => {
    const repos = createInMemoryRepositories();
    // Pre-existing junk the demo must clear.
    await repos.sessions.save({
      sessionId: "junk",
      activityId: "x",
      activityLabel: "Old",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: NOW,
      state: "ACTIVE",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "unset",
    });

    await seedDemoHousehold({ repos, clock: systemClock(), newId: () => "seeded" });

    const history = await repos.sessions.history();
    expect(history.some((s) => s.sessionId === "junk")).toBe(false);
  });
});
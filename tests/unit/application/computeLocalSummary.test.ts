// T069 — category enrichment of aggregates (contracts §3 fields populated).
import { describe, expect, it } from "vitest";
import { computeLocalSummary } from "@/application/requestRoutineReview";
import { createInMemoryRepositories } from "@/adapters/storage/memory";
import { systemClock } from "@/adapters/platform/clock";
import { FirebaseCloudAnalyst } from "@/adapters/ai/cloudAnalyst";
import type { Session } from "@/domain/types";

const DAY = 24 * 60 * 60_000;
const now = Date.now();

function session(activityId: string, altId?: string, dayOffset = 1, seq = 0): Session {
  return {
    sessionId: `s-${activityId}-${dayOffset}-${altId ?? "none"}-${seq}`,
    activityId,
    activityLabel: "hidden-label-never-enters-aggregates",
    plannedDurationMinutes: 30,
    extensionMinutes: 0,
    endTimestamp: now - dayOffset * DAY,
    state: "COMPLETED",
    extensionCount: 0,
    difficulty: "unknown",
    saveState: "saved",
    selectedAlternativeId: altId,
    outcome: { outcome: "completed", endedAt: now - dayOffset * DAY + 5 * 60_000 },
  };
}

describe("computeLocalSummary category enrichment (T069, FR-030)", () => {
  it("populates countsByCurrentActivityCategory / NextActivityCategory from the catalog", async () => {
    const repos = createInMemoryRepositories();
    await repos.config.save({
      id: "household",
      activityCatalog: [{ id: "cur-1", label: "secret-label", category: "creative", saveRelevant: true }],
      defaultDurationMinutes: 30,
      warningThresholdMinutes: 2,
      extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
      tone: "calm",
      approvedAlternatives: [
        { id: "alt-1", label: "secret-alt", category: "reading", saveRelevant: false },
        { id: "alt-2", label: "secret-alt-2", category: "outdoor", saveRelevant: false },
      ],
      cloudFallbackConsent: false,
      cloudAnalysisConsent: true,
      schemaVersion: 1,
      createdAt: "x",
      updatedAt: "x",
    });
    await repos.sessions.save(session("cur-1", "alt-1", 1));
    await repos.sessions.save(session("cur-1", "alt-2", 2));
    await repos.sessions.save(session("cur-1", "alt-1", 3));

    const summary = await computeLocalSummary(
      { repos, clock: systemClock(), newId: () => "id", analyst: new FirebaseCloudAnalyst() },
      7,
    );

    expect(summary.countsByCurrentActivityCategory["creative"]).toBe(3);
    expect(summary.countsByNextActivityCategory["reading"]).toBe(2);
    expect(summary.countsByNextActivityCategory["outdoor"]).toBe(1);
    // Identifier-free guarantee (FR-030): no labels or IDs anywhere.
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toMatch(/secret|cur-1|alt-1/);
  });

  it("passes the gate at exactly 8 eligible completions across 3 days", async () => {
    const repos = createInMemoryRepositories();
    await repos.config.save({
      id: "household",
      activityCatalog: [{ id: "cur-1", label: "x", category: "creative", saveRelevant: true }],
      defaultDurationMinutes: 30,
      warningThresholdMinutes: 2,
      extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
      tone: "calm",
      approvedAlternatives: [{ id: "alt-1", label: "y", category: "reading", saveRelevant: false }],
      cloudFallbackConsent: false,
      cloudAnalysisConsent: true,
      schemaVersion: 1,
      createdAt: "x",
      updatedAt: "x",
    });
    for (let i = 0; i < 8; i++) await repos.sessions.save(session("cur-1", "alt-1", i % 3, i));
    const summary = await computeLocalSummary(
      { repos, clock: systemClock(), newId: () => "id", analyst: new FirebaseCloudAnalyst() },
      7,
    );
    expect(summary.eligibleCompletedCount).toBe(8);
    expect(summary.distinctActiveDays).toBe(3);
  });
});

describe("aggregates cache (T096: schema version + sample counts stored)", () => {
  it("caches the computed summary keyed by window", async () => {
    const repos = createInMemoryRepositories();
    await repos.config.save({
      id: "household",
      activityCatalog: [{ id: "cur-1", label: "x", category: "creative", saveRelevant: true }],
      defaultDurationMinutes: 30,
      warningThresholdMinutes: 2,
      extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
      tone: "calm",
      approvedAlternatives: [{ id: "alt-1", label: "y", category: "reading", saveRelevant: false }],
      cloudFallbackConsent: false,
      cloudAnalysisConsent: true,
      schemaVersion: 1,
      createdAt: "x",
      updatedAt: "x",
    });
    for (let i = 0; i < 9; i++) await repos.sessions.save(session("cur-1", "alt-1", i % 3, i));
    const summary = await computeLocalSummary(
      { repos, clock: systemClock(), newId: () => "id", analyst: new FirebaseCloudAnalyst() },
      7,
    );
    const cached = await repos.aggregates.latest(7);
    expect(cached).not.toBeNull();
    expect(cached?.schemaVersion).toBe(1);
    expect(cached?.sampleSize).toBe(summary.sampleSize);
    expect(await repos.aggregates.latest(14)).toBeNull(); // other windows cached separately
  });
});

// Slice 1 edge tests — sign-out while the report screen is open / cloud save
// failure: the local mirror survives, cloudPersisted is honest, no fabricated
// success (FR-041, EC-38, FR-047).
import { describe, expect, it } from "vitest";
import { requestRoutineReview, type ReviewDeps } from "@/application/requestRoutineReview";
import { createInMemoryRepositories } from "@/adapters/storage/memory";
import { systemClock } from "@/adapters/platform/clock";
import type { AggregatedSummary, RoutineReport } from "@/domain/types";

function analyst(ok: boolean, calls: { n: number }): import("@/domain/ports").RoutineAnalyst {
  return {
    analyze: async () => {
      calls.n++;
      if (!ok) throw new Error("cloud unavailable");
      const report: RoutineReport = {
        reportId: "", requestId: "", summary: "Neutral qualified summary.",
        patterns: [{ description: "Calm evenings.", supportingCount: 5 }],
        experiment: "Worth trying a longer warning.", windowDays: 7, sampleSize: 9,
        distinctDays: 4, uncertaintyStatement: "Descriptive only.", provenance: "ai_report", createdAt: 1,
      };
      return report;
    },
  };
}

const DAY = 24 * 60 * 60_000;

/** Seed 10 eligible completions across 4 distinct local days so the gate passes. */
async function seedGatePassingHistory(repos: ReturnType<typeof createInMemoryRepositories>) {
  const now = Date.now();
  for (let i = 0; i < 10; i++) {
    const day = i % 4;
    await repos.sessions.save({
      sessionId: `seed-${i}`,
      activityId: "cur-1",
      activityLabel: "Video game",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: now - day * DAY,
      state: "COMPLETED",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "saved",
      selectedAlternativeId: "alt-1",
      outcome: { outcome: "completed", endedAt: now - day * DAY + 5 * 60_000 },
    });
  }
}

async function makeDeps(analystImpl: import("@/domain/ports").RoutineAnalyst, available: () => boolean, saves: string[]): Promise<ReviewDeps> {
  const repos = createInMemoryRepositories();
  await repos.config.save({
    id: "household",
    activityCatalog: [{ id: "cur-1", label: "Video game", category: "creative", saveRelevant: true }],
    defaultDurationMinutes: 30,
    warningThresholdMinutes: 2,
    extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
    tone: "calm",
    approvedAlternatives: [{ id: "alt-1", label: "Lego", category: "creative", saveRelevant: false }],
    cloudFallbackConsent: false,
    cloudAnalysisConsent: true, // separate consent enabled (FR-029)
    schemaVersion: 1,
    createdAt: "x",
    updatedAt: "x",
  });
  await seedGatePassingHistory(repos);
  const originalSave = repos.reports.save.bind(repos.reports);
  repos.reports.save = async (r: RoutineReport) => {
    saves.push(r.reportId || "local-mirror");
    await originalSave(r);
  };
  return {
    repos,
    clock: systemClock(),
    newId: () => `id-${saves.length}-${Math.random().toString(36).slice(2)}`,
    analyst: analystImpl,
    cloudReports: {
      available,
      save: async (r: RoutineReport) => { saves.push(`cloud:${r.reportId}`); },
      list: async () => [],
      deleteAll: async () => undefined,
    },
  };
}

function makeSummary(): AggregatedSummary {
  return {
    windowDays: 7, windowStart: "2026-11-09", windowEnd: "2026-11-15", timezone: "UTC",
    eligibleCompletedCount: 10, distinctActiveDays: 4, countsByOutcome: { completed: 10 },
    countsByCurrentActivityCategory: {}, countsByNextActivityCategory: {},
    countsByTimeOfDayBucket: {}, savePointUsageCount: 5, advanceChoiceUsageCount: 6,
    sampleSize: 10, schemaVersion: 1,
  };
}

describe("cloud report persistence honesty (Slice 1, EC-38)", () => {
  it("persists to cloud when signed in and reports cloudPersisted=true", async () => {
    const saves: string[] = [];
    const deps = await makeDeps(analyst(true, { n: 0 }), () => true, saves);
    const r = await requestRoutineReview(deps, { windowDays: 7 });
    expect(r.ok).toBe(true);
    expect(r.ok && r.cloudPersisted).toBe(true);
    expect(saves.some((s) => s.startsWith("cloud:"))).toBe(true);
  });

  it("keeps the local mirror and reports cloudPersisted=false when the cloud save fails (EC-38)", async () => {
    const saves: string[] = [];
    const deps = await makeDeps(analyst(true, { n: 0 }), () => true, saves);
    // Override cloud save to throw (e.g., permission denied / signed-out mid-flight).
    deps.cloudReports!.save = async () => {
      throw new Error("permission denied");
    };
    const r = await requestRoutineReview(deps, { windowDays: 7 });
    expect(r.ok).toBe(true);
    expect(r.ok && r.cloudPersisted).toBe(false);
    expect(await deps.repos.reports.list()).toHaveLength(1); // local mirror survives
  });

  it("skips cloud persistence entirely after sign-out (available() false, FR-047)", async () => {
    const saves: string[] = [];
    const deps = await makeDeps(analyst(true, { n: 0 }), () => false, saves);
    const r = await requestRoutineReview(deps, { windowDays: 7 });
    expect(r.ok).toBe(true);
    expect(r.ok && r.cloudPersisted).toBe(false);
    expect(saves.some((s) => s.startsWith("cloud:"))).toBe(false);
  });

  it("never fabricates a report when the analyst fails (FR-034)", async () => {
    const saves: string[] = [];
    const calls = { n: 0 };
    const deps = await makeDeps(analyst(false, calls), () => true, saves);
    const r = await requestRoutineReview(deps, { windowDays: 7 });
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.localSummary).toBeDefined();
    expect(await deps.repos.reports.list()).toHaveLength(0);
  });
});

describe("Slice 8 edges (T098/T099)", () => {
  it("consent revoked mid-flight: analyst result kept locally, cloud save skipped (EC-40/EC-42)", async () => {
    const saves: string[] = [];
    const deps = await makeDeps(analyst(true, { n: 0 }), () => true, saves);
    // Revoke the consent while the cloud request is in flight (inside analyze,
    // which completes BEFORE the use case re-checks consent prior to its write).
    const analystImpl = deps.analyst;
    deps.analyst = {
      analyze: async (payload, signal) => {
        await deps.repos.config.save({
          ...((await deps.repos.config.load())!),
          cloudAnalysisConsent: false,
          updatedAt: "revoked-mid-flight",
        });
        return analystImpl.analyze(payload, signal);
      },
    };
    const r = await requestRoutineReview(deps, { windowDays: 7 });
    // The AI report itself is legitimately returned (request was consented when sent),
    // but the cloud write must have been skipped after mid-flight revocation.
    expect(r.ok).toBe(true);
    expect(r.ok && r.cloudPersisted).toBe(false);
    expect(saves.some((s) => s.startsWith("cloud:"))).toBe(false);
    expect((await deps.repos.config.load())?.cloudAnalysisConsent).toBe(false);
  });

  it("aggregate payload is size-bounded and identifier-free (contracts §3)", async () => {
    const { toAggregatePayload } = await import("@/domain/ports");
    const summary = makeSummary();
    const payload = toAggregatePayload(summary);
    const serialized = JSON.stringify(payload);
    expect(serialized.length).toBeLessThanOrEqual(8 * 1024); // contracts §3 bound
    expect(serialized).not.toMatch(/Video game|Lego|cur-1|alt-1|2026-11-15T/); // aggregates only
  });
});

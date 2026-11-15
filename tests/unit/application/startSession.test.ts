// Slice 2 edge tests — zero/negative duration rejected at session start (TDD,
// before the guard in src/application/startSession.ts); config carries the bounds.
import { beforeEach, describe, expect, it } from "vitest";
import { startSession } from "@/application/startSession";
import { createInMemoryRepositories } from "@/adapters/storage/memory";
import { systemClock } from "@/adapters/platform/clock";
import type { ParentConfiguration } from "@/domain/types";

const config: ParentConfiguration = {
  id: "household",
  activityCatalog: [{ id: "cur-1", label: "Video game", category: "creative", saveRelevant: true }],
  defaultDurationMinutes: 30,
  warningThresholdMinutes: 2,
  extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
  tone: "calm",
  approvedAlternatives: [{ id: "alt-1", label: "Lego", category: "creative", saveRelevant: false }],
  cloudFallbackConsent: false,
  cloudAnalysisConsent: false,
  schemaVersion: 1,
  createdAt: "x",
  updatedAt: "x",
};

let repos: ReturnType<typeof createInMemoryRepositories>;

beforeEach(async () => {
  repos = createInMemoryRepositories();
  await repos.config.save(config);
});

const deps = () => ({ repos, clock: systemClock(), newId: () => "id" });

describe("startSession duration guard (Slice 2: zero/negative duration)", () => {
  it.each([0, -5, 4, 121, 2.5])("rejects duration %i with invalid_duration", async (bad) => {
    const r = await startSession(deps(), config, { activityId: "cur-1", durationMinutes: bad });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toBe("invalid_duration");
    expect(await repos.sessions.active()).toBeNull(); // nothing persisted (FR-008)
  });

  it("accepts bounds 5 and 120 and persists a future end timestamp", async () => {
    for (const duration of [5, 120]) {
      const r = await startSession(deps(), config, { activityId: "cur-1", durationMinutes: duration });
      expect(r.ok).toBe(true);
      expect(r.ok && r.session.endTimestamp).toBeGreaterThan(systemClock().now());
      await repos.sessions.deleteAll();
    }
  });

  it("rejects an unknown activity id (allowlist/catalog validation)", async () => {
    const r = await startSession(deps(), config, { activityId: "not-in-catalog" });
    expect(!r.ok && r.reason).toBe("activity_not_found");
  });
});

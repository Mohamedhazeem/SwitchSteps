// Slice 3 edge tests — storage failures surface as visible typed errors, never
// unhandled rejections or silent data loss (EC-28/29; FR-037).
import { describe, expect, it } from "vitest";
import { dispatchTransition } from "@/application/sessionLifecycle";
import { startSession } from "@/application/startSession";
import { createInMemoryRepositories, } from "@/adapters/storage/memory";
import type { Clock, Repositories } from "@/domain/ports";
import { systemClock } from "@/adapters/platform/clock";

const clock: Clock = systemClock();

async function seededRepos(): Promise<Repositories> {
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
    cloudAnalysisConsent: false,
    schemaVersion: 1,
    createdAt: "x",
    updatedAt: "x",
  });
  return repos;
}

function quotaError(): Error & { name: string } {
  return Object.assign(new Error("quota exceeded"), { name: "QuotaExceededError" });
}

describe("storage-write failures surface as visible typed errors (EC-28/29)", () => {
  it("startSession returns storage_failed when the claim write throws", async () => {
    const repos = await seededRepos();
    repos.sessions.claimActive = async () => {
      throw quotaError();
    };
    const r = await startSession({ repos, clock, newId: () => "id" }, (await repos.config.load())!, {
      activityId: "cur-1",
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toBe("storage_failed:QuotaExceededError");
  });

  it("dispatchTransition returns storage_failed when the session save throws", async () => {
    const repos = await seededRepos();
    await repos.sessions.save({
      sessionId: "s1",
      activityId: "cur-1",
      activityLabel: "Video game",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: clock.now() + 20 * 60_000,
      state: "ACTIVE",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "unset",
    });
    repos.sessions.save = async () => {
      throw quotaError();
    };
    const r = await dispatchTransition({ repos, clock, newId: () => "id" }, {
      sessionId: "s1",
      action: { type: "SESSION_CANCELLED" },
      idempotencyKey: "k1",
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason.startsWith("storage_failed:")).toBe(true);
  });

  it("returns storage_failed when the event append throws (partial-write guard)", async () => {
    const repos = await seededRepos();
    await repos.sessions.save({
      sessionId: "s2",
      activityId: "cur-1",
      activityLabel: "Video game",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: clock.now() + 20 * 60_000,
      state: "ACTIVE",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "unset",
    });
    repos.sessions.append = async () => {
      throw quotaError();
    };
    const r = await dispatchTransition({ repos, clock, newId: () => "id" }, {
      sessionId: "s2",
      action: { type: "SESSION_CANCELLED" },
      idempotencyKey: "k2",
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason.startsWith("storage_failed:")).toBe(true);
  });

  it("normal dispatches still succeed when storage is healthy (regression guard)", async () => {
    const repos = await seededRepos();
    const started = await startSession({ repos, clock, newId: () => "id" }, (await repos.config.load())!, {
      activityId: "cur-1",
    });
    expect(started.ok).toBe(true);
    const r = await dispatchTransition({ repos, clock, newId: () => "id" }, {
      sessionId: started.ok ? started.session.sessionId : "x",
      action: { type: "SESSION_CANCELLED" },
      idempotencyKey: "k3",
    });
    expect(r.ok).toBe(true);
  });
});

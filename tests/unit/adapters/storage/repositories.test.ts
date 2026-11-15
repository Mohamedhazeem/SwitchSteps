// T018 — Repository round-trips (TDD, written before src/adapters/storage/repositories.ts).
// Runs against BOTH the IndexedDB-backed and in-memory implementations
// (FR-036/039/040; SC-007; EC-28…31).
import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "@/adapters/storage/db";
import { createIndexedDbRepositories } from "@/adapters/storage/repositories";
import { createInMemoryRepositories } from "@/adapters/storage/memory";
import type { Repositories } from "@/domain/ports";
import type { ParentConfiguration, Session } from "@/domain/types";

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    sessionId: "sess-1",
    activityId: "cur-1",
    activityLabel: "Video game",
    plannedDurationMinutes: 30,
    extensionMinutes: 0,
    endTimestamp: Date.UTC(2026, 10, 15, 12, 30),
    state: "ACTIVE",
    extensionCount: 0,
    difficulty: "unknown",
    saveState: "unset",
    ...overrides,
  };
}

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
  createdAt: "2026-11-15T10:00:00.000+01:00",
  updatedAt: "2026-11-15T10:00:00.000+01:00",
};

const event = {
  eventId: "evt-1",
  sessionId: "sess-1",
  idempotencyKey: "idem-1",
  at: 1,
  schemaVersion: 1,
  type: "SESSION_STARTED" as const,
};

describe.each([
  ["indexeddb", async () => createIndexedDbRepositories(await openDatabase(`rr-${crypto.randomUUID()}`))],
  ["in-memory", async () => createInMemoryRepositories()],
])("repositories (%s) — FR-036/039/040", (label, make) => {
  let repos: Repositories;

  beforeEach(async () => {
    repos = await make();
    await repos.config.save(config);
  });

  it("round-trips configuration (FR-006)", async () => {
    expect(await repos.config.load()).toMatchObject({ id: "household", tone: "calm" });
  });

  it("persists and reloads an active session (FR-039, SC-007)", async () => {
    await repos.sessions.save(makeSession());
    expect(await repos.sessions.active()).toMatchObject({ sessionId: "sess-1", state: "ACTIVE" });
  });

  it("returns null when no active session exists (FR-039)", async () => {
    expect(await repos.sessions.active()).toBeNull();
    await repos.sessions.save(makeSession({ state: "COMPLETED", outcome: { outcome: "completed", endedAt: 1 } }));
    expect(await repos.sessions.active()).toBeNull();
  });

  it("overwrites sessions idempotently by sessionId (FR-038)", async () => {
    await repos.sessions.save(makeSession());
    await repos.sessions.save(makeSession({ extensionCount: 1 }));
    const all = await repos.sessions.history();
    expect(all).toHaveLength(1);
    expect(all[0]?.extensionCount).toBe(1);
  });

  it("appends events idempotently by idempotencyKey (FR-038, EC-24)", async () => {
    expect(await repos.sessions.append(event)).toBe("stored");
    expect(await repos.sessions.append({ ...event, eventId: "evt-2" })).toBe("duplicate");
    expect(await repos.sessions.append({ ...event, eventId: "evt-3", idempotencyKey: "idem-2" })).toBe("stored");
  });

  it("lists history including terminal sessions with neutral outcomes (FR-016)", async () => {
    await repos.sessions.save(makeSession({ state: "COMPLETED", outcome: { outcome: "completed", endedAt: 2 } }));
    const history = await repos.sessions.history();
    expect(history).toHaveLength(1);
    expect(history[0]?.outcome?.outcome).toBe("completed");
  });

  it("exports a versioned, re-importable JSON document (FR-040)", async () => {
    await repos.sessions.save(makeSession());
    await repos.sessions.append(event);
    const file = await repos.sessions.export();
    expect(file.format).toBe("switchsteps-export");
    expect(file.version).toBe(1);
    expect(file.household?.id).toBe("household");
    expect(file.sessions).toHaveLength(1);
    expect(file.events).toHaveLength(1);
    // Re-importable: parse back into typed objects.
    const roundTrip = JSON.parse(JSON.stringify(file)) as typeof file;
    expect(roundTrip.sessions[0]?.sessionId).toBe("sess-1");
  });

  it("deletes all local records after confirmation (FR-040)", async () => {
    await repos.sessions.save(makeSession());
    await repos.sessions.append(event);
    await repos.sessions.deleteAll();
    expect(await repos.sessions.history()).toHaveLength(0);
    expect(await repos.sessions.active()).toBeNull();
    expect(await repos.config.load()).toBeNull();
  });
});

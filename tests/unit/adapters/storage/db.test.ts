// T012 — IndexedDB adapter mechanics (TDD: written before src/adapters/storage/db.ts).
// Stores per data-model.md; unique idempotency index; quarantine on corrupt records.
import { beforeEach, describe, expect, it } from "vitest";
import { IDB_VERSION, openDatabase, putEvent, quarantineRecord, type SwitchStepsDB } from "@/adapters/storage/db";

const baseEvent = {
  eventId: "evt-1",
  sessionId: "sess-1",
  idempotencyKey: "idem-1",
  at: 1_000,
  schemaVersion: 1,
  type: "SESSION_STARTED" as const,
};

let db: SwitchStepsDB;

beforeEach(async () => {
  db = await openDatabase(`switchsteps-test-${crypto.randomUUID()}`);
});

describe("IndexedDB schema (FR-036/037)", () => {
  it("creates all stores at version 1", () => {
    const names = [...db.objectStoreNames].sort();
    expect(names).toEqual(
      ["aggregates", "config", "events", "pendingReviewRequests", "quarantine", "reports", "sessions"].sort(),
    );
    expect(IDB_VERSION).toBe(1);
  });

  it("round-trips a session record", async () => {
    const session = {
      sessionId: "sess-1",
      activityId: "a1",
      activityLabel: "Video game",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: 5_000,
      state: "ACTIVE" as const,
      extensionCount: 0,
      difficulty: "unknown" as const,
      saveState: "unset" as const,
    };
    await db.put("sessions", session);
    const loaded = await db.get("sessions", "sess-1");
    expect(loaded).toMatchObject({ sessionId: "sess-1", state: "ACTIVE" });
  });
});

describe("idempotent event writes (FR-038)", () => {
  it("stores an event once and reports duplicates", async () => {
    const first = await putEvent(db, baseEvent);
    expect(first).toBe("stored");

    const duplicate = await putEvent(db, { ...baseEvent, eventId: "evt-other" });
    expect(duplicate).toBe("duplicate");

    const all = (await db.getAll("events")) as unknown[];
    expect(all).toHaveLength(1);
    expect((all[0] as { eventId: string }).eventId).toBe("evt-1");
  });

  it("stores distinct idempotency keys independently", async () => {
    await putEvent(db, baseEvent);
    const second = await putEvent(db, { ...baseEvent, eventId: "evt-2", idempotencyKey: "idem-2" });
    expect(second).toBe("stored");
    expect(await db.getAll("events")).toHaveLength(2);
  });
});

describe("corrupt record quarantine (FR-037, EC-31)", () => {
  it("quarantines records that fail validation instead of crashing", async () => {
    // Bypass typing to simulate a partially written record: valid keyPath
    // property (sessionId) but missing every other required field.
    await db.put("sessions", { sessionId: "corrupt-1" } as unknown as never);

    const { record, quarantined } = await quarantineRecord(db, "sessions", "corrupt-1", (raw) => {
      if (typeof raw !== "object" || raw === null || !("endTimestamp" in (raw as object))) {
        throw new Error("missing endTimestamp");
      }
      return raw as { sessionId: string };
    });

    expect(quarantined).toBe(true);
    expect(record).toBeNull();
    const quarantinedRows = await db.getAll("quarantine");
    expect(quarantinedRows).toHaveLength(1);
    expect((quarantinedRows[0] as { store: string; reason: string }).store).toBe("sessions");
  });

  it("returns the record untouched when validation passes", async () => {
    await db.put("sessions", {
      sessionId: "sess-ok",
      activityId: "a",
      activityLabel: "l",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: 1,
      state: "ACTIVE",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "unset",
    });
    const { record, quarantined } = await quarantineRecord(db, "sessions", "sess-ok", (raw) => raw as { sessionId: string });
    expect(quarantined).toBe(false);
    expect(record?.sessionId).toBe("sess-ok");
  });
});

describe("claimActiveSession (T070, FR-039/EC-26)", () => {
  it("claims when no active session exists, then conflicts for a second claim", async () => {
    const db1 = await openDatabase(`claim-${crypto.randomUUID()}`);
    const session = {
      sessionId: "s1",
      activityId: "a",
      activityLabel: "l",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: Date.now() + 60_000,
      state: "ACTIVE",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "unset",
    };
    const { claimActiveSession } = await import("@/adapters/storage/db");
    await expect(claimActiveSession(db1, session)).resolves.toBe("claimed");
    await expect(claimActiveSession(db1, { ...session, sessionId: "s2" })).resolves.toBe("conflict");
  });

  it("claims freely when the only existing session is terminal", async () => {
    const db2 = await openDatabase(`claim-t-${crypto.randomUUID()}`);
    const terminal = {
      sessionId: "done",
      activityId: "a",
      activityLabel: "l",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: Date.now() - 60_000,
      state: "COMPLETED",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "saved",
      outcome: { outcome: "completed", endedAt: 1 },
    };
    const { claimActiveSession } = await import("@/adapters/storage/db");
    await expect(claimActiveSession(db2, terminal)).resolves.toBe("claimed");
    await expect(claimActiveSession(db2, { ...terminal, sessionId: "next" })).resolves.toBe("claimed");
  });
});

// IndexedDB repositories (T022) — ConfigRepository / SessionRepository per
// contracts/ports.md. In-memory equivalents (T018 dual-run) live in memory.ts.
// Corrupt records are quarantined, never destroyed (FR-037).

import type { SwitchStepsDB } from "./db";
import { claimActiveSession, openDatabase, putEvent, quarantineRecord } from "./db";
import { serializeExport } from "./exporter";
import type { ExportFile, ParentConfiguration, Session, TransitionEvent } from "@/domain/types";
import { systemClock } from "@/adapters/platform/clock";
import { toLocalIsoWithOffset } from "@/domain/ports";
import type { Clock, Repositories } from "@/domain/ports";

export const TERMINAL: readonly Session["state"][] = ["COMPLETED", "CANCELLED", "ABANDONED"];

function isValidSession(raw: unknown): Session {
  const s = raw as Session;
  if (!s || typeof s.sessionId !== "string") throw new Error("missing sessionId");
  if (typeof s.endTimestamp !== "number") throw new Error("missing endTimestamp");
  if (typeof s.state !== "string") throw new Error("missing state");
  return s;
}

function isValidConfig(raw: unknown): ParentConfiguration {
  const c = raw as ParentConfiguration;
  if (!c || c.id !== "household") throw new Error("missing household config");
  if (!Array.isArray(c.approvedAlternatives)) throw new Error("missing approvedAlternatives");
  return c;
}

function sessionValidator(raw: unknown): Session {
  // Sessions are terminal-agnostic rows; validate minimal structural integrity.
  return isValidSession(raw);
}

export function createIndexedDbRepositories(db: SwitchStepsDB, clock = systemClock()): Repositories {
  return {
    aggregates: {
      save: (a) => db.put("aggregates", a).then(() => undefined),
      latest: async (windowDays) =>
        ((await db.get("aggregates", windowDays)) as import("@/domain/types").AggregatedSummary | undefined) ?? null,
      deleteAll: () => db.clear("aggregates"),
    },
    reports: {
      save: (r) => db.put("reports", r).then(() => undefined),
      list: async () => (await db.getAll("reports")) as unknown as import("@/domain/types").RoutineReport[],
      deleteAll: () => db.clear("reports"),
    },
    pendingRequests: {
      find: async (windowDays) =>
        ((await db.getAll("pendingReviewRequests")).find(
          (p) => (p as import("@/domain/types").PendingReviewRequest).windowDays === windowDays,
        ) as import("@/domain/types").PendingReviewRequest | undefined) ?? null,
      put: (p) => db.put("pendingReviewRequests", p).then(() => undefined),
    },
    config: {
      load: async () => {
        const { record } = await quarantineRecord<ParentConfiguration>(db, "config", "household", isValidConfig);
        return record;
      },
      save: (c) => db.put("config", c).then(() => undefined),
    },
    sessions: {
      active: async () => {
        // A household has at most one active session (FR-039, EC-26 enforced at
        // the use-case layer); scan non-terminal candidates via the state index.
        const states = ["CONFIGURED", "ACTIVE", "WARNING_DUE", "SAVE_POINT_PENDING", "PROGRESS_CONFIRMED", "ALTERNATIVE_SELECTION"];
        for (const state of states) {
          const keys = await db.getAllFromIndex("sessions", "state", state);
          for (const key of keys as { sessionId: string }[]) {
            const { record } = await quarantineRecord<Session>(db, "sessions", key.sessionId, sessionValidator);
            if (record && !TERMINAL.includes(record.state)) return record;
          }
        }
        return null;
      },
      save: (s) => db.put("sessions", s).then(() => undefined),
      claimActive: (s) => claimActiveSession(db, s),
      append: (e) => putEvent(db, e),
      history: async () => {
        const rows = (await db.getAll("sessions")) as unknown[];
        const valid: Session[] = [];
        for (const raw of rows) {
          const { record } = await quarantineRecord<Session>(db, "sessions", (raw as Session).sessionId, sessionValidator);
          if (record) valid.push(record);
        }
        return valid.sort((a, b) => b.endTimestamp - a.endTimestamp);
      },
      export: async (): Promise<ExportFile> =>
        serializeExport({
          config: await loadConfig(db),
          sessions: (await db.getAll("sessions")) as unknown as Session[],
          events: (await db.getAll("events")) as unknown as TransitionEvent[],
          exportedAt: toLocalIsoWithOffset(clock),
          timezone: clock.timezone(),
        }),
      deleteAll: async () => {
        for (const store of ["config", "sessions", "events", "aggregates", "reports", "pendingReviewRequests"] as const) {
          await db.clear(store);
        }
      },
    },
  };
}

async function loadConfig(db: SwitchStepsDB): Promise<ParentConfiguration | null> {
  const { record } = await quarantineRecord<ParentConfiguration>(db, "config", "household", isValidConfig);
  return record;
}

export async function defaultRepositories(clock?: Clock): Promise<Repositories> {
  return createIndexedDbRepositories(await openDatabase(), clock);
}

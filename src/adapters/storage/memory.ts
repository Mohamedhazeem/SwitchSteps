// In-memory repositories (T012/T018 dual-run) — same contract as the IndexedDB
// implementations; used by tests and as a deterministic double.

import type { ExportFile, ParentConfiguration, Session, TransitionEvent } from "@/domain/types";
import type { Repositories } from "@/domain/ports";

const TERMINAL: readonly Session["state"][] = ["COMPLETED", "CANCELLED", "ABANDONED"];

export function createInMemoryRepositories(now = new Date().toISOString()): Repositories {
  let config: ParentConfiguration | null = null;
  const sessions = new Map<string, Session>();
  const events: TransitionEvent[] = [];
  const idempotencyKeys = new Set<string>();

  const aggregates = new Map<number, import("@/domain/types").AggregatedSummary>();
  const reports: import("@/domain/types").RoutineReport[] = [];
  const pendingRequests = new Map<number, import("@/domain/types").PendingReviewRequest>();

  return {
    aggregates: {
      save: async (a) => {
        aggregates.set(a.windowDays, a);
      },
      latest: async (windowDays) => aggregates.get(windowDays) ?? null,
      deleteAll: async () => {
        aggregates.clear();
      },
    },
    reports: {
      save: async (r) => {
        const i = reports.findIndex((x) => x.reportId === r.reportId);
        if (i >= 0) reports[i] = r;
        else reports.push(r);
      },
      list: async () => [...reports],
      deleteAll: async () => {
        reports.length = 0;
      },
    },
    pendingRequests: {
      find: async (windowDays) => pendingRequests.get(windowDays) ?? null,
      put: async (p) => {
        pendingRequests.set(p.windowDays, p);
      },
    },
    config: {
      load: async () => config,
      save: async (c: ParentConfiguration) => {
        config = c;
      },
    },
    sessions: {
      active: async () => {
        for (const s of sessions.values()) {
          if (!TERMINAL.includes(s.state)) return s;
        }
        return null;
      },
      save: async (s: Session) => {
        sessions.set(s.sessionId, s);
      },
      claimActive: async (s: Session) => {
        for (const existing of sessions.values()) {
          if (!TERMINAL.includes(existing.state)) return "conflict";
        }
        sessions.set(s.sessionId, s);
        return "claimed";
      },
      append: async (e: TransitionEvent) => {
        if (idempotencyKeys.has(e.idempotencyKey)) return "duplicate";
        idempotencyKeys.add(e.idempotencyKey);
        events.push(e);
        return "stored";
      },
      history: async () => [...sessions.values()].sort((a, b) => b.endTimestamp - a.endTimestamp),
      export: async (): Promise<ExportFile> => ({
        format: "switchsteps-export",
        version: 1,
        exportedAt: now,
        timezone: "UTC",
        household: config,
        sessions: [...sessions.values()],
        events: [...events],
      }),
      deleteAll: async () => {
        config = null;
        sessions.clear();
        events.length = 0;
        idempotencyKeys.clear();
      },
    },
  };
}

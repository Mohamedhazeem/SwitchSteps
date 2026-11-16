// Demo seeding (T111/T112) — loads the preconfigured demo household into local
// storage so the 30-second demo needs no live typing. This is an explicit demo
// tool: it REPLACES this browser's local SwitchSteps data (never any cloud
// account) with the demo config, one active session (~2 minutes left, so the
// warning/save-point step is immediately demoable), and ten completed
// transitions across five distinct days (routine-review gate passes).

import { DEMO_CONFIG, demoHistory } from "@/config/demoHousehold";
import type { Session } from "@/domain/types";
import type { SessionDeps } from "./sessionDeps";

/** One ACTIVE session with ~2 minutes remaining (warning threshold crossed). */
export function demoActiveSession(now: number, newId: () => string): Session {
  const activity = DEMO_CONFIG.activityCatalog[0]!;
  return {
    sessionId: newId(),
    activityId: activity.id,
    activityLabel: activity.label,
    plannedDurationMinutes: DEMO_CONFIG.defaultDurationMinutes,
    extensionMinutes: 0,
    endTimestamp: now + 2 * 60_000,
    state: "ACTIVE",
    extensionCount: 0,
    difficulty: "unknown",
    saveState: "unset",
  };
}

export interface SeedDemoResult {
  activeSessionId: string;
  historyCount: number;
}

/** Replace local data with the demo household and return a small summary. */
export async function seedDemoHousehold(deps: SessionDeps): Promise<SeedDemoResult> {
  const now = deps.clock.now();

  // Explicit demo reset: clear this browser's local stores first (config,
  // sessions, events, aggregates, reports, pending requests). No cloud call.
  await deps.repos.sessions.deleteAll();
  await deps.repos.config.save(DEMO_CONFIG);

  const active = demoActiveSession(now, deps.newId);
  await deps.repos.sessions.save(active);

  const history = demoHistory(now);
  for (const session of history) await deps.repos.sessions.save(session);

  return { activeSessionId: active.sessionId, historyCount: history.length };
}
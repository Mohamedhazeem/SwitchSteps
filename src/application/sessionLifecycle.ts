// Use cases: session lifecycle events (T023) — FR-010…019; EC-18/19/24/26.
import { transition, type WorkflowEvent } from "@/domain/session/transition";
import { computeRemainingMs, isWarningDue } from "@/domain/time/countdown";
import type { Session } from "@/domain/types";
import type { DispatchResult, SessionDeps } from "./sessionDeps";

export async function getSession(deps: SessionDeps, sessionId: string): Promise<Session | null> {
  const active = await deps.repos.sessions.active();
  if (active?.sessionId === sessionId) return active;
  const history = await deps.repos.sessions.history();
  return history.find((s) => s.sessionId === sessionId) ?? null;
}

export function shouldTransitionToWarning(session: Session, warningThresholdMinutes: number, now: number): boolean {
  return session.state === "ACTIVE" && isWarningDue(computeRemainingMs(session.endTimestamp, now), warningThresholdMinutes);
}

/**
 * Dispatch one workflow event through the FSM and persist the result. The UI
 * supplies an idempotency key per user action so duplicate clicks (EC-24) are
 * no-ops at the storage layer (FR-038) and the FSM rejects illegal moves.
 */
export type WorkflowEventWithoutAt = WorkflowEvent extends infer T ? (T extends { at: number } ? Omit<T, "at"> : never) : never;

export async function dispatchTransition(
  deps: SessionDeps,
  input: { sessionId: string; action: WorkflowEventWithoutAt; idempotencyKey: string },
): Promise<DispatchResult> {
  const session = await getSession(deps, input.sessionId);
  if (!session) return { ok: false, reason: "session_not_found" };

  // Duplicate completion clicks become honest no-ops (EC-24).
  if (input.action.type === "TRANSITION_COMPLETED" && session.state === "COMPLETED") {
    return { ok: false, reason: "terminal_immutable", duplicate: true };
  }

  const config = await deps.repos.config.load();
  if (!config) return { ok: false, reason: "config_missing" };

  const catalogActivity = [...config.activityCatalog, ...config.approvedAlternatives].find(
    (a) => a.id === session.activityId,
  );
  const ctx = {
    activitySaveRelevant: catalogActivity?.saveRelevant ?? false,
    extensionPolicy: config.extensionPolicy,
    extensionCount: session.extensionCount,
    allowlistIds: config.approvedAlternatives.map((a) => a.id),
    selectedAlternativeId: session.selectedAlternativeId,
  };

  const action = { ...input.action, at: deps.clock.now() } as WorkflowEvent;
  const result = transition(session.state, action, ctx);
  if (!result.ok) return { ok: false, reason: result.reason };

  const updated = applyEventToSession(session, action, result.state);
  const events = result.events.map(
    (payload): import("@/domain/types").TransitionEvent => ({
      ...payload,
      eventId: deps.newId(),
      sessionId: session.sessionId,
      idempotencyKey: `${input.idempotencyKey}:${payload.type}:${result.path.join(">")}`,
      schemaVersion: 1,
    }),
  );

  try {
    await deps.repos.sessions.save(updated);
    for (const e of events) await deps.repos.sessions.append(e);
    return { ok: true, session: updated, events };
  } catch (err) {
    // EC-28/29: quota exceeded, storage disabled, interrupted write — the FSM
    // decision is intact but persistence failed; surface a visible typed error.
    return {
      ok: false,
      reason: `storage_failed:${err instanceof Error ? err.name || err.message : String(err)}`,
    };
  }
}

function applyEventToSession(session: Session, action: WorkflowEvent, nextState: import("@/domain/types").SessionState): Session {
  let s = { ...session, state: nextState };
  switch (action.type) {
    case "EXTENSION_REQUESTED":
      s = {
        ...s,
        extensionCount: s.extensionCount + 1,
        extensionMinutes: s.extensionMinutes + action.minutes,
        endTimestamp: s.endTimestamp + action.minutes * 60_000,
      };
      break;
    case "SAVE_CONFIRMED":
      s = { ...s, saveState: action.state };
      break;
    case "SAVE_NOT_POSSIBLE_ACK":
      s = { ...s, saveState: "not_possible" };
      break;
    case "ALTERNATIVE_SELECTED":
      s = { ...s, selectedAlternativeId: action.activityId };
      break;
    case "TRANSITION_COMPLETED":
      s = {
        ...s,
        outcome: {
          outcome: s.extensionCount > 0 ? "extended_completed" : "completed",
          endedAt: action.at,
        },
        confirmedNextActivityStartedAt: action.at,
      };
      break;
    case "SESSION_CANCELLED":
      s = { ...s, outcome: { outcome: "cancelled", endedAt: action.at } };
      break;
    case "SESSION_ABANDONED":
      s = { ...s, outcome: { outcome: "abandoned", endedAt: action.at } };
      break;
    default:
      break;
  }
  return s;
}

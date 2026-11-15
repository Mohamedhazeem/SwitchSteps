// Use case: start a session (T023) — FR-008; single-active-session protection (FR-039, EC-26).
import { DEFAULTS } from "@/config/models";
import { transition } from "@/domain/session/transition";
import type { ParentConfiguration, Session, TransitionEvent } from "@/domain/types";
import type { DispatchResult, SessionDeps } from "./sessionDeps";

function buildContext(session: Session, config: ParentConfiguration) {
  const catalogActivity = [...config.activityCatalog, ...config.approvedAlternatives].find(
    (a) => a.id === session.activityId,
  );
  return {
    activitySaveRelevant: catalogActivity?.saveRelevant ?? false,
    extensionPolicy: config.extensionPolicy,
    extensionCount: session.extensionCount,
    allowlistIds: config.approvedAlternatives.map((a) => a.id),
    selectedAlternativeId: session.selectedAlternativeId,
  };
}

export async function startSession(
  deps: SessionDeps,
  config: ParentConfiguration,
  input: { activityId: string; durationMinutes?: number; warningThresholdMinutes?: number },
): Promise<DispatchResult> {
  const existing = await deps.repos.sessions.active();
  if (existing) return { ok: false, reason: "active_session_exists" };

  const activity = config.activityCatalog.find((a) => a.id === input.activityId);
  if (!activity) return { ok: false, reason: "activity_not_found" };

  // Slice 2 edge: zero/negative/non-integer/out-of-bounds durations are rejected
  // before anything is persisted (bounds from config, data-model.md 5…120).
  const duration = input.durationMinutes ?? config.defaultDurationMinutes;
  if (!Number.isInteger(duration) || duration < DEFAULTS.minDurationMinutes || duration > DEFAULTS.maxDurationMinutes) {
    return { ok: false, reason: "invalid_duration" };
  }
  const now = deps.clock.now();
  const sessionId = deps.newId();

  let session: Session = {
    sessionId,
    activityId: activity.id,
    activityLabel: activity.label,
    plannedDurationMinutes: duration,
    extensionMinutes: 0,
    endTimestamp: now + duration * 60_000,
    state: "CONFIGURED",
    extensionCount: 0,
    difficulty: "unknown",
    saveState: "unset",
  };

  const result = transition(session.state, { type: "SESSION_STARTED", at: now }, buildContext(session, config));
  if (!result.ok) return { ok: false, reason: result.reason };
  session = { ...session, state: result.state };

  const events: TransitionEvent[] = result.events.map((payload) => ({
    eventId: deps.newId(),
    sessionId,
    idempotencyKey: deps.newId(),
    at: payload.at,
    schemaVersion: 1,
    type: payload.type,
  } as TransitionEvent));

  // Atomic claim: a concurrent tab starting at the same moment resolves to a
  // single session; the loser reports active_session_exists (FR-039, EC-26).
  // Storage failures (quota exceeded, disabled — EC-28/29) surface as visible
  // typed errors, never unhandled rejections or silent loss.
  try {
    const claim = await deps.repos.sessions.claimActive(session);
    if (claim === "conflict") return { ok: false, reason: "active_session_exists" };
    for (const e of events) await deps.repos.sessions.append(e);
    return { ok: true, session, events };
  } catch (err) {
    return { ok: false, reason: `storage_failed:${err instanceof Error ? err.name || err.message : String(err)}` };
  }
}

export { buildContext };

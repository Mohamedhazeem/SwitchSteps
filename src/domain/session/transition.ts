// Session state machine (T019) — pure, table-driven, no I/O (constitution III/VII).
// Spec §State Model is the source of truth. Terminal states are immutable (FR-015);
// completion requires an explicit confirmation after a recorded selection (FR-013);
// EXTENDED and SAVE_NOT_POSSIBLE are transitional records, never terminal outcomes.
// The clarified rule (2026-11-15): WARNING_DUE is triggered by crossing the warning
// threshold and immediately advances to SAVE_POINT_PENDING (save-relevant activities)
// or ALTERNATIVE_SELECTION (not applicable) — the countdown keeps running in the UI.

import type { Difficulty, ExtensionPolicy, SaveState, SessionState } from "@/domain/types";

export interface SessionContext {
  /** Whether the current activity category prompts a save point (FR-011). */
  activitySaveRelevant: boolean;
  extensionPolicy: ExtensionPolicy;
  /** Current extension count for limit checks (FR-010). */
  extensionCount: number;
  /** Parent-approved alternative IDs (FR-004). */
  allowlistIds: string[];
  /** Recorded selection, required before completion (FR-013). */
  selectedAlternativeId?: string;
}

export type WorkflowEvent =
  | { type: "SESSION_STARTED"; at: number }
  | { type: "WARNING_DUE"; at: number }
  | { type: "EXTENSION_REQUESTED"; at: number; minutes: number }
  | { type: "SAVE_CONFIRMED"; at: number; state: Exclude<SaveState, "not_possible" | "unset"> }
  | { type: "SAVE_NOT_POSSIBLE_ACK"; at: number }
  | { type: "ALTERNATIVE_SELECTED"; at: number; activityId: string }
  | { type: "TRANSITION_COMPLETED"; at: number }
  | { type: "SESSION_CANCELLED"; at: number }
  | { type: "SESSION_ABANDONED"; at: number };

export type WorkflowEventType = WorkflowEvent["type"];

export type IllegalTransitionReason =
  | "terminal_immutable"
  | "invalid_event_for_state"
  | "extension_limit_reached"
  | "extension_minutes_exceeded"
  | "activity_not_in_allowlist"
  | "completion_without_selection";

export type WorkflowEventPayload = WorkflowEvent;

export type TransitionResult =
  | {
      ok: true;
      /** Final state after processing (may differ from the trigger state for auto-advances). */
      state: SessionState;
      /** Every state entered, including transitional records like EXTENDED / SAVE_NOT_POSSIBLE. */
      path: SessionState[];
      events: WorkflowEventPayload[];
    }
  | { ok: false; reason: IllegalTransitionReason };

const TERMINAL_STATES: readonly SessionState[] = ["COMPLETED", "CANCELLED", "ABANDONED"];
const ACTIVE_LIKE: readonly SessionState[] = [
  "ACTIVE",
  "WARNING_DUE",
  "SAVE_POINT_PENDING",
  "PROGRESS_CONFIRMED",
  "ALTERNATIVE_SELECTION",
];

function ok(state: SessionState, path: SessionState[], events: WorkflowEventPayload[]): TransitionResult {
  return { ok: true, state, path, events };
}

function reject(reason: IllegalTransitionReason): TransitionResult {
  return { ok: false, reason };
}

export function transition(state: SessionState, event: WorkflowEvent, ctx: SessionContext): TransitionResult {
  if (TERMINAL_STATES.includes(state)) return reject("terminal_immutable");

  switch (event.type) {
    case "SESSION_STARTED":
      return state === "CONFIGURED" ? ok("ACTIVE", ["ACTIVE"], [{ type: "SESSION_STARTED", at: event.at }]) : reject("invalid_event_for_state");

    case "WARNING_DUE": {
      if (state !== "ACTIVE") return reject("invalid_event_for_state");
      // Clarified rule: threshold crossing immediately opens the next step.
      return ctx.activitySaveRelevant
        ? ok("SAVE_POINT_PENDING", ["WARNING_DUE", "SAVE_POINT_PENDING"], [{ type: "WARNING_DUE", at: event.at }])
        : ok("ALTERNATIVE_SELECTION", ["WARNING_DUE", "ALTERNATIVE_SELECTION"], [{ type: "WARNING_DUE", at: event.at }]);
    }

    case "EXTENSION_REQUESTED": {
      if (state !== "ACTIVE" && state !== "WARNING_DUE") return reject("invalid_event_for_state");
      if (ctx.extensionCount >= ctx.extensionPolicy.maxCount) return reject("extension_limit_reached");
      if (event.minutes < 1 || event.minutes > ctx.extensionPolicy.maxMinutesEach) {
        return reject("extension_minutes_exceeded");
      }
      return ok("ACTIVE", ["EXTENDED", "ACTIVE"], [
        { type: "EXTENSION_REQUESTED", at: event.at, minutes: event.minutes },
      ]);
    }

    case "SAVE_CONFIRMED": {
      if (state !== "SAVE_POINT_PENDING") return reject("invalid_event_for_state");
      return ok("ALTERNATIVE_SELECTION", ["PROGRESS_CONFIRMED", "ALTERNATIVE_SELECTION"], [
        { type: "SAVE_CONFIRMED", at: event.at, state: event.state },
      ]);
    }

    case "SAVE_NOT_POSSIBLE_ACK": {
      if (state !== "SAVE_POINT_PENDING") return reject("invalid_event_for_state");
      return ok("ALTERNATIVE_SELECTION", ["SAVE_NOT_POSSIBLE", "PROGRESS_CONFIRMED", "ALTERNATIVE_SELECTION"], [
        { type: "SAVE_NOT_POSSIBLE_ACK", at: event.at },
      ]);
    }

    case "ALTERNATIVE_SELECTED": {
      if (state !== "ALTERNATIVE_SELECTION") return reject("invalid_event_for_state");
      if (!ctx.allowlistIds.includes(event.activityId)) return reject("activity_not_in_allowlist");
      // Selection is recorded; it is not completion (FR-013). Self-loop keeps
      // the state in ALTERNATIVE_SELECTION until the explicit confirmation.
      return ok("ALTERNATIVE_SELECTION", ["ALTERNATIVE_SELECTION"], [
        { type: "ALTERNATIVE_SELECTED", at: event.at, activityId: event.activityId },
      ]);
    }

    case "TRANSITION_COMPLETED": {
      if (state !== "ALTERNATIVE_SELECTION") return reject("invalid_event_for_state");
      if (!ctx.selectedAlternativeId) return reject("completion_without_selection");
      return ok("COMPLETED", ["COMPLETED"], [{ type: "TRANSITION_COMPLETED", at: event.at }]);
    }

    case "SESSION_CANCELLED":
      return ACTIVE_LIKE.includes(state)
        ? ok("CANCELLED", ["CANCELLED"], [{ type: "SESSION_CANCELLED", at: event.at }])
        : reject("invalid_event_for_state");

    case "SESSION_ABANDONED":
      return ACTIVE_LIKE.includes(state)
        ? ok("ABANDONED", ["ABANDONED"], [{ type: "SESSION_ABANDONED", at: event.at }])
        : reject("invalid_event_for_state");
  }
}

export function isTerminalState(state: SessionState): boolean {
  return TERMINAL_STATES.includes(state);
}

/** Outcome label per data-model.md — extensions before completion are recorded honestly. */
export function outcomeFor(extensionCount: number): "completed" | "extended_completed" {
  return extensionCount > 0 ? "extended_completed" : "completed";
}

export type DifficultyHint = Difficulty;

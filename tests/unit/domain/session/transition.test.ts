// T015 — Session state machine (TDD, written before src/domain/session/transition.ts).
// Spec §State Model is the source of truth; the clarified rule (2026-11-15) holds:
// the save-point step is triggered by crossing the warning threshold, not countdown expiry.
import { describe, expect, it } from "vitest";
import { transition, type SessionContext } from "@/domain/session/transition";

const ctx: SessionContext = {
  activitySaveRelevant: true,
  extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
  extensionCount: 0,
  allowlistIds: ["alt-1", "alt-2", "alt-3"],
};

describe("legal transitions (spec §State Model)", () => {
  it("CONFIGURED + SESSION_STARTED → ACTIVE", () => {
    const r = transition("CONFIGURED", { type: "SESSION_STARTED", at: 1000 }, ctx);
    expect(r).toMatchObject({ ok: true, state: "ACTIVE", path: ["ACTIVE"] });
    expect(r.ok && r.events[0]?.type).toBe("SESSION_STARTED");
  });

  it("ACTIVE + WARNING_DUE → SAVE_POINT_PENDING for save-relevant activities (threshold-crossing trigger)", () => {
    const r = transition("ACTIVE", { type: "WARNING_DUE", at: 2000 }, ctx);
    expect(r).toMatchObject({ ok: true, state: "SAVE_POINT_PENDING" });
    expect(r.ok && r.path).toEqual(["WARNING_DUE", "SAVE_POINT_PENDING"]);
    expect(r.ok && r.events[0]?.type).toBe("WARNING_DUE");
  });

  it("ACTIVE + WARNING_DUE → ALTERNATIVE_SELECTION when save not applicable (FR-011)", () => {
    const r = transition("ACTIVE", { type: "WARNING_DUE", at: 2000 }, { ...ctx, activitySaveRelevant: false });
    expect(r).toMatchObject({ ok: true, state: "ALTERNATIVE_SELECTION" });
  });

  it("SAVE_POINT_PENDING + SAVE_CONFIRMED → PROGRESS_CONFIRMED → ALTERNATIVE_SELECTION", () => {
    const r = transition("SAVE_POINT_PENDING", { type: "SAVE_CONFIRMED", at: 3000, state: "saved" }, ctx);
    expect(r).toMatchObject({ ok: true, state: "ALTERNATIVE_SELECTION" });
    expect(r.ok && r.path).toEqual(["PROGRESS_CONFIRMED", "ALTERNATIVE_SELECTION"]);
  });

  it("SAVE_POINT_PENDING + SAVE_NOT_POSSIBLE_ACK → SAVE_NOT_POSSIBLE → PROGRESS_CONFIRMED (FR-011)", () => {
    const r = transition("SAVE_POINT_PENDING", { type: "SAVE_NOT_POSSIBLE_ACK", at: 3000 }, ctx);
    expect(r).toMatchObject({ ok: true, state: "ALTERNATIVE_SELECTION" });
    expect(r.ok && r.path).toEqual(["SAVE_NOT_POSSIBLE", "PROGRESS_CONFIRMED", "ALTERNATIVE_SELECTION"]);
    expect(r.ok && r.events[0]?.type).toBe("SAVE_NOT_POSSIBLE_ACK");
  });

  it("ALTERNATIVE_SELECTION + ALTERNATIVE_SELECTED (allowlisted) records the choice without completing", () => {
    const r = transition("ALTERNATIVE_SELECTION", { type: "ALTERNATIVE_SELECTED", at: 4000, activityId: "alt-2" }, ctx);
    expect(r).toMatchObject({ ok: true, state: "ALTERNATIVE_SELECTION" });
    expect(r.ok && r.events[0]?.type).toBe("ALTERNATIVE_SELECTED");
  });

  it("ALTERNATIVE_SELECTION + TRANSITION_COMPLETED (selection present) → COMPLETED with neutral outcome", () => {
    const withSelection: SessionContext = { ...ctx, selectedAlternativeId: "alt-1" };
    const r = transition("ALTERNATIVE_SELECTION", { type: "TRANSITION_COMPLETED", at: 5000 }, withSelection);
    expect(r).toMatchObject({ ok: true, state: "COMPLETED" });
    expect(r.ok && r.events[0]?.type).toBe("TRANSITION_COMPLETED");
  });

  it("extension records EXTENDED then returns to ACTIVE (FR-010)", () => {
    const r = transition("ACTIVE", { type: "EXTENSION_REQUESTED", at: 1500, minutes: 10 }, ctx);
    expect(r).toMatchObject({ ok: true, state: "ACTIVE" });
    expect(r.ok && r.path).toEqual(["EXTENDED", "ACTIVE"]);
  });

  it("SESSION_CANCELLED from any non-terminal state → CANCELLED", () => {
    for (const state of ["ACTIVE", "WARNING_DUE", "SAVE_POINT_PENDING", "PROGRESS_CONFIRMED", "ALTERNATIVE_SELECTION"] as const) {
      const r = transition(state, { type: "SESSION_CANCELLED", at: 100 }, ctx);
      expect(r).toMatchObject({ ok: true, state: "CANCELLED" });
    }
  });

  it("SESSION_ABANDONED from any non-terminal state → ABANDONED", () => {
    for (const state of ["ACTIVE", "WARNING_DUE", "SAVE_POINT_PENDING", "ALTERNATIVE_SELECTION"] as const) {
      const r = transition(state, { type: "SESSION_ABANDONED", at: 100 }, ctx);
      expect(r).toMatchObject({ ok: true, state: "ABANDONED" });
    }
  });
});

describe("illegal transitions are rejected with typed reasons", () => {
  const terminal = ["COMPLETED", "CANCELLED", "ABANDONED"] as const;

  it("terminal states are immutable (FR-015)", () => {
    for (const state of terminal) {
      const r = transition(state, { type: "SESSION_CANCELLED", at: 1 }, ctx);
      expect(r).toMatchObject({ ok: false, reason: "terminal_immutable" });
    }
  });

  it("duplicate completion is rejected, never a second outcome (FR-038, EC-24)", () => {
    const r = transition("COMPLETED", { type: "TRANSITION_COMPLETED", at: 1 }, ctx);
    expect(r).toMatchObject({ ok: false, reason: "terminal_immutable" });
  });

  it("completion without a recorded selection is illegal (FR-013)", () => {
    const r = transition("ALTERNATIVE_SELECTION", { type: "TRANSITION_COMPLETED", at: 1 }, ctx);
    expect(r).toMatchObject({ ok: false, reason: "completion_without_selection" });
  });

  it("suggested/selected activity outside the allowlist is rejected (FR-004/EC-33)", () => {
    const r = transition("ALTERNATIVE_SELECTION", { type: "ALTERNATIVE_SELECTED", at: 1, activityId: "not-allowed" }, ctx);
    expect(r).toMatchObject({ ok: false, reason: "activity_not_in_allowlist" });
  });

  it("extension beyond the configured limit is rejected (FR-010, EC-19)", () => {
    const r = transition("ACTIVE", { type: "EXTENSION_REQUESTED", at: 1, minutes: 5 }, { ...ctx, extensionCount: 2 });
    expect(r).toMatchObject({ ok: false, reason: "extension_limit_reached" });
  });

  it("extension beyond the per-extension minute cap is rejected (FR-010)", () => {
    const r = transition("ACTIVE", { type: "EXTENSION_REQUESTED", at: 1, minutes: 20 }, ctx);
    expect(r).toMatchObject({ ok: false, reason: "extension_minutes_exceeded" });
  });

  it("SAVE_CONFIRMED is illegal outside SAVE_POINT_PENDING (EC-34 guard)", () => {
    const r = transition("ACTIVE", { type: "SAVE_CONFIRMED", at: 1, state: "saved" }, ctx);
    expect(r).toMatchObject({ ok: false, reason: "invalid_event_for_state" });
  });

  it("CONFIGURED cannot be re-entered or double-started (FR-013 family)", () => {
    const r = transition("ACTIVE", { type: "SESSION_STARTED", at: 1 }, ctx);
    expect(r).toMatchObject({ ok: false, reason: "invalid_event_for_state" });
  });
});

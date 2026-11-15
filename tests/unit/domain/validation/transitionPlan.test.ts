// T031 — TransitionPlan runtime validation (TDD, before src/domain/validation/transitionPlan.ts).
// Bounds verbatim from contracts/ai-contracts.md §2: childLine 10–140, parentLine
// 10–160, saveCue 10–120; additionalProperties forbidden; allowlist check; content safety.
import { describe, expect, it } from "vitest";
import { validateTransitionPlan } from "@/domain/validation/transitionPlan";

const valid = {
  childLine: "Time to pause the screen. What is next?",
  parentLine: "Invite a calm stop, then offer the approved choices.",
  saveCue: "Take a moment to save progress now — no rush.",
};

const allowlist = ["alt-1", "alt-2"];

describe("validateTransitionPlan (FR-022/023/026)", () => {
  it("accepts a valid plan without a suggestion", () => {
    const r = validateTransitionPlan(valid, allowlist);
    expect(r.ok).toBe(true);
    expect(r.ok && r.plan.suggestedActivityId).toBeUndefined();
  });

  it("accepts a valid plan with an allowlisted suggestion (FR-023)", () => {
    const r = validateTransitionPlan({ ...valid, suggestedActivityId: "alt-1" }, allowlist);
    expect(r.ok).toBe(true);
    expect(r.ok && r.plan.suggestedActivityId).toBe("alt-1");
  });

  it("drops a suggestion outside the allowlist but keeps the text (FR-023)", () => {
    const r = validateTransitionPlan({ ...valid, suggestedActivityId: "rogue-id" }, allowlist);
    expect(r.ok).toBe(true);
    expect(r.ok && r.plan.suggestedActivityId).toBeUndefined();
  });

  it("rejects malformed / non-object input (EC-13)", () => {
    expect(validateTransitionPlan(null, allowlist).ok).toBe(false);
    expect(validateTransitionPlan("json", allowlist).ok).toBe(false);
    expect(validateTransitionPlan([], allowlist).ok).toBe(false);
  });

  it("rejects missing required fields (EC-14)", () => {
    expect(validateTransitionPlan({ childLine: valid.childLine, parentLine: valid.parentLine }, allowlist).ok).toBe(false);
  });

  it("rejects length-bound violations (contracts §2)", () => {
    expect(validateTransitionPlan({ ...valid, childLine: "short" }, allowlist).ok).toBe(false); // <10
    expect(validateTransitionPlan({ ...valid, childLine: "x".repeat(141) }, allowlist).ok).toBe(false); // >140
    expect(validateTransitionPlan({ ...valid, parentLine: "x".repeat(161) }, allowlist).ok).toBe(false);
    expect(validateTransitionPlan({ ...valid, saveCue: "x".repeat(121) }, allowlist).ok).toBe(false);
  });

  it("rejects extra properties (additionalProperties: false, EC-14)", () => {
    expect(validateTransitionPlan({ ...valid, score: 99 }, allowlist).ok).toBe(false);
  });

  it("rejects shaming / threatening / punitive / clinical wording (FR-026)", () => {
    const unsafe = [
      { ...valid, childLine: "You are being lazy and naughty for playing too much." },
      { ...valid, childLine: "If you do not stop now, you will lose everything tomorrow." },
      { ...valid, childLine: "This behaviour shows a clear attention disorder pattern." },
      { ...valid, saveCue: "Punish the delay by removing the next treat entirely." },
    ];
    for (const plan of unsafe) {
      expect(validateTransitionPlan(plan, allowlist).ok).toBe(false);
    }
  });
});

// T033 — Prompt builder (TDD, before src/prompts/transitionPrompt.ts).
// FR-020: single-turn, controlled fields only — no names, history, free text, media.
import { describe, expect, it } from "vitest";
import { buildTransitionPrompt, TRANSITION_PROMPT_VERSION } from "@/prompts/transitionPrompt";

const base = {
  currentActivity: { id: "cur-1", label: "Video game", category: "creative" },
  difficulty: "unknown" as const,
  progressState: "needs_save_point" as const,
  minutesRemaining: 2,
  allowedNextActivities: [
    { id: "alt-1", label: "Lego time" },
    { id: "alt-2", label: "Story book" },
  ],
  tone: "calm" as const,
};

describe("buildTransitionPrompt (FR-020)", () => {
  it("emits exactly the controlled fields from contracts §1", () => {
    const prompt = buildTransitionPrompt(base);
    expect(prompt).toContain("Video game");
    expect(prompt).toContain("needs_save_point");
    expect(prompt).toContain("2");
    expect(prompt).toContain("Lego time");
    expect(prompt).toContain("calm");
    expect(prompt).toContain("unknown");
  });

  it("is a single-turn, self-contained prompt", () => {
    const prompt = buildTransitionPrompt(base);
    expect(prompt).not.toMatch(/\b(conversation|history|previously|chat|multi-turn|earlier)\b/i);
    expect(typeof prompt).toBe("string");
    expect(prompt.length).toBeLessThan(2000); // bounded input
  });

  it("omits the age band entirely when unset (FR-002)", () => {
    expect(buildTransitionPrompt(base)).not.toContain("Age band");
    const withBand = buildTransitionPrompt({ ...base, ageBand: "6-8" });
    expect(withBand).toContain("6-8");
  });

  it("carries the difficulty category (clarified 2026-11-15)", () => {
    expect(buildTransitionPrompt({ ...base, difficulty: "bumpy" })).toContain("bumpy");
  });

  it("has a stable version for prompt governance", () => {
    expect(TRANSITION_PROMPT_VERSION).toBe(1);
  });
});

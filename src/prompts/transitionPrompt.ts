// Prompt builder (T036) — single-turn, controlled fields only (FR-020).
// Contracts §1 is the source of truth. Versioned for prompt governance
// (constitution: prompts and schemas live in source control as data).

import type { TransitionPlanRequest } from "@/adapters/ai/planner";

export const TRANSITION_PROMPT_VERSION = 1;

/**
 * Build the one-shot transition-coach prompt. Contains exactly the controlled
 * fields: optional age band, current activity, transition difficulty, save
 * state, app-computed minutes remaining, allowed next activities, tone.
 */
export function buildTransitionPrompt(r: TransitionPlanRequest): string {
  const lines: string[] = [
    "You are the SwitchSteps transition coach. Generate a short, calm, family-friendly transition plan.",
    "Return JSON only, matching this shape:",
    '{"childLine": string (10-140 chars, for the child), "parentLine": string (10-160 chars, for the parent), "saveCue": string (10-120 chars), "suggestedActivityId": string (optional, must be one of the allowed ids)}',
    "Rules: no shaming, threats, guilt, punishment, or diagnoses; keep it short; the suggestion is optional and never changes the app state.",
    "",
    "Transition context:",
    `- Current activity: ${r.currentActivity.label} (category: ${r.currentActivity.category ?? "unknown"})`,
    `- Transition difficulty: ${r.difficulty}`,
    `- Save state: ${r.progressState}`,
    `- Minutes remaining: ${r.minutesRemaining}`,
    `- Tone: ${r.tone}`,
    `- Allowed next activities: ${r.allowedNextActivities.map((a) => `${a.label} (id: ${a.id})`).join("; ")}`,
    `- Allowed ids: [${r.allowedNextActivities.map((a) => a.id).join(", ")}]`,
  ];
  if (r.ageBand !== undefined) {
    lines.push(`- Age band: ${r.ageBand}`);
  }
  return lines.join("\n");
}

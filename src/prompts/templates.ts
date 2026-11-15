// Deterministic template pack (T024) — a safe, parent-approved template MUST
// always be available for every transition category and tone (FR-025).
// Child-safe copy rules (FR-026/constitution V): calm, short, non-shaming,
// no threats, no guilt, no punishment framing.

import type { TransitionPlan } from "@/domain/types";

export type TemplateCategory = "default" | "creative" | "reading" | "physical" | "chores" | "social" | "quiet" | "outdoor";

interface TemplateCopy {
  childLine: string;
  parentLine: string;
  saveCue: string;
}

const PACK: Record<TemplateCategory, Record<"calm" | "encouraging", TemplateCopy>> = {
  default: {
    calm: {
      childLine: "Time to pause the screen. What feels like a good next thing to do?",
      parentLine: "Invite a calm stop: acknowledge the pause, then offer the approved choices.",
      saveCue: "If there is progress to keep, take a moment to save it now — no rush.",
    },
    encouraging: {
      childLine: "Nice job getting to a pause point! Ready to pick your next adventure?",
      parentLine: "Celebrate the pause, then cheerfully offer the approved choices.",
      saveCue: "Quick save-check: grab that progress so it's waiting for next time!",
    },
  },
  creative: {
    calm: {
      childLine: "Let's wrap up the screen time and try something you can make or build.",
      parentLine: "Guide a gentle stop and point to the creative choices on the list.",
      saveCue: "If the work can be saved, save it together before moving on.",
    },
    encouraging: {
      childLine: "Time to switch to making something awesome — your next project is waiting!",
      parentLine: "Praise the transition and hand over the creative choices.",
      saveCue: "Save the masterpiece first so nothing gets lost!",
    },
  },
  reading: {
    calm: {
      childLine: "Screen time is ending soon. A cozy book could be a nice next step.",
      parentLine: "Offer the reading choice in a quiet, unhurried way.",
      saveCue: "No saving needed — the story will be right here next time.",
    },
    encouraging: {
      childLine: "Story time! Pick your book and curl up somewhere comfy.",
      parentLine: "Make the switch to reading feel like a treat, not a chore.",
      saveCue: "No saving needed — just grab a bookmark!",
    },
  },
  physical: {
    calm: {
      childLine: "Let's give our bodies a turn now. Choose a movement activity to start.",
      parentLine: "Transition energy into movement with a clear, calm choice.",
      saveCue: "If progress matters, save it now before heading off to move.",
    },
    encouraging: {
      childLine: "Time to move your body — pick a fun one and let's go!",
      parentLine: "Bring high energy to the movement choice to make switching easy.",
      saveCue: "Quick save first, then jump in!",
    },
  },
  chores: {
    calm: {
      childLine: "Screen time is done for now. Let's take care of one small task together.",
      parentLine: "Frame the chore as a short, shared job, not a punishment.",
      saveCue: "Save any game progress first so the task feels fair and unhurried.",
    },
    encouraging: {
      childLine: "Team switch! Let's knock out a quick task together — tag, you're it!",
      parentLine: "Keep it light and shared; two minutes of teamwork beats a lecture.",
      saveCue: "Save progress first, then tackle the task as a team.",
    },
  },
  social: {
    calm: {
      childLine: "Screen time is wrapping up. Who would you like to spend time with now?",
      parentLine: "Offer the social choices gently and let the child lead.",
      saveCue: "If needed, save progress before joining the others.",
    },
    encouraging: {
      childLine: "People time! Choose who to hang out with next.",
      parentLine: "Make the social switch warm and easy.",
      saveCue: "Save the game, then go say hi!",
    },
  },
  quiet: {
    calm: {
      childLine: "Time for something calm and cozy. Pick a quiet activity to ease into.",
      parentLine: "Lower the energy together and offer the quiet choices.",
      saveCue: "Save progress now, then settle in.",
    },
    encouraging: {
      childLine: "Cozy mode on! Pick a quiet activity and relax.",
      parentLine: "Keep the switch gentle — a calm landing after screens.",
      saveCue: "One quick save, then snuggle in.",
    },
  },
  outdoor: {
    calm: {
      childLine: "Let's head outside for a bit. Choose something to do in the fresh air.",
      parentLine: "Offer the outdoor choices and keep the transition unhurried.",
      saveCue: "Save progress before heading out so nothing is lost.",
    },
    encouraging: {
      childLine: "Outside time! Pick your outdoor adventure and let's go.",
      parentLine: "Bring cheerful momentum to the outdoor switch.",
      saveCue: "Save first, sunshine second!",
    },
  },
};

/** Categories mapped from the controlled activity category list (data-model.md). */
export function templateFor(
  category: string | undefined,
  tone: "calm" | "encouraging",
  nextLabel?: string,
): TransitionPlan {
  const pack = (PACK as Record<string, Record<"calm" | "encouraging", TemplateCopy>>)[category ?? "default"] ?? PACK.default;
  const copy = pack[tone];
  const childLine = nextLabel
    ? childLineWithNext(copy.childLine, nextLabel, tone)
    : copy.childLine;
  return { childLine, parentLine: copy.parentLine, saveCue: copy.saveCue };
}

function childLineWithNext(base: string, nextLabel: string, tone: "calm" | "encouraging"): string {
  const glue = tone === "calm" ? "How about" : "Next up:";
  return `${base} ${glue} ${nextLabel}?`;
}

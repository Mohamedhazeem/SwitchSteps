// TemplatePlanner (T024) — deterministic TransitionPlanner double that always
// succeeds (FR-025: a template MUST ALWAYS be available). Also serves as the
// test adapter per contracts/ports.md.

import type { ReadinessState, TransitionPlanResult } from "@/domain/types";
import type { TransitionPlanRequest, TransitionPlanner } from "@/adapters/ai/planner";
import { templateFor } from "@/prompts/templates";

export class TemplatePlanner implements TransitionPlanner {
  async readiness(): Promise<ReadinessState> {
    return "unavailable";
  }

  async prepare(): Promise<void> {
    // Templates need no preparation.
  }

  async generatePlan(request: TransitionPlanRequest): Promise<TransitionPlanResult> {
    const nextLabel = request.allowedNextActivities.find((a) => a.id === request.preferredNextActivityId)?.label;
    const plan = templateFor(request.currentActivity.category, request.tone, nextLabel);
    return { plan, provenance: "template" };
  }
}

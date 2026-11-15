// Use case: generate a transition plan (T038) — FR-025/028 + clarified policy:
// "Use template instead" is available immediately in the UI; if no validated
// result arrives within 10 s the deterministic template is auto-shown; a valid
// late result replaces it only if the session state is unchanged (stale guard).

import { routingModeFor } from "@/domain/consent/routing";
import { validateTransitionPlan } from "@/domain/validation/transitionPlan";
import type { TransitionPlanResult } from "@/domain/types";
import type { TransitionPlanRequest, TransitionPlanner } from "@/domain/ports";

export const AUTO_TEMPLATE_MS = 10_000;

export interface GeneratePlanDeps {
  /** Hybrid/local planner chooser — returns the consent-routed planner (FR-021). */
  plannerFor: (mode: "PREFER_ON_DEVICE" | "ONLY_ON_DEVICE") => TransitionPlanner;
  /** Deterministic fallback (FR-025). */
  templatePlanner: TransitionPlanner;
  /** Returns false once session state changed — late results are then discarded. */
  isStale?: () => boolean;
}

/**
 * Race the consent-routed planner against the 10 s auto-template deadline.
 * Outcomes:
 *  - validated result within deadline, state unchanged → real result + provenance;
 *  - deadline first → deterministic template (provenance "template");
 *  - planner failure/garbage → deterministic template;
 *  - valid result arrives after deadline or state changed → discarded (template stands).
 */
export async function generateTransitionPlan(
  deps: GeneratePlanDeps,
  input: { request: TransitionPlanRequest; cloudFallbackConsent?: boolean; timeoutMs?: number },
): Promise<TransitionPlanResult> {
  const mode = routingModeFor({ cloudFallbackConsent: input.cloudFallbackConsent });
  const planner = deps.plannerFor(mode);
  const timeoutMs = input.timeoutMs ?? AUTO_TEMPLATE_MS;

  const templatePromise = deps.templatePlanner.generatePlan(input.request);

  const deadline = new Promise<TransitionPlanResult>((resolve) => {
    setTimeout(() => resolve(templatePromise), timeoutMs);
  });

  const allowlistIds = input.request.allowedNextActivities.map((a) => a.id);
  const real = planner
    .generatePlan(input.request)
    .catch(() => templatePromise)
    .then((result) => {
      // Defense-in-depth: re-validate at the boundary even though the adapter
      // already validated (FR-022; never trust model-shaped data).
      const check = validateTransitionPlan(result.plan, allowlistIds);
      if (!check.ok || deps.isStale?.()) {
        return templatePromise; // garbage or stale → deterministic template (FR-028)
      }
      return { plan: check.plan, provenance: result.provenance };
    });

  try {
    return await Promise.race([deadline, real]);
  } catch {
    return templatePromise;
  }
}

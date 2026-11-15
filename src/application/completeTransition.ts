// Use case: explicit transition completion (T023) — FR-013: selection is not
// completion; only "We started this activity" completes the transition.
import type { DispatchResult, SessionDeps } from "./sessionDeps";
import { dispatchTransition } from "./sessionLifecycle";

export async function completeTransition(
  deps: SessionDeps,
  input: { sessionId: string; idempotencyKey: string },
): Promise<DispatchResult> {
  return dispatchTransition(deps, {
    sessionId: input.sessionId,
    action: { type: "TRANSITION_COMPLETED" },
    idempotencyKey: input.idempotencyKey,
  });
}

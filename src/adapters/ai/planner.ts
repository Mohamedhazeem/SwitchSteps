// TransitionPlanner port — moved to src/domain/ports.ts (constitution VII);
// re-exported here for adapter/test compatibility.
import type { AggregatePayload, RoutineAnalyst, TransitionPlanRequest, TransitionPlanner } from "@/domain/ports";

export type { AggregatePayload, RoutineAnalyst, TransitionPlanRequest, TransitionPlanner };
export type Unsubscribe = () => void;
void (undefined as unknown as TransitionPlanRequest | undefined);
void (undefined as unknown as TransitionPlanner | undefined);
void (undefined as unknown as AggregatePayload | undefined);
void (undefined as unknown as RoutineAnalyst | undefined);

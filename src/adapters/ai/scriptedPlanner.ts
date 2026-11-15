// ScriptedPlanner (T037 test double) — deterministic behaviors for T041/T042
// and the 10-second template policy: success, failure, garbage, slow, and
// delayed-valid modes (constitution VIII: doubles never count as hardware proof).

import type { ReadinessState, TransitionPlanResult } from "@/domain/types";
import type { TransitionPlanRequest, TransitionPlanner } from "./planner";

export type ScriptedMode = "success" | "fail" | "garbage" | "slow" | "delayed_valid" | "unsafe";

const VALID_PLAN = {
  childLine: "Time to pause the screen and choose what's next.",
  parentLine: "Invite a calm stop, then offer the approved choices.",
  saveCue: "Take a moment to save progress now — no rush.",
};

export class ScriptedPlanner implements TransitionPlanner {
  constructor(
    private readonly mode: ScriptedMode,
    private readonly provenance: TransitionPlanResult["provenance"] = "on_device",
    private readonly delayMs = 3000,
  ) {}

  async readiness(): Promise<ReadinessState> {
    return this.mode === "fail" ? "unavailable" : "available";
  }

  async prepare(): Promise<void> {
    // No-op by design.
  }

  async generatePlan(_request: TransitionPlanRequest): Promise<TransitionPlanResult> {
    switch (this.mode) {
      case "fail":
        throw new Error("scripted failure");
      case "slow":
        await new Promise((r) => setTimeout(r, this.delayMs));
        throw new Error("scripted timeout");
      case "delayed_valid":
        await new Promise((r) => setTimeout(r, this.delayMs));
        return { plan: VALID_PLAN, provenance: this.provenance };
      case "garbage":
        return { plan: { childLine: "x", parentLine: "y", saveCue: "z" }, provenance: "not_confirmed" };
      case "unsafe":
        return { provenance: this.provenance, plan: { ...VALID_PLAN, childLine: "You are being lazy; stop now or else." } };
      case "success":
        return { plan: VALID_PLAN, provenance: this.provenance };
    }
  }
}


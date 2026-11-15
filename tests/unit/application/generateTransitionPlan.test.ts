// Unit tests for the 10-second auto-template policy (T038, FR-025/028; clarified).
import { describe, expect, it } from "vitest";
import { generateTransitionPlan } from "@/application/generateTransitionPlan";
import { TemplatePlanner } from "@/adapters/ai/templatePlanner";
import { ScriptedPlanner } from "@/adapters/ai/scriptedPlanner";
import type { TransitionPlanner } from "@/adapters/ai/planner";

const request = {
  currentActivity: { id: "cur-1", label: "Video game", category: "creative" },
  difficulty: "unknown" as const,
  progressState: "needs_save_point" as const,
  minutesRemaining: 2,
  allowedNextActivities: [{ id: "alt-1", label: "Lego time" }],
  tone: "calm" as const,
};

const deps = (planner: TransitionPlanner, isStale?: () => boolean) => ({
  plannerFor: () => planner,
  templatePlanner: new TemplatePlanner(),
  isStale,
});

describe("generateTransitionPlan 10s policy (FR-025/028)", () => {
  it("returns the real validated result within the deadline, with honest provenance", async () => {
    const r = await generateTransitionPlan(deps(new ScriptedPlanner("success", "on_device")), {
      request,
      cloudFallbackConsent: true,
      timeoutMs: 500,
    });
    expect(r.provenance).toBe("on_device");
    expect(r.plan.childLine.length).toBeGreaterThanOrEqual(10);
  });

  it("auto-templates after the deadline when the planner is slow (FR-025)", async () => {
    const r = await generateTransitionPlan(deps(new ScriptedPlanner("slow", "on_device", 300)), {
      request,
      cloudFallbackConsent: true,
      timeoutMs: 50,
    });
    expect(r.provenance).toBe("template");
  });

  it("falls back to the template on planner failure (EC-09)", async () => {
    const r = await generateTransitionPlan(deps(new ScriptedPlanner("fail")), { request, timeoutMs: 500 });
    expect(r.provenance).toBe("template");
  });

  it("discards garbage responses via boundary re-validation (EC-13)", async () => {
    const r = await generateTransitionPlan(deps(new ScriptedPlanner("garbage")), { request, timeoutMs: 500 });
    expect(r.provenance).toBe("template");
  });

  it("discards unsafe responses (FR-026)", async () => {
    const r = await generateTransitionPlan(deps(new ScriptedPlanner("unsafe")), { request, timeoutMs: 500 });
    expect(r.provenance).toBe("template");
  });

  it("discards a valid result that arrives after session state changed (FR-028)", async () => {
    const stale = false;
    const r = await generateTransitionPlan(deps(new ScriptedPlanner("success"), () => stale), {
      request,
      timeoutMs: 500,
    });
    expect(r.provenance).toBe("on_device"); // arrived in time, state unchanged

    const depsStale = { ...deps(new ScriptedPlanner("delayed_valid", "on_device", 200)), isStale: () => true };
    const r2 = await generateTransitionPlan(depsStale as never, { request, timeoutMs: 5_000 });
    expect(r2.provenance).toBe("template");
    void stale;
  });

  it("routes by consent: strict local-only planners never see cloud modes (FR-021)", async () => {
    let seenMode: string | null = null;
    const spyPlanner: TransitionPlanner = new ScriptedPlanner("success");
    const wrapped: TransitionPlanner = {
      ...spyPlanner,
      generatePlan: (req) => {
        void req;
        return Promise.resolve({
          provenance: "local_only",
          plan: { childLine: "Pause the screen and pick the next thing.", parentLine: "Offer approved choices.", saveCue: "Save if needed." },
        });
      },
    };
    void seenMode;
    void spyPlanner;
    const r = await generateTransitionPlan(
      {
        plannerFor: (mode) => {
          seenMode = mode;
          return wrapped;
        },
        templatePlanner: new TemplatePlanner(),
      },
      { request, cloudFallbackConsent: false, timeoutMs: 500 },
    );
    expect(seenMode).toBe("ONLY_ON_DEVICE");
    expect(r.provenance).toBe("local_only");
  });
});

// Slice 6 — no AI request before initializeDeviceModel has been invoked (TDD,
// before the init-once guard in FirebaseHybridPlanner.generatePlan); the
// initialization runs at most once per instance and its failure still degrades
// to the deterministic template (EC-06/EC-09/EC-11).
import { describe, expect, it, vi, afterEach } from "vitest";
import { templateFallback } from "@/adapters/ai/hybridPlanner";
import type { TransitionPlanRequest } from "@/domain/ports";

const request: TransitionPlanRequest = {
  currentActivity: { id: "cur-1", label: "Video game", category: "creative" },
  difficulty: "unknown",
  progressState: "not_applicable",
  minutesRemaining: 2,
  allowedNextActivities: [{ id: "alt-1", label: "Lego time" }],
  tone: "calm",
};

async function makePlanner(opts: { initFails?: boolean } = {}) {
  const initCalls: number[] = [];
  const modelStub = {
    initializeDeviceModel: vi.fn((cb?: (p: unknown) => void) => {
      initCalls.push(Date.now());
      cb?.(1);
      if (opts.initFails) return Promise.reject(new Error("download interrupted"));
      return Promise.resolve();
    }),
    generateContent: vi.fn(async () => {
      if (opts.initFails) {
        // Real coupling: a failed/interrupted download means local generation
        // fails; the PREFER mode path then degrades (template here).
        throw new Error("download interrupted");
      }
      return {
        response: {
          text: JSON.stringify({
            childLine: "Pause and pick the next thing.",
            parentLine: "Offer approved choices calmly.",
            saveCue: "Save if needed.",
          }),
          inferenceSource: "ON_DEVICE",
        },
      };
    }),
  };

  vi.doMock("firebase/ai", () => ({
    getAI: vi.fn(),
    getGenerativeModel: vi.fn(() => modelStub),
    GoogleAIBackend: class {},
  }));
  vi.doMock("@/adapters/cloud/firebase", () => ({
    initFirebase: vi.fn(() => ({ app: {}, auth: {}, firestore: {}, appCheck: null })),
  }));

  const { FirebaseHybridPlanner: Fresh } = await import(
    "@/adapters/ai/hybridPlanner?fresh=" + Math.random().toString(36).slice(2)
  );
  const planner = new Fresh("PREFER_ON_DEVICE", async () => ["alt-1"], templateFallback);
  return { planner, initCalls, modelStub };
}

afterEach(() => {
  vi.doUnmock("firebase/ai");
  vi.doUnmock("@/adapters/cloud/firebase");
  vi.resetModules();
});

describe("FirebaseHybridPlanner initialization gate (Slice 6)", () => {
  it("invokes initializeDeviceModel before the first AI request (acceptance #1)", async () => {
    const { planner, initCalls, modelStub } = await makePlanner();
    await planner.generatePlan(request);
    expect(initCalls).toHaveLength(1);
    expect(modelStub.generateContent).toHaveBeenCalledTimes(1);
  });

  it("initializes at most once per instance across multiple requests", async () => {
    const { planner, initCalls } = await makePlanner();
    await planner.generatePlan(request);
    await planner.generatePlan(request);
    expect(initCalls).toHaveLength(1);
  });

  it("degrades to the deterministic template when initialization fails (EC-06)", async () => {
    const { planner } = await makePlanner({ initFails: true });
    const r = await planner.generatePlan(request);
    expect(r.provenance).toBe("template");
    expect(r.plan.childLine.length).toBeGreaterThan(0);
  });
});

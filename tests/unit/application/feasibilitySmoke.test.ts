// Slice 0 — feasibility smoke orchestration (TDD, before src/application/feasibilitySmoke.ts).
// One request per trigger; metadata-only records (source, latency, success/failure
// category, SDK error code) — never prompt or response content.
import { describe, expect, it } from "vitest";
import { classifySpikeError, runCloudSmoke, runHybridSmoke, type SmokeMetadata } from "@/application/feasibilitySmoke";
import { ScriptedPlanner } from "@/adapters/ai/scriptedPlanner";
import { TemplatePlanner } from "@/adapters/ai/templatePlanner";
import { systemClock } from "@/adapters/platform/clock";

const deps = (planner: ScriptedPlanner) => ({ planner, clock: systemClock() });

function contentFree(record: SmokeMetadata): boolean {
  const s = JSON.stringify(record);
  return !/childLine|parentLine|saveCue|prompt|Video game|Lego/i.test(s);
}

describe("runHybridSmoke (Slice 0)", () => {
  it("records a successful PREFER_ON_DEVICE smoke with the actual source and latency", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("success", "on_device")), {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "available",
    });
    expect(record.kind).toBe("hybrid");
    expect(record.outcome).toBe("success");
    expect(record.source).toBe("on_device");
    expect(record.category).toBe("success");
    expect(record.latencyMs).toBeGreaterThanOrEqual(0);
    expect(contentFree(record)).toBe(true);
  });

  it("reports IN_CLOUD honestly when the hybrid request falls back", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("success", "in_cloud")), {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "available",
    });
    expect(record.outcome).toBe("success");
    expect(record.source).toBe("in_cloud");
  });

  it("fails fast with api_missing when the browser lacks the Prompt API (EC-01)", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("success")), {
      apiPresent: false,
      userGestureSatisfied: true,
    });
    expect(record.outcome).toBe("failure");
    expect(record.category).toBe("api_missing");
  });

  it("fails with user_activation_missing when no user gesture preceded (Edge: activation absent)", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("success")), {
      apiPresent: true,
      userGestureSatisfied: false,
    });
    expect(record.category).toBe("user_activation_missing");
  });

  it("fails with model_not_ready while downloading (Edge: downloading model)", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("success")), {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "downloading",
    });
    expect(record.category).toBe("model_not_ready");
    expect(record.sdkErrorCode).toBe("downloading");
  });

  it("classifies template fallback as its own honest outcome (Edge: malformed result)", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("garbage")), {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "available",
    });
    expect(record.outcome).toBe("failure");
    expect(record.category).toBe("template_fallback");
  });

  it("classifies a thrown planner error via the SDK error code when present", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("fail")), {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "available",
      injectedError: { code: "app-check/failed", message: "App Check 403" },
    });
    expect(record.category).toBe("app_check");
    expect(record.sdkErrorCode).toBe("app-check/failed");
  });

  it("times out honestly (Edge: timeout)", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("slow", "on_device", 500)), {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "available",
      timeoutMs: 50,
    });
    expect(record.category).toBe("timeout");
  });

  it("classifies consent-off as its own category (Edge: cloud fallback consent false)", async () => {
    const record = await runHybridSmoke(deps(new ScriptedPlanner("success")), {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "available",
      cloudFallbackConsent: false,
    });
    expect(record.category).toBe("consent_off");
  });
});

describe("runCloudSmoke (Slice 0 — ONLY_IN_CLOUD analyst)", () => {
  it("succeeds against a scripted analyst and labels the known configured mode", async () => {
    const analyst = {
      analyze: async () => ({
        reportId: "r1", requestId: "q1", summary: "s", patterns: [], experiment: "e",
        windowDays: 7 as const, sampleSize: 9, distinctDays: 4,
        uncertaintyStatement: "u", provenance: "ai_report" as const, createdAt: 1,
      }),
    };
    const record = await runCloudSmoke({ analyst, clock: systemClock() });
    expect(record.kind).toBe("cloud");
    expect(record.outcome).toBe("success");
    expect(record.source).toBe("cloud_only");
    expect(contentFree(record)).toBe(true);
  });

  it("classifies network/App Check failures without fabricating success (EC-11)", async () => {
    const analyst = {
      analyze: async () => {
        throw Object.assign(new Error("request failed"), { code: "unavailable" });
      },
    };
    const record = await runCloudSmoke({ analyst, clock: systemClock() });
    expect(record.outcome).toBe("failure");
    expect(record.category).toBe("network_unavailable");
  });
});

describe("classifySpikeError (edge taxonomy)", () => {
  it.each([
    ["app-check/failed", "app_check"],
    ["failed to fetch", "network_unavailable"],
    ["404 model gemini-9-nonexistent not found", "unsupported_model"],
    ["aborted", "timeout"],
    ["unexpected JSON shape", "malformed_result"],
    ["something else", "sdk_error"],
  ])("maps %s → %s", (message, expected) => {
    expect(classifySpikeError({ message }).category).toBe(expected);
  });
});

describe("template planner smoke", () => {
  it("reports TEMPLATE provenance as template_fallback outcome", async () => {
    const record = await runHybridSmoke({ planner: new TemplatePlanner(), clock: systemClock() }, {
      apiPresent: true,
      userGestureSatisfied: true,
      readinessOverride: "available",
    });
    expect(record.category).toBe("template_fallback");
    expect(record.source).toBe("template");
  });
});

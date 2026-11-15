// T041 — Firebase AI config shape integration test (no network, no hardware).
// Asserts the adapter builds verified SDK shapes (research D2/D4/D6). Hardware
// claims are NEVER asserted here — Gate A/B evidence is manual (constitution VIII).
import { describe, expect, it } from "vitest";
import { modelConfigFor } from "@/adapters/ai/hybridPlanner";
import { CLOUD_MODEL_ID } from "@/config/models";
import { routingModeFor } from "@/domain/consent/routing";
import schemaFile from "@/prompts/schemas/transition-plan.json";

describe("AI model configuration shapes (T041)", () => {
  it("pins the verified cloud model identifier (research D4)", () => {
    expect(CLOUD_MODEL_ID).toBe("gemini-3.8-flash"); // re-verify at submission
  });

  it("builds PREFER_ON_DEVICE config with explicit inCloudParams.model (FR-021, D2/D4)", () => {
    const cfg = modelConfigFor("PREFER_ON_DEVICE") as Record<string, unknown>;
    expect(cfg.mode).toBe("PREFER_ON_DEVICE");
    const cloud = cfg.inCloudParams as Record<string, unknown>;
    expect(cloud.model).toBe("gemini-3.8-flash");
    const gen = cloud.generationConfig as Record<string, unknown>;
    expect(gen.responseMimeType).toBe("application/json");
    expect(gen.responseSchema).toBeDefined();
  });

  it("builds on-device responseConstraint separately from cloud config (D6)", () => {
    const cfg = modelConfigFor("ONLY_ON_DEVICE") as Record<string, unknown>;
    expect(cfg.mode).toBe("ONLY_ON_DEVICE");
    const onDevice = cfg.onDeviceParams as { promptOptions: { responseConstraint: unknown } };
    expect(onDevice.promptOptions.responseConstraint).toBeDefined();
  });

  it("schema data file matches contracts §2 (versioned in source control)", () => {
    expect(schemaFile.version).toBe(1);
    const s = schemaFile.schema as Record<string, unknown>;
    expect(s.type).toBe("object");
    expect(s.required).toEqual(["childLine", "parentLine", "saveCue"]);
    expect(s.additionalProperties).toBe(false);
  });

  it("routing is consent-gated end-to-end (FR-021)", () => {
    expect(routingModeFor({ cloudFallbackConsent: true })).toBe("PREFER_ON_DEVICE");
    expect(routingModeFor({ cloudFallbackConsent: false })).toBe("ONLY_ON_DEVICE");
    expect(modelConfigFor(routingModeFor({ cloudFallbackConsent: false }) as "ONLY_ON_DEVICE").mode).toBe("ONLY_ON_DEVICE");
  });
});

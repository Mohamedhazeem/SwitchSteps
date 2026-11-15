// Firebase AI Logic hybrid planner (T037) — research.md D2/D3/D5/D6 (verified
// 2026-11-15): getAI + getGenerativeModel with InferenceMode via the `mode`
// option; cloud model explicit in inCloudParams.model (D4); on-device structured
// output via onDeviceParams.promptOptions.responseConstraint; cloud via
// inCloudParams.generationConfig.responseMimeType/responseSchema;
// initializeDeviceModel() is a model-instance method requiring user activation;
// result.response.inferenceSource is reported ONLY for PREFER_* modes (D3).
// The firebase/ai SDK is imported dynamically so SSR/tests never load it.

import { resolveCloudModelId } from "@/config/models";
import { getFirebaseConfig } from "@/config/env";
import type { ReadinessState, TransitionPlanResult } from "@/domain/types";
import { validateTransitionPlan } from "@/domain/validation/transitionPlan";
import { templateFor } from "@/prompts/templates";
import type { TransitionPlanRequest, TransitionPlanner } from "./planner";

/** Pure helper (tested by T041): the model config shape per verified SDK docs. */
export function modelConfigFor(mode: "PREFER_ON_DEVICE" | "ONLY_ON_DEVICE", cloudModelId: string = resolveCloudModelId()) {
  return {
    mode,
    inCloudParams: {
      model: cloudModelId,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          required: ["childLine", "parentLine", "saveCue"],
          properties: {
            childLine: { type: "string" },
            parentLine: { type: "string" },
            saveCue: { type: "string" },
            suggestedActivityId: { type: "string" },
          },
          additionalProperties: false,
        },
      },
    },
    onDeviceParams: {
      promptOptions: {
        responseConstraint: {
          type: "object",
          required: ["childLine", "parentLine", "saveCue"],
          properties: {
            childLine: { type: "string" },
            parentLine: { type: "string" },
            saveCue: { type: "string" },
            suggestedActivityId: { type: "string" },
          },
          additionalProperties: false,
        },
      },
    },
  } as const;
}

export class FirebaseHybridPlanner implements TransitionPlanner {
  constructor(
    private readonly mode: "PREFER_ON_DEVICE" | "ONLY_ON_DEVICE",
    private readonly allowlistProvider: () => Promise<string[]>,
    private readonly fallbackPlan: (request: TransitionPlanRequest) => TransitionPlanResult,
  ) {}

  /** Slice 6 acceptance #1: initialization invoked (at most once) before any AI request. */
  private initPromise: Promise<void> | null = null;

  private async ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const { getAI, getGenerativeModel, GoogleAIBackend } = await import("firebase/ai");
        const { initFirebase } = await import("@/adapters/cloud/firebase");
        const { app } = initFirebase();
        const ai = getAI(app, { backend: new GoogleAIBackend() });
        const model = getGenerativeModel(ai, modelConfigFor(this.mode) as never);
        const withInit = model as unknown as {
          initializeDeviceModel: (cb?: (p: unknown) => void) => Promise<void>;
        };
        await withInit.initializeDeviceModel((p: unknown) => {
          if (typeof p === "number") this.onProgress?.(p);
        });
      })().catch((err) => {
        this.initPromise = null; // allow retry after a failed/interrupted download (EC-06)
        throw err;
      });
    }
    return this.initPromise;
  }

  private onProgress?: (p: number) => void;

  async readiness(): Promise<ReadinessState> {
    // Chrome-side readiness probe; any unrecognised value is "unknown" (honest, research D5).
    try {
      const lm = (globalThis as { LanguageModel?: { availability?: (o?: unknown) => Promise<string> } }).LanguageModel;
      if (!lm?.availability) return "unavailable";
      const v = await lm.availability();
      return v === "available" || v === "downloadable" || v === "downloading" || v === "unavailable" ? v : "unknown";
    } catch {
      return "unknown";
    }
  }

  /** Must be called after/on a user interaction (research D5 user-activation requirement). */
  async prepare(onProgress?: (p: number) => void): Promise<void> {
    this.onProgress = onProgress;
    await this.ensureInitialized();
  }

  async generatePlan(request: TransitionPlanRequest, signal?: AbortSignal): Promise<TransitionPlanResult> {
    try {
      // Slice 6 acceptance #1: no AI request before initialization has been
      // invoked. Generation is always click-triggered, so user activation holds
      // (research D5). An initialization failure degrades to the template.
      await this.ensureInitialized().catch(() => undefined);
      const { getAI, getGenerativeModel, GoogleAIBackend } = await import("firebase/ai");
      const { initFirebase } = await import("@/adapters/cloud/firebase");
      const { app } = initFirebase(); // Throws ConfigError without env → template fallback (EC-11).
      const ai = getAI(app, { backend: new GoogleAIBackend() });
      const model = getGenerativeModel(ai, modelConfigFor(this.mode) as never);

      const { buildTransitionPrompt } = await import("@/prompts/transitionPrompt");
      const result = await model.generateContent(buildTransitionPrompt(request));
      const response = result.response as unknown as {
        text: string;
        inferenceSource?: "ON_DEVICE" | "IN_CLOUD";
      };

      // D3: inferenceSource exists only for PREFER_* modes.
      const provenance =
        this.mode === "PREFER_ON_DEVICE"
          ? response.inferenceSource === "ON_DEVICE"
            ? "on_device"
            : response.inferenceSource === "IN_CLOUD"
              ? "in_cloud"
              : "not_confirmed"
          : "local_only";

      let parsed: unknown = null;
      try {
        parsed = JSON.parse(response.text);
      } catch {
        parsed = null; // malformed → template (EC-13)
      }
      const allowlist = await this.allowlistProvider();
      const validation = validateTransitionPlan(parsed, allowlist);
      if (!validation.ok) {
        return this.fallbackPlan(request); // invalid → deterministic template, TEMPLATE provenance
      }
      if (signal?.aborted) {
        return this.fallbackPlan(request); // stale request → discard (FR-028)
      }
      return { plan: validation.plan, provenance };
    } catch {
      // Any failure (unsupported browser, App Check, quota, offline, invalid
      // model ID) → deterministic template, honest TEMPLATE provenance (EC-11/12).
      return this.fallbackPlan(request);
    }
  }
}

/** Deterministic fallback used by the hybrid planner (FR-025). */
export function templateFallback(request: TransitionPlanRequest): TransitionPlanResult {
  const nextLabel = request.allowedNextActivities.find((a) => a.id === request.preferredNextActivityId)?.label;
  return { plan: templateFor(request.currentActivity.category, request.tone, nextLabel), provenance: "template" };
}

export function getFirebaseConfigSafe(): ReturnType<typeof getFirebaseConfig> | null {
  try {
    return getFirebaseConfig();
  } catch {
    return null;
  }
}

// Slice 0 — feasibility smoke orchestration (T066-era spike surface).
// ONE request per trigger. Records are metadata-only by construction:
// source, latency, success/failure category, SDK error code — never prompt or
// response content (constitution IV / FR-045). Classification is deterministic
// so tests and production agree exactly.

import type { Clock } from "@/domain/ports";
import type { ReadinessState, TransitionPlanResult } from "@/domain/types";
import type { TransitionPlanner } from "@/domain/ports";
import type { RoutineAnalyst } from "@/domain/ports";

export type SmokeFailureCategory =
  | "api_missing"
  | "user_activation_missing"
  | "model_not_ready"
  | "consent_off"
  | "template_fallback"
  | "app_check"
  | "network_unavailable"
  | "unsupported_model"
  | "timeout"
  | "malformed_result"
  | "sdk_error";

export interface SmokeMetadata {
  kind: "hybrid" | "cloud";
  outcome: "success" | "failure";
  /** Actual provenance on success ("on_device"/"in_cloud"/"template"/"cloud_only"); null on failure. */
  source: string | null;
  latencyMs: number;
  category: SmokeFailureCategory | "success";
  sdkErrorCode: string | null;
  at: string;
}

export interface HybridSmokeInput {
  /** Whether `LanguageModel` exists in this browser (EC-01). */
  apiPresent?: boolean;
  /** Slice 0 contract: initializeDeviceModel runs after/on a user gesture (research D5). */
  userGestureSatisfied?: boolean;
  /** Readiness observed before the request (available/downloadable/downloading/unavailable/unknown). */
  readinessOverride?: ReadinessState;
  /** Consent state from the household config; false → fail fast, never a cloud call (FR-021). */
  cloudFallbackConsent?: boolean;
  timeoutMs?: number;
  /** Test hook: error injected into the planner result path. */
  injectedError?: { code?: string; message: string };
}

export interface SmokeDeps {
  planner: TransitionPlanner;
  clock: Clock;
}

export interface CloudSmokeDeps {
  analyst: RoutineAnalyst;
  clock: Clock;
}

const DEFAULT_TIMEOUT_MS = 30_000;

/** Pure error taxonomy (edge tests: App Check 403, network, unsupported model, timeout, malformed). */
export function classifySpikeError(err: unknown): { category: SmokeFailureCategory; sdkErrorCode: string | null } {
  const e = err as { code?: string; message?: string };
  const code = typeof e?.code === "string" ? e.code : null;
  const message = typeof e?.message === "string" ? e.message : String(err ?? "");

  if (code?.startsWith("app-check") || /app[- ]check/i.test(message)) return { category: "app_check", sdkErrorCode: code };
  if (code === "unavailable" || /failed to fetch|networkerror|offline|ERR_INTERNET/i.test(message)) {
    return { category: "network_unavailable", sdkErrorCode: code };
  }
  if (/404|not found|unsupported|is not supported/i.test(message)) return { category: "unsupported_model", sdkErrorCode: code };
  if (/abort|timeout|timed out/i.test(message)) return { category: "timeout", sdkErrorCode: code };
  if (/malformed|unexpected|invalid json/i.test(message)) return { category: "malformed_result", sdkErrorCode: code };
  return { category: "sdk_error", sdkErrorCode: code };
}

function failure(kind: "hybrid" | "cloud", category: SmokeFailureCategory, latencyMs: number, sdkErrorCode: string | null, clock: Clock): SmokeMetadata {
  return { kind, outcome: "failure", source: null, latencyMs, category, sdkErrorCode, at: new Date(clock.now()).toISOString() };
}

function success(kind: "hybrid" | "cloud", source: string, latencyMs: number, clock: Clock): SmokeMetadata {
  return { kind, outcome: "success", source, latencyMs, category: "success", sdkErrorCode: null, at: new Date(clock.now()).toISOString() };
}

/**
 * One PREFER_ON_DEVICE smoke request against the consent-routed hybrid planner.
 * Fail-fast on the documented edge conditions; the page never crashes.
 */
export async function runHybridSmoke(deps: SmokeDeps, input: HybridSmokeInput = {}): Promise<SmokeMetadata> {
  const t0 = deps.clock.now();

  if (input.apiPresent === false) return failure("hybrid", "api_missing", 0, null, deps.clock);
  if (input.userGestureSatisfied === false) {
    return failure("hybrid", "user_activation_missing", deps.clock.now() - t0, null, deps.clock);
  }
  if (input.cloudFallbackConsent === false) {
    return failure("hybrid", "consent_off", deps.clock.now() - t0, null, deps.clock);
  }
  const readiness = input.readinessOverride;
  if (readiness && readiness !== "available") {
    // Honest readiness state as the error code (never a version string).
    return failure("hybrid", "model_not_ready", deps.clock.now() - t0, readiness, deps.clock);
  }

  try {
    const request = {
      currentActivity: { id: "smoke-current", label: "Smoke activity", category: "screens" },
      difficulty: "unknown" as const,
      progressState: "not_applicable" as const,
      minutesRemaining: 2,
      allowedNextActivities: [{ id: "smoke-alt-1", label: "Smoke alternative" }],
      tone: "calm" as const,
    };

    const generation =
      input.injectedError !== undefined
        ? Promise.reject(input.injectedError)
        : deps.planner.generatePlan(request).then((r: TransitionPlanResult) => {
            if (r.provenance === "template" || r.provenance === "not_confirmed") {
              // The planner fell back (malformed/unsafe/unavailable) — honest category.
              return { kind: "hybrid" as const, outcome: "failure" as const, source: "template", latencyMs: deps.clock.now() - t0, category: "template_fallback" as const, sdkErrorCode: null, at: new Date(deps.clock.now()).toISOString() };
            }
            return success("hybrid", r.provenance, deps.clock.now() - t0, deps.clock);
          });

    const timeout = new Promise<SmokeMetadata>((resolve) =>
      setTimeout(() => resolve(failure("hybrid", "timeout", deps.clock.now() - t0, null, deps.clock)), input.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    );
    return await Promise.race([generation, timeout]);
  } catch (err) {
    const { category, sdkErrorCode } = classifySpikeError(err);
    return failure("hybrid", category, deps.clock.now() - t0, sdkErrorCode, deps.clock);
  }
}

/**
 * One ONLY_IN_CLOUD smoke request against the analyst instance (separate model
 * per spec §Binding Platform & AI Contracts item 3).
 */
export async function runCloudSmoke(deps: CloudSmokeDeps): Promise<SmokeMetadata> {
  const t0 = deps.clock.now();
  try {
    await deps.analyst.analyze({
      windowDays: 7,
      window: { startDate: "1970-01-01", endDate: "1970-01-01", timezone: deps.clock.timezone() },
      eligibleCompletedCount: 0,
      distinctActiveDays: 0,
      countsByOutcome: {},
      countsByCurrentActivityCategory: {},
      countsByNextActivityCategory: {},
      countsByTimeOfDayBucket: {},
      savePointUsageCount: 0,
      advanceChoiceUsageCount: 0,
      sampleSize: 0,
    });
    return success("cloud", "cloud_only", deps.clock.now() - t0, deps.clock);
  } catch (err) {
    const { category, sdkErrorCode } = classifySpikeError(err);
    return failure("cloud", category, deps.clock.now() - t0, sdkErrorCode, deps.clock);
  }
}

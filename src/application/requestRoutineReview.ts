// Use case: parent-triggered cloud routine review (T056) — FR-029…035.
// Preconditions: separate consent ∧ explicit parent action ∧ minimum-data gate.
// Idempotent retries via a persistent requestId (FR-035, EC-37); cloud failure
// keeps the local descriptive summary and offers retry — never fabricated (FR-034).

import { passesMinimumDataGate, aggregateForWindow } from "@/domain/aggregation/aggregate";
import type { AggregatedSummary, ReportingWindowDays, RoutineReport } from "@/domain/types";
import { toAggregatePayload, type AggregatePayload, type RoutineAnalyst } from "@/domain/ports";
import type { Clock, ReportRepository, Repositories } from "@/domain/ports";

export interface ReviewDeps {
  repos: Repositories;
  clock: Clock;
  newId: () => string;
  analyst: RoutineAnalyst;
  /** Firestore-backed report store (FR-041); null/unavailable when signed out or unconfigured. */
  cloudReports?: (ReportRepository & { available: () => boolean }) | null;
}

export type ReviewResult =
  | { ok: true; report: RoutineReport; cloudPersisted?: boolean }
  | { ok: false; reason: string; gate?: { eligibleCompletedCount: number; distinctActiveDays: number }; localSummary?: AggregatedSummary };

export interface PendingReviewRequest {
  requestId: string;
  windowDays: ReportingWindowDays;
  payload: AggregatePayload;
  createdAt: number;
  status: "pending" | "completed" | "failed";
}

/**
 * Compute the local aggregate for a window from stored sessions (FR-030) and
 * enrich the category counts from the household catalog (T069 — contracts §3
 * includes countsByCurrentActivityCategory/NextActivityCategory). Categories
 * only — never labels or identifiers.
 */
export async function computeLocalSummary(deps: ReviewDeps, windowDays: ReportingWindowDays): Promise<AggregatedSummary> {
  const sessions = await deps.repos.sessions.history();
  const summary = aggregateForWindow(sessions, {
    windowDays,
    now: deps.clock.now(),
    timezone: deps.clock.timezone(),
    utcOffsetMinutes: deps.clock.utcOffsetMinutes(),
  });

  // Slice 7: persist the aggregation (schema version + sample counts) for the
  // window — best-effort; cache failure never blocks the review flow (EC-28/29
  // handling lives in the UI guards).
  try {
    await deps.repos.aggregates.save(summary);
  } catch {
    /* cache is recomputable; ignore */
  }

  const config = await deps.repos.config.load();
  if (config) {
    const catalog = [...config.activityCatalog, ...config.approvedAlternatives];
    const categoryOf = (id: string | undefined) => catalog.find((a) => a.id === id)?.category;
    for (const s of sessions) {
      if (s.outcome?.outcome !== "completed" && s.outcome?.outcome !== "extended_completed") continue;
      const current = categoryOf(s.activityId);
      if (current) {
        summary.countsByCurrentActivityCategory[current] =
          (summary.countsByCurrentActivityCategory[current] ?? 0) + 1;
      }
      const next = categoryOf(s.selectedAlternativeId);
      if (next) {
        summary.countsByNextActivityCategory[next] =
          (summary.countsByNextActivityCategory[next] ?? 0) + 1;
      }
    }
  }
  return summary;
}

/**
 * Request a cloud routine review. The gate is checked here — adapters can
 * never bypass it (contracts/ports.md). Retries reuse the stored requestId so
 * a timeout retry cannot create duplicate reports or duplicate cost (FR-035).
 */
export async function requestRoutineReview(
  deps: ReviewDeps,
  input: { windowDays: ReportingWindowDays },
): Promise<ReviewResult> {
  const config = await deps.repos.config.load();
  if (!config?.cloudAnalysisConsent) {
    return { ok: false, reason: "consent_required" };
  }

  const localSummary = await computeLocalSummary(deps, input.windowDays);
  if (!passesMinimumDataGate(localSummary)) {
    return {
      ok: false,
      reason: "below_minimum_data_gate",
      gate: { eligibleCompletedCount: localSummary.eligibleCompletedCount, distinctActiveDays: localSummary.distinctActiveDays },
      localSummary,
    };
  }

  // Idempotency: reuse a pending/failed request's ID for the same window (EC-37).
  const payload = toAggregatePayload(localSummary);
  const requestId = await reuseOrCreateRequestId(deps, input.windowDays, payload);

  try {
    const report = await deps.analyst.analyze(payload);
    const complete: RoutineReport = {
      ...report,
      reportId: deps.newId(),
      requestId,
      windowDays: input.windowDays,
      sampleSize: payload.sampleSize,
      distinctDays: payload.distinctActiveDays,
      provenance: "ai_report",
      createdAt: deps.clock.now(),
    };
    await markRequest(deps, requestId, input.windowDays, payload, "completed");
    // Local mirror of the cloud report (data-model.md reports store).
    await deps.repos.reports.save(complete);
    // Cloud persistence (FR-041): best-effort when signed in; failure is honest (EC-38).
    // Slice 8 (EC-40/EC-42): re-check consent immediately before the write — a
    // mid-flight revocation or in-flight deletion never resurrects cloud data.
    let consentStillOn = false;
    try {
      consentStillOn = (await deps.repos.config.load())?.cloudAnalysisConsent === true;
    } catch {
      consentStillOn = false;
    }
    let cloudPersisted = false;
    if (consentStillOn && deps.cloudReports?.available()) {
      try {
        await deps.cloudReports.save(complete);
        cloudPersisted = true;
      } catch {
        cloudPersisted = false;
      }
    }
    return { ok: true, report: complete, cloudPersisted };
  } catch (err) {
    await markRequest(deps, requestId, input.windowDays, payload, "failed");
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "cloud_failure",
      localSummary,
    };
  }
}

async function reuseOrCreateRequestId(
  deps: ReviewDeps,
  windowDays: ReportingWindowDays,
  payload: AggregatePayload,
): Promise<string> {
  const db = deps.repos.pendingRequests;
  if (db) {
    const pending = await db.find(windowDays);
    if (pending && pending.status !== "completed") return pending.requestId;
    const id = deps.newId();
    await db.put({ requestId: id, windowDays, payload, createdAt: deps.clock.now(), status: "pending" });
    return id;
  }
  return deps.newId();
}

async function markRequest(
  deps: ReviewDeps,
  requestId: string,
  windowDays: ReportingWindowDays,
  payload: AggregatePayload,
  status: "completed" | "failed",
): Promise<void> {
  const db = deps.repos.pendingRequests;
  if (db) await db.put({ requestId, windowDays, payload, createdAt: deps.clock.now(), status });
}


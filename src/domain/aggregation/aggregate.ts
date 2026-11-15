// Local aggregation + minimum-data gate (T053) — FR-030/031. Pure functions.
// Aggregates contain no identifiers or free-form text (FR-030); zero
// denominators never produce NaN (EC-36). Time-of-day buckets use the family's
// local calendar (Clock-derived hour), windows are local calendar days
// (clarified 2026-11-15).

import { DEFAULTS } from "@/config/models";
import type { AggregatedSummary, ReportingWindowDays, Session } from "@/domain/types";

export function passesMinimumDataGate(input: {
  eligibleCompletedCount: number;
  distinctActiveDays: number;
}): boolean {
  return (
    input.eligibleCompletedCount >= DEFAULTS.minEligibleCompletions &&
    input.distinctActiveDays >= DEFAULTS.minDistinctActiveDays
  );
}

function timeBucket(hour: number): "morning" | "afternoon" | "evening" | "night" {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

function isoDateFromEpoch(epochMs: number, offsetMinutes: number): string {
  const shifted = new Date(epochMs + offsetMinutes * 60_000);
  return shifted.toISOString().slice(0, 10);
}

function increment(map: Record<string, number>, key: string): void {
  map[key] = (map[key] ?? 0) + 1;
}

export function aggregateForWindow(
  sessions: Session[],
  input: { windowDays: ReportingWindowDays; now: number; timezone: string; utcOffsetMinutes?: number },
): AggregatedSummary {
  const { windowDays, now, timezone } = input;
  const offset = input.utcOffsetMinutes ?? -new Date(now).getTimezoneOffset();

  const windowEndMs = now;
  const windowStartMs = now - windowDays * 24 * 60 * 60_000;

  // Deterministic input hygiene (Slice 7): dedupe by sessionId (storage layers
  // already key sessions uniquely; this guards duplicate fixtures) and skip
  // records with missing/invalid timestamps — never NaN (EC-36).
  const seen = new Set<string>();
  const inWindow = sessions.filter((s) => {
    if (!Number.isFinite(s.endTimestamp)) return false;
    if (seen.has(s.sessionId)) return false;
    seen.add(s.sessionId);
    return s.endTimestamp >= windowStartMs && s.endTimestamp <= windowEndMs;
  });

  const countsByOutcome: Record<string, number> = {};
  const countsByTimeOfDayBucket: Record<string, number> = {};
  const activeDays = new Set<string>();
  let eligibleCompletedCount = 0;
  let savePointUsageCount = 0;
  let advanceChoiceUsageCount = 0;
  // Sample size counts eligible completions only (FR-030 aggregate payload).
  let sampleSize = 0;

  for (const s of inWindow) {
    const day = isoDateFromEpoch(s.endTimestamp, offset);
    const bucket = timeBucket(new Date(s.endTimestamp + offset * 60_000).getUTCHours());
    const outcome = s.outcome?.outcome ?? "abandoned";
    increment(countsByOutcome, outcome);
    increment(countsByTimeOfDayBucket, bucket);

    if (outcome === "completed" || outcome === "extended_completed") {
      eligibleCompletedCount++;
      sampleSize++;
      activeDays.add(day);
      if (s.saveState === "saved") savePointUsageCount++;
      if (s.selectedAlternativeId) advanceChoiceUsageCount++;
    }
  }

  // Note: activity-category grouping requires the configuration catalog; the
  // caller (application layer) enriches countsByCurrentActivityCategory and
  // countsByNextActivityCategory with catalog lookups. The aggregate stays
  // identifier-free either way (FR-030).
  return {
    windowDays,
    windowStart: isoDateFromEpoch(windowStartMs, offset),
    windowEnd: isoDateFromEpoch(windowEndMs, offset),
    timezone,
    eligibleCompletedCount,
    distinctActiveDays: activeDays.size,
    countsByOutcome,
    countsByCurrentActivityCategory: {},
    countsByNextActivityCategory: {},
    countsByTimeOfDayBucket,
    savePointUsageCount,
    advanceChoiceUsageCount,
    sampleSize,
    schemaVersion: 1,
  };
}

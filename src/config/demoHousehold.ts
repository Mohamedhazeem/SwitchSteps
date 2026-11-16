// Demo household (T063) — preconfigured seed so the 30-second demo needs no
// live typing. Matches the extended-demo requirement: ≥8 eligible completions
// across ≥3 distinct local dates so the routine-review gate passes.

import type { ParentConfiguration, Session } from "@/domain/types";

export const DEMO_CONFIG: ParentConfiguration = {
  id: "household",
  activityCatalog: [{ id: "demo-current", label: "Video game", category: "creative", saveRelevant: true }],
  defaultDurationMinutes: 30,
  warningThresholdMinutes: 2,
  extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
  tone: "calm",
  approvedAlternatives: [
    { id: "demo-alt-1", label: "Lego time", category: "creative", saveRelevant: false },
    { id: "demo-alt-2", label: "Story book", category: "reading", saveRelevant: false },
    { id: "demo-alt-3", label: "Backyard play", category: "outdoor", saveRelevant: false },
  ],
  cloudFallbackConsent: true, // demo household consents so the hybrid path is demoable
  cloudAnalysisConsent: true,
  schemaVersion: 1,
  createdAt: "2026-11-15T09:00:00.000+01:00",
  updatedAt: "2026-11-15T09:00:00.000+01:00",
};

/**
 * Ten completed transitions across five distinct calendar days (relative to
 * `now`) — the routine-review gate (8 across ≥3 days) passes deterministically.
 * Neutral outcome labels only; no identifiers, no free-form notes.
 */
export function demoHistory(now: number): Session[] {
  const sessions: Session[] = [];
  // Two sessions on each of five distinct local calendar days → ten completed
  // transitions across five days, so the routine-review gate (>=8 across >=3
  // days) passes deterministically. (Slice 11 fix: the earlier loop produced
  // ten sessions on only two days, which failed the >=3-day gate.)
  const dayOffsets = [1, 2, 3, 4, 5];
  const hours = [10, 16];
  let i = 0;
  for (const d of dayOffsets) {
    for (const h of hours) {
      const end = now - d * 24 * 60 * 60_000 - (20 - h) * 60 * 60_000;
      sessions.push({
        sessionId: `demo-session-${++i}`,
        activityId: "demo-current",
        activityLabel: "Video game",
        plannedDurationMinutes: 30,
        extensionMinutes: i % 3 === 0 ? 10 : 0,
        endTimestamp: end,
        state: "COMPLETED",
        extensionCount: i % 3 === 0 ? 1 : 0,
        difficulty: "unknown",
        saveState: i % 2 === 0 ? "saved" : "not_applicable",
        selectedAlternativeId: i % 2 === 0 ? "demo-alt-1" : "demo-alt-2",
        confirmedNextActivityStartedAt: end,
        outcome: { outcome: i % 3 === 0 ? "extended_completed" : "completed", endedAt: end + 5 * 60_000 },
      });
    }
  }
  return sessions;
}

/** 30-second primary demo script (spec §30-Second Demo Script). */
export const DEMO_SCRIPT = [
  { t: "0–4s", action: "Open the preconfigured active session (2 minutes remaining); countdown + warning visible." },
  { t: "4–10s", action: "Generate the transition plan; show the actual source chip (ON DEVICE / IN CLOUD per recorded gate evidence)." },
  { t: "10–17s", action: "Acknowledge the save point." },
  { t: "17–24s", action: "Select an approved next activity." },
  { t: "24–30s", action: "Confirm “We started this activity”; show the recorded outcome in history." },
] as const;

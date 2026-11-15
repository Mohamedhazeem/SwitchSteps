// Countdown math (T020) — pure epoch arithmetic over the persisted end timestamp
// (FR-008). Never decrementing counters; DST/timezone immune by construction.
// Anomalous restored sessions are flagged for a parent decision (FR-018), never
// silently re-timed.

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Remaining time in ms; goes negative after the end (parent decides, EC-18). */
export function computeRemainingMs(endTimestamp: number, now: number): number {
  return endTimestamp - now;
}

/** Warning threshold crossed? (FR-009; the save-point step opens immediately.) */
export function isWarningDue(remainingMs: number, warningThresholdMinutes: number): boolean {
  return remainingMs <= warningThresholdMinutes * MINUTE_MS;
}

/** MM:SS display; negative remaining clamps to 00:00 for display only (EC-18). */
export function formatCountdown(remainingMs: number): string {
  const clamped = Math.max(0, remainingMs);
  const totalSeconds = Math.floor(clamped / 1000);
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const ss = String(totalSeconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** Whole minutes for prompt wording ("about N minutes left"), ceiled. */
export function remainingMinutesCeiling(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / MINUTE_MS));
}

/**
 * FR-018: detect restored sessions whose timestamps are inconsistent with the
 * current clock. Two anomalies matter:
 *  - expired more than a day ago without a recorded outcome (clock jumped
 *    forward, device was off, or the tab was abandoned);
 *  - end timestamp implausibly far in the future (clock jumped backwards).
 * In both cases the parent is asked to resume, complete, or cancel — elapsed
 * time is never invented.
 */
export function detectClockAnomaly(input: {
  now: number;
  endTimestamp: number;
  plannedDurationMinutes: number;
}): boolean {
  const { now, endTimestamp, plannedDurationMinutes } = input;
  const maxPlausibleDurationMs = (plannedDurationMinutes + DEFAULT_MAX_EXTENSION_MINUTES) * MINUTE_MS;

  if (now > endTimestamp + DAY_MS) return true; // expired long ago, outcome unrecorded
  if (endTimestamp - now > maxPlausibleDurationMs + DAY_MS) return true; // clock jumped backwards
  return false;
}

const DEFAULT_MAX_EXTENSION_MINUTES = 15;

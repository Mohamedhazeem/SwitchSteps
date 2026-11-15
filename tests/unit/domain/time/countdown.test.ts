// T016 — Countdown/time math (TDD, written before src/domain/time/countdown.ts).
// FR-008: persisted end timestamp is the sole source of truth. EC-15…19, SC-007.
import { describe, expect, it } from "vitest";
import {
  computeRemainingMs,
  detectClockAnomaly,
  formatCountdown,
  isWarningDue,
  remainingMinutesCeiling,
} from "@/domain/time/countdown";

const MINUTE = 60_000;
// 2026-11-15T12:00:00Z
const NOW = Date.UTC(2026, 10, 15, 12, 0, 0);

describe("computeRemainingMs (FR-008)", () => {
  it("derives remaining time from the persisted end timestamp only", () => {
    expect(computeRemainingMs(NOW + 30 * MINUTE, NOW)).toBe(30 * MINUTE);
    expect(computeRemainingMs(NOW + 30 * MINUTE, NOW + 10 * MINUTE)).toBe(20 * MINUTE);
  });

  it("goes negative after the end without clamping (parent decides, EC-18)", () => {
    expect(computeRemainingMs(NOW - 5 * MINUTE, NOW)).toBe(-5 * MINUTE);
  });

  it("is immune to DST transitions (pure epoch math, EC-17)", () => {
    // Europe/Berlin: 2026-03-29 02:00 → DST start. 60 wall minutes = 60 epoch minutes here.
    const before = Date.UTC(2026, 2, 29, 0, 30); // 01:30 CET (UTC+1)
    const end = before + 60 * MINUTE; // 02:30 CEST (UTC+2) — wall clock skipped an hour
    expect(computeRemainingMs(end, before)).toBe(60 * MINUTE);
    expect(computeRemainingMs(end, before + 30 * MINUTE)).toBe(30 * MINUTE);
  });

  it("is immune to the client timezone changing (epoch-based, EC-17)", () => {
    const end = NOW + 25 * MINUTE;
    expect(computeRemainingMs(end, NOW + 5 * MINUTE)).toBe(20 * MINUTE);
  });
});

describe("isWarningDue (FR-009, clarified threshold-crossing trigger)", () => {
  it("fires when remaining time reaches the threshold", () => {
    expect(isWarningDue(2 * MINUTE, 2)).toBe(true);
    expect(isWarningDue(2 * MINUTE - 1, 2)).toBe(true);
    expect(isWarningDue(2 * MINUTE + 1, 2)).toBe(false);
  });
});

describe("formatCountdown / remainingMinutesCeiling", () => {
  it("formats MM:SS and caps negative display at zero (parent decides next)", () => {
    expect(formatCountdown(125_000)).toBe("02:05");
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(-30_000)).toBe("00:00");
  });

  it("ceils fractional minutes for prompt wording", () => {
    expect(remainingMinutesCeiling(90_000)).toBe(2);
    expect(remainingMinutesCeiling(120_000)).toBe(2);
  });
});

describe("detectClockAnomaly (FR-018, EC-17)", () => {
  const planned = 30; // minutes

  it("flags sessions expired more than a day ago without an outcome", () => {
    expect(detectClockAnomaly({ now: NOW, endTimestamp: NOW - 25 * 60 * MINUTE, plannedDurationMinutes: planned })).toBe(true);
  });

  it("flags an implausibly far end timestamp (clock jumped backwards)", () => {
    expect(detectClockAnomaly({ now: NOW, endTimestamp: NOW + 25 * 60 * MINUTE, plannedDurationMinutes: planned })).toBe(true);
  });

  it("accepts normal in-progress and freshly-expired sessions", () => {
    expect(detectClockAnomaly({ now: NOW, endTimestamp: NOW + 10 * MINUTE, plannedDurationMinutes: planned })).toBe(false);
    expect(detectClockAnomaly({ now: NOW, endTimestamp: NOW - 10 * MINUTE, plannedDurationMinutes: planned })).toBe(false);
  });
});

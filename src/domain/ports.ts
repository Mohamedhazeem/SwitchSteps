// Domain-owned port interfaces (constitution VII): the inner layer defines the
// boundary; adapters in src/adapters implement these. No implementations here.

export interface LocalDate {
  /** yyyy-mm-dd in the family's local calendar. */
  isoDate: string;
  year: number;
  month: number; // 1–12
  day: number; // 1–31
  /** 0–23, local time. */
  hour: number;
}

export interface Clock {
  /** Epoch milliseconds. */
  now(): number;
  /** The family's local calendar date for the given epoch ms (defaults to now). */
  localDate(epochMs?: number): LocalDate;
  /** IANA timezone identifier, e.g. "Europe/Berlin" (FR-030). */
  timezone(): string;
  /** The UTC offset in minutes for the given epoch ms (DST-aware, EC-17). */
  utcOffsetMinutes(epochMs?: number): number;
}

/** ISO-8601 local timestamp with UTC offset (pure; works with any Clock). */
export function toLocalIsoWithOffset(clock: Clock, epochMs?: number): string {
  const ms = epochMs ?? clock.now();
  const offset = clock.utcOffsetMinutes(ms);
  const sign = offset < 0 ? "-" : "+";
  const abs = Math.abs(offset);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  const shifted = new Date(ms + offset * 60_000);
  const iso = shifted.toISOString().replace("Z", "");
  return `${iso}${sign}${hh}:${mm}`;
}

// ── AI ports (contracts/ports.md; contracts/ai-contracts.md) ──────────────

export interface ActivityRef {
  id: string;
  label: string;
  category?: string;
}

export interface TransitionPlanRequest {
  /** Optional age band (FR-002); omitted when unset. */
  ageBand?: string;
  currentActivity: ActivityRef;
  /** smooth | bumpy | unknown (clarified 2026-11-15). */
  difficulty: "smooth" | "bumpy" | "unknown";
  /** needs_save_point | saved | not_applicable (contracts §1). */
  progressState: "needs_save_point" | "saved" | "not_applicable";
  /** App-computed (FR-020). */
  minutesRemaining: number;
  allowedNextActivities: ActivityRef[];
  tone: import("./types").Tone;
  /** Optional parent/child pre-selection to steer template wording (never auto-selected). */
  preferredNextActivityId?: string;
}

export interface TransitionPlanner {
  /** Resolves when a validated plan is available; never throws past deadline (FR-025). */
  generatePlan(request: TransitionPlanRequest, signal?: AbortSignal): Promise<import("./types").TransitionPlanResult>;
  readiness(): Promise<import("./types").ReadinessState>;
  /** User-activation-gated model preparation (research D5). */
  prepare(onProgress?: (p: number) => void): Promise<void>;
}

/** Aggregate-only request payload (contracts/ai-contracts.md §3). */
export interface AggregatePayload {
  windowDays: number;
  window: { startDate: string; endDate: string; timezone: string };
  eligibleCompletedCount: number;
  distinctActiveDays: number;
  countsByOutcome: Record<string, number>;
  countsByCurrentActivityCategory: Record<string, number>;
  countsByNextActivityCategory: Record<string, number>;
  countsByTimeOfDayBucket: Record<string, number>;
  savePointUsageCount: number;
  advanceChoiceUsageCount: number;
  sampleSize: number;
}

export interface RoutineAnalyst {
  analyze(payload: AggregatePayload, signal?: AbortSignal): Promise<import("./types").RoutineReport>;
}

/** Pure mapping: AggregatedSummary → contracts §3 payload (T069 consumers). */
export function toAggregatePayload(s: import("./types").AggregatedSummary): AggregatePayload {
  return {
    windowDays: s.windowDays,
    window: { startDate: s.windowStart, endDate: s.windowEnd, timezone: s.timezone },
    eligibleCompletedCount: s.eligibleCompletedCount,
    distinctActiveDays: s.distinctActiveDays,
    countsByOutcome: s.countsByOutcome,
    countsByCurrentActivityCategory: s.countsByCurrentActivityCategory,
    countsByNextActivityCategory: s.countsByNextActivityCategory,
    countsByTimeOfDayBucket: s.countsByTimeOfDayBucket,
    savePointUsageCount: s.savePointUsageCount,
    advanceChoiceUsageCount: s.advanceChoiceUsageCount,
    sampleSize: s.sampleSize,
  };
}

export interface ConfigRepository {
  load(): Promise<import("./types").ParentConfiguration | null>;
  save(c: import("./types").ParentConfiguration): Promise<void>;
}

export interface SessionRepository {
  /** Non-terminal session or null (FR-039 rehydration). */
  active(): Promise<import("./types").Session | null>;
  /** Idempotent overwrite by sessionId (FR-038). */
  save(s: import("./types").Session): Promise<void>;
  /**
   * Atomic check-and-claim of the single active session inside one IndexedDB
   * transaction — cross-tab races resolve to "conflict" instead of duplicate
   * ACTIVE sessions (FR-039, EC-26).
   */
  claimActive(s: import("./types").Session): Promise<"claimed" | "conflict">;
  append(event: import("./types").TransitionEvent): Promise<"stored" | "duplicate">;
  history(): Promise<import("./types").Session[]>;
  /** Versioned, re-importable JSON export (FR-040). */
  export(): Promise<import("./types").ExportFile>;
  /** Confirmed deletion of all local records (FR-040). */
  deleteAll(): Promise<void>;
}

export interface AggregateRepository {
  save(s: import("./types").AggregatedSummary): Promise<void>;
  latest(windowDays: import("./types").ReportingWindowDays): Promise<import("./types").AggregatedSummary | null>;
  deleteAll(): Promise<void>;
}

export interface ReportRepository {
  save(r: import("./types").RoutineReport): Promise<void>;
  list(): Promise<import("./types").RoutineReport[]>;
  deleteAll(): Promise<void>;
}

export interface PendingRequestRepository {
  find(windowDays: import("./types").ReportingWindowDays): Promise<import("./types").PendingReviewRequest | null>;
  put(p: import("./types").PendingReviewRequest): Promise<void>;
}

export interface Repositories {
  config: ConfigRepository;
  sessions: SessionRepository;
  reports: ReportRepository;
  pendingRequests: PendingRequestRepository;
  aggregates: AggregateRepository;
}

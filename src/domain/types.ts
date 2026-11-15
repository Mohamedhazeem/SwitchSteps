// Domain types and entities (T008) — data-model.md is the source of truth.
// Every numeric bound below is quoted verbatim from data-model.md; the runtime
// defaults that parametrise them live in src/config/models.ts.

import type { ACTIVITY_CATEGORIES, AGE_BANDS, TONES } from "@/config/models";

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];
export type AgeBand = (typeof AGE_BANDS)[number];
export type Tone = (typeof TONES)[number];
export type Difficulty = "smooth" | "bumpy" | "unknown";

export interface Activity {
  /** UUIDv4 — unique within household (FR-004). */
  id: string;
  /** Non-empty, no PII, plain text (data-model.md). */
  label: string;
  category: ActivityCategory;
  /** Drives SAVE_POINT_PENDING vs direct selection (FR-011). */
  saveRelevant: boolean;
}

/** Screen activity currently being transitioned away from. */
export type ScreenActivity = Activity;

export interface ExtensionPolicy {
  /** 0–5, default 2 (FR-010 / data-model.md). */
  maxCount: number;
  /** 1–30 minutes each, default 15 (FR-010 / data-model.md). */
  maxMinutesEach: number;
}

export interface ParentConfiguration {
  /** Singleton id — exactly one household configuration (data-model.md). */
  readonly id: "household";
  activityCatalog: Activity[];
  defaultDurationMinutes: number; // 5…120, default 30 (FR-001)
  warningThresholdMinutes: number; // 1…30, default 2 (FR-009)
  extensionPolicy: ExtensionPolicy;
  optionalAgeBand?: AgeBand; // controlled list, optional (FR-002)
  tone: Tone; // "calm" | "encouraging" (FR-003)
  approvedAlternatives: Activity[]; // 1–8; unique IDs; non-empty labels ≤40 chars (FR-004)
  cloudFallbackConsent: boolean; // default false (FR-005)
  cloudAnalysisConsent: boolean; // default false, independent (FR-005)
  /** FR-046 audit trail (data-model ConsentChangeRecord); additive. */
  consentHistory?: ConsentChangeRecord[];
  schemaVersion: number;
  createdAt: string; // ISO-8601 local timestamp with UTC offset
  updatedAt: string;
}

export type SessionState =
  | "CONFIGURED"
  | "ACTIVE"
  | "WARNING_DUE"
  | "SAVE_POINT_PENDING"
  | "PROGRESS_CONFIRMED"
  | "ALTERNATIVE_SELECTION"
  | "COMPLETED"
  | "EXTENDED"
  | "CANCELLED"
  | "ABANDONED"
  | "SAVE_NOT_POSSIBLE";

export type SaveState = "saved" | "not_applicable" | "not_possible" | "unset";

export type OutcomeLabel = "completed" | "extended_completed" | "cancelled" | "abandoned";

export interface TerminalOutcome {
  outcome: OutcomeLabel;
  endedAt: number; // epoch ms
}

export interface Session {
  /** UUIDv4 (data-model.md). */
  readonly sessionId: string;
  activityId: string;
  activityLabel: string;
  plannedDurationMinutes: number;
  extensionMinutes: number;
  /** Persisted target end timestamp — sole countdown source (FR-008). */
  endTimestamp: number;
  state: SessionState;
  /** integer ≤ extensionPolicy.maxCount (FR-010). */
  extensionCount: number;
  /** Default "unknown"; set at generation time (clarified 2026-11-15). */
  difficulty: Difficulty;
  outcome?: TerminalOutcome;
  saveState: SaveState;
  selectedAlternativeId?: string;
  confirmedNextActivityStartedAt?: number;
}

export type TransitionEventType =
  | "SESSION_STARTED"
  | "WARNING_DUE"
  | "EXTENSION_REQUESTED"
  | "SAVE_CONFIRMED"
  | "SAVE_NOT_POSSIBLE_ACK"
  | "ALTERNATIVE_SELECTED"
  | "TRANSITION_COMPLETED"
  | "SESSION_CANCELLED"
  | "SESSION_ABANDONED"
  | "PLAN_GENERATED"
  | "TEMPLATE_SHOWN"
  | "CORRECTION_RECORDED";

export type PlanProvenance =
  | "on_device"
  | "in_cloud"
  | "local_only"
  | "cloud_only"
  | "template"
  | "not_confirmed";

export interface TransitionEventBase {
  /** UUIDv4 — stable (FR-038). */
  eventId: string;
  sessionId: string;
  /** Duplicate writes are no-ops keyed on this (FR-038). */
  idempotencyKey: string;
  /** epoch ms + local offset captured by the caller's Clock. */
  at: number;
  schemaVersion: number;
}

export type TransitionEvent = TransitionEventBase &
  (
    | { type: "SESSION_STARTED" }
    | { type: "WARNING_DUE" }
    | { type: "EXTENSION_REQUESTED"; minutes: number }
    | { type: "SAVE_CONFIRMED"; state: "saved" | "not_applicable" }
    | { type: "SAVE_NOT_POSSIBLE_ACK" }
    | { type: "ALTERNATIVE_SELECTED"; activityId: string }
    | { type: "TRANSITION_COMPLETED" }
    | { type: "SESSION_CANCELLED" }
    | { type: "SESSION_ABANDONED" }
    | { type: "PLAN_GENERATED"; provenance: Exclude<PlanProvenance, "template">; suggestedActivityId?: string }
    | { type: "TEMPLATE_SHOWN" }
    | { type: "CORRECTION_RECORDED"; originalEventId: string; reason: string }
  );

export interface TransitionPlan {
  /** 10–140 chars, child-facing (contracts/ai-contracts.md §2). */
  childLine: string;
  /** 10–160 chars, parent-facing. */
  parentLine: string;
  /** 10–120 chars. */
  saveCue: string;
  /** Optional; MUST match the active allowlist if present (FR-023). */
  suggestedActivityId?: string;
}

/** Provenance is metadata only — never a workflow state (spec §State Model). */
export interface TransitionPlanResult {
  plan: TransitionPlan;
  provenance: PlanProvenance;
}

export type ReadinessState = "available" | "downloadable" | "downloading" | "unavailable" | "unknown";

export type ReportingWindowDays = 7 | 14 | 30;

export interface AggregatedSummary {
  windowDays: ReportingWindowDays;
  windowStart: string; // local calendar date, yyyy-mm-dd
  windowEnd: string;
  timezone: string; // IANA ID
  /** Excludes cancelled/abandoned/incomplete records (FR-030). */
  eligibleCompletedCount: number;
  distinctActiveDays: number;
  countsByOutcome: Record<string, number>;
  countsByCurrentActivityCategory: Record<string, number>;
  countsByNextActivityCategory: Record<string, number>;
  countsByTimeOfDayBucket: Record<string, number>;
  savePointUsageCount: number;
  advanceChoiceUsageCount: number;
  sampleSize: number;
  schemaVersion: number;
}

export interface RoutineReportPattern {
  /** ≤200 chars (contracts/ai-contracts.md §4). */
  description: string;
  supportingCount: number;
  sampleSize?: number;
}

export interface RoutineReport {
  /** UUIDv4; retry-safe (FR-035). */
  reportId: string;
  /** One report per request; retries reuse this ID (FR-035). */
  requestId: string;
  /** ≤400, neutral. */
  summary: string;
  /** ≤3 items (contracts §4). */
  patterns: RoutineReportPattern[];
  /** ≤300, exactly one low-risk experiment. */
  experiment: string;
  windowDays: ReportingWindowDays;
  sampleSize: number;
  distinctDays: number;
  /** ≤300, required (FR-032). */
  uncertaintyStatement: string;
  /** Distinct labelling (FR-034). */
  provenance: "ai_report" | "local_descriptive";
  createdAt: number;
}

export interface ConsentChangeRecord {
  changedAt: string;
  from: boolean;
  to: boolean;
  which: "cloudFallbackConsent" | "cloudAnalysisConsent";
}

export interface PendingReviewRequest {
  requestId: string;
  windowDays: ReportingWindowDays;
  /** Aggregate-only payload (contracts §3); stored opaquely by the port. */
  payload: unknown;
  createdAt: number;
  status: "pending" | "completed" | "failed";
}

export interface ConsentChangeRecord {
  changedAt: string;
  from: boolean;
  to: boolean;
}

export type ExportFile = {
  format: "switchsteps-export";
  version: 1;
  exportedAt: string;
  timezone: string;
  household: ParentConfiguration | null;
  sessions: Session[];
  events: TransitionEvent[];
};

# Phase 1 Data Model: SwitchSteps MVP

**Date**: 2026-11-15 · Derived from [spec.md](./spec.md) (FR-001…FR-050, State Model) and [research.md](./research.md). All local stores are versioned and additive; schema version constants live in `src/config/`.

## Entities

### ParentConfiguration (local, IndexedDB `config` store; synced to Firestore profile when signed in)

| Field | Type | Rules |
| --- | --- | --- |
| `id` | `"household"` (singleton) | exactly one |
| `activityCatalog` | `Activity[]` | ≥1 screen activity; controlled categories only |
| `defaultDurationMinutes` | `5…120` | default 30 (FR-001) |
| `warningThresholdMinutes` | `1…30` | default 2 (FR-009) |
| `extensionPolicy` | `{ maxCount: 0…5, maxMinutesEach: 1…30 }` | default `{2, 15}` (FR-010) |
| `optionalAgeBand` | `"3-5" \| "6-8" \| "9-11" \| "12-13" \| unset` | controlled list (FR-002) |
| `tone` | `"calm" \| "encouraging"` | allowlist (FR-003) |
| `approvedAlternatives` | `Activity[]` | 1–8; unique IDs; non-empty labels ≤40 chars (FR-004) |
| `cloudFallbackConsent` | `boolean` | default false (FR-005) |
| `cloudAnalysisConsent` | `boolean` | default false, independent (FR-005) |
| `schemaVersion` | `integer` | migration key |
| `createdAt` / `updatedAt` | ISO-8601 local timestamp with UTC offset | |

### Activity (value object, embedded)

| Field | Type | Rules |
| --- | --- | --- |
| `id` | UUIDv4 | unique within household (FR-004) |
| `label` | string ≤40 | non-empty, no PII, plain text |
| `category` | controlled enum | e.g. `creative`, `physical`, `reading`, `chores`, `social`, `quiet`, `outdoor` |
| `saveRelevant` | boolean | drives SAVE_POINT_PENDING vs direct selection (FR-011) |

### Session (local, IndexedDB `sessions` store)

| Field | Type | Rules |
| --- | --- | --- |
| `sessionId` | UUIDv4 | unique |
| `activityId` / `activityLabel` | ID + ≤40 chars | references catalog |
| `plannedDurationMinutes` / `extensionMinutes` | integer | |
| `endTimestamp` | epoch ms | persisted target; sole countdown source (FR-008) |
| `state` | FSM state | see State Machine below |
| `extensionCount` | integer ≤ maxCount | (FR-010) |
| `difficulty` | `"smooth" \| "bumpy" \| "unknown"` | default unknown; set at generation time |
| `outcome` | terminal record | immutable; see TerminalOutcome |
| `saveState` | `"saved" \| "not_applicable" \| "not_possible" \| unset` | FR-011 |
| `selectedAlternativeId` / `confirmedNextActivityStartedAt` | ID / timestamp | completion requires explicit confirmation (FR-013) |

### TransitionEvent (local, IndexedDB `events` store — append-only)

| Field | Type | Rules |
| --- | --- | --- |
| `eventId` | UUIDv4 | stable (FR-038) |
| `sessionId` | UUIDv4 | FK to session |
| `idempotencyKey` | string | UUID derived from user action; duplicate write is a no-op (FR-038) |
| `type` | enum | `SESSION_STARTED`, `WARNING_DUE`, `EXTENSION_REQUESTED`, `SAVE_CONFIRMED`, `SAVE_NOT_POSSIBLE_ACK`, `ALTERNATIVE_SELECTED`, `TRANSITION_COMPLETED`, `SESSION_CANCELLED`, `SESSION_ABANDONED`, `PLAN_GENERATED`, `TEMPLATE_SHOWN`, `CORRECTION_RECORDED` |
| `at` | epoch ms + local-tz offset | |
| `payload` | typed, minimal | e.g. provenance on `PLAN_GENERATED`/`TEMPLATE_SHOWN` |
| `schemaVersion` | integer | |

### TransitionPlan (ephemeral value; provenance recorded in events)

| Field | Type | Rules |
| --- | --- | --- |
| `childLine` | string 10–140 | required (contract: contracts/ai-contracts.md) |
| `parentLine` | string 10–160 | required |
| `saveCue` | string 10–120 | required |
| `suggestedActivityId` | UUID \| absent | MUST match active allowlist if present (FR-023) |
| `provenance` | `"on_device" \| "in_cloud" \| "local_only" \| "cloud_only" \| "template" \| "not_confirmed"` | metadata only, never a workflow state |

### TerminalOutcome (immutable part of Session)

`"completed" | "extended_completed" | "cancelled" | "abandoned"` + `endedAt` + audit trail; corrections append `CORRECTION_RECORDED` events referencing original `eventId` — never rewrite (FR-014, FR-015, FR-016).

### AggregatedSummary (local, computed on demand; `aggregates` store caches per window)

| Field | Type | Rules |
| --- | --- | --- |
| `windowDays` | `7 \| 14 \| 30` | fixed options (FR-031) |
| `windowStart` / `windowEnd` | local calendar dates + timezone | FR-030 |
| `timezone` | IANA ID | |
| `eligibleCompletedCount` | integer | excludes cancelled/abandoned/incomplete |
| `distinctActiveDays` | integer | distinct local calendar dates of eligible completions |
| `countsByOutcome` / `byCurrentActivityCategory` / `byNextActivityCategory` / `byTimeOfDayBucket` | maps of integers | no identifiers, no free text |
| `savePointUsage` / `advanceChoiceUsage` | integers | |
| `schemaVersion` | integer | |

### RoutineReport (Firestore `users/{uid}/routineReports/{reportId}` + local mirror)

| Field | Type | Rules |
| --- | --- | --- |
| `reportId` | UUIDv4 | unique; retry-safe (FR-035) |
| `requestId` | idempotency UUID | one report per request; retry reuses ID |
| `summary` | string ≤400 | neutral |
| `patterns` | array ≤3 | each `{ description ≤200, supportingCount, sampleSize }` |
| `experiment` | string ≤300 | exactly one, low-risk |
| `windowDays` / `sampleSize` / `distinctDays` | integers | |
| `uncertaintyStatement` | string ≤300 | required (FR-032) |
| `provenance` | `"ai_report" \| "local_descriptive"` | distinct labelling (FR-034) |
| `createdAt` | timestamp | |

### ConsentSettings (inside profile doc + consent-change events locally)

Two independent booleans with change history `{ changedAt, from, to }`; revocation effective for subsequent requests immediately, never retroactive (FR-046).

## Local (IndexedDB) stores — version 1

| Store | Key | Content | Notes |
| --- | --- | --- | --- |
| `config` | `"household"` | ParentConfiguration | singleton |
| `sessions` | `sessionId` | Session + TerminalOutcome | index on `state` |
| `events` | `eventId` | TransitionEvent | indexes `sessionId`, `idempotencyKey` (unique), `at` |
| `aggregates` | `windowDays` | cached AggregatedSummary | recomputable |
| `reports` | `reportId` | RoutineReport mirror | for offline history of cloud reports |
| `pendingReviewRequests` | `requestId` | in-flight/retry payloads | survives offline |

Migration policy: forward-only, additive; migration failure → explicit recovery state, no data destruction (FR-037); corrupt records quarantined with an audit event.

## Firestore documents (owner-only rules, research.md D9)

- `users/{uid}`: profile — locale/timezone, consent flags, schema version, timestamps.
- `users/{uid}/routineReports/{reportId}`: RoutineReport only. Raw transition events are never uploaded (FR-041).

## Export JSON format (FR-040)

`{ format: "switchsteps-export", version: 1, exportedAt, timezone, household: {config…}, sessions: […], events: […] }` — versioned, human-readable, re-importable; CSV is not produced (clarified 2026-11-15).

## State Machine (formal)

States: `CONFIGURED, ACTIVE, WARNING_DUE, SAVE_POINT_PENDING, PROGRESS_CONFIRMED, ALTERNATIVE_SELECTION, COMPLETED, EXTENDED, CANCELLED, ABANDONED, SAVE_NOT_POSSIBLE`.
Transitions and invariants per spec §State Model, including the clarified rule: save-point step triggers on crossing the warning threshold (countdown continues); `EXTENDED` and `SAVE_NOT_POSSIBLE` are transitional records; terminal states immutable; `TEMPLATE` provenance is event metadata. Implementation: pure reducer `transition(state, event) -> { state, events[] } | IllegalTransitionError` in `src/domain/session/`, table-driven, exhaustively unit-tested (TDD, Slice 2).

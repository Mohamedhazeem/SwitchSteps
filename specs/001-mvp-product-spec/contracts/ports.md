# Contract: Domain Ports (Interfaces)

**Date**: 2026-11-15 · Constitution Principles VI–VII (SOLID / Clean Architecture): the domain and application layers depend only on these ports; adapters in `src/adapters/*` implement them; every port has a deterministic test double. Signatures are TypeScript (strict) and normative for `src/domain`/`src/application`.

## TransitionPlanner (Job A port)

```ts
interface TransitionPlanRequest {
  ageBand?: AgeBand; currentActivity: ActivityRef; difficulty: Difficulty;
  progressState: ProgressState; minutesRemaining: number;
  allowedNextActivities: ActivityRef[]; tone: Tone;
}
type PlanProvenance = "on_device" | "in_cloud" | "local_only" | "cloud_only" | "template" | "not_confirmed";
interface TransitionPlanResult { plan: TransitionPlan; provenance: PlanProvenance; }

interface TransitionPlanner {
  /** Resolves when a validated plan is available; never throws past deadline (FR-025). */
  generatePlan(request: TransitionPlanRequest, signal: AbortSignal): Promise<TransitionPlanResult>;
  readiness(): Promise<ReadinessState>;  // "available" | "downloadable" | "downloading" | "unavailable" | "unknown"
  prepare(onProgress?: (p: number) => void): Promise<void>;  // user-activation-gated (research D5)
}
```

Implementations: `FirebaseHybridPlanner` (consent-gated mode per FR-021), `TemplatePlanner` (deterministic, always succeeds), `ScriptedPlanner` (test double: canned/slow/failing/garbage responses).

## RoutineAnalyst (Job B port)

```ts
interface RoutineAnalyst {
  analyze(payload: AggregatePayload, signal: AbortSignal): Promise<RoutineReport>; // validated report
}
```

Implementations: `FirebaseCloudAnalyst` (`ONLY_IN_CLOUD`), `ScriptedAnalyst` (test double). The gate (FR-031) lives in `domain/aggregation`, NOT in the adapter — no adapter can bypass it because application code calls the gate first.

## SessionWorkflow (domain)

```ts
type TransitionEvent =
  | { type: "SESSION_STARTED"; at: number } | { type: "WARNING_DUE"; at: number }
  | { type: "EXTENSION_REQUESTED"; minutes: number; at: number }
  | { type: "SAVE_CONFIRMED"; state: "saved" | "not_applicable"; at: number }
  | { type: "SAVE_NOT_POSSIBLE_ACK"; at: number }
  | { type: "ALTERNATIVE_SELECTED"; activityId: string; at: number }
  | { type: "TRANSITION_COMPLETED"; at: number }
  | { type: "SESSION_CANCELLED" | "SESSION_ABANDONED"; at: number };

type TransitionResult = { ok: true; state: SessionState; events: TransitionEvent[] }
                      | { ok: false; reason: IllegalTransitionReason };

interface SessionWorkflow {
  transition(state: SessionState, event: TransitionEvent, ctx: SessionContext): TransitionResult;
}
```

Pure, table-driven, no I/O (FR-015 immutable terminals, FR-013 completion semantics). `SessionContext` supplies policy (extension limits, save-relevance) from configuration.

## Repositories (persistence ports)

```ts
interface ConfigRepository { load(): Promise<ParentConfiguration | null>; save(c: ParentConfiguration): Promise<void>; }
interface SessionRepository {
  active(): Promise<Session | null>;                 // rehydration (FR-039)
  save(s: Session): Promise<void>;                   // idempotent by sessionId
  append(event: TransitionEvent & { eventId: string; idempotencyKey: string }): Promise<"stored" | "duplicate">;
  history(range?: DateRange): Promise<Session[]>;
  deleteAll(): Promise<void>;                        // confirmed deletion (FR-040)
  export(): Promise<ExportFile>;                     // versioned JSON (FR-040)
}
interface AggregateRepository { compute(windowDays: 7 | 14 | 30): Promise<AggregatedSummary>; cache(s: AggregatedSummary): Promise<void>; }
```

Implementations: `IndexedDbConfig/Session/AggregateRepository` (+ migrations, quarantine), `InMemoryRepositories` (tests), `ExportSerializer` (pure).

## Cloud ports

```ts
interface ProfilePort { load(): Promise<CloudProfile | null>; save(p: CloudProfile): Promise<void>; deleteAccount(): Promise<void>; }
interface ReportRepositoryPort { save(r: RoutineReport): Promise<void>; list(): Promise<RoutineReport[]>; deleteAll(): Promise<void>; }
interface AuthPort { user(): Promise<ParentUser | null>; signIn(): Promise<ParentUser>; signOut(): Promise<void>; onChange(cb: (u: ParentUser | null) => void): () => void; }
```

Implementations: Firebase adapters (rules enforce owner-only access server-side — research D9); `InMemoryAuth/Profile` for tests. Sign-out/account switch are data-isolation boundaries (FR-047).

## Platform ports

```ts
interface Clock { now(): number; localDate(d?: number): LocalDate; timezone(): string; }   // injectable for time tests (EC-17)
interface AppLifecycle { onVisible/onFocus/onReload(cb: () => void): () => void; }          // FR-008 recompute triggers
interface AvailabilityProbe { availability(): Promise<ReadinessState>; }                     // EC-01…EC-08
interface NotificationPort { requestPermissionAfterUserAction(): Promise<"granted" | "denied" | "unsupported">; } // FR-017
```

**Layering rule (constitution VII)**: `domain/*` imports nothing from `adapters/`, `ui/`, `firebase/*`, or DOM globals; `application/*` composes ports only; the composition root wires real adapters in `src/app/layout.tsx` via `src/ui/AppProviders.tsx` (client-side, per plan.md structure) and in tests.

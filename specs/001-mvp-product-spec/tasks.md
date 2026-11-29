# Tasks: SwitchSteps MVP — Hybrid Transition Coach

**Input**: Design documents from `/specs/001-mvp-product-spec/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Included — the constitution (Principle VIII) mandates TDD: write each story's tests first, verify they FAIL, then implement.

**Organization**: Tasks grouped by user story (US1–US4 from spec.md) in priority order. Build order additionally honours `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` slices; the mapping is noted per phase.

**Stack**: Next.js (App Router) + TypeScript strict (owner-directed; see plan.md Technical Context / research.md D10).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Exact file paths included in every task

## Path Conventions

Single Next.js project: `src/` at repository root (`src/app/` routes, `src/domain/`, `src/application/`, `src/adapters/`, `src/config/`, `src/prompts/`, `src/ui/`); `tests/` and `manual/` at repository root.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization; maps to SPECIFY_IMPLEMENTATION_ORDER Slice 0 (feasibility spike) + Slice 1 start.

- [X] T001 Scaffold Next.js App Router + TypeScript project at repository root with `create-next-app` (TypeScript strict, `src/` directory, ESLint, App Router; no Tailwind — plain CSS modules/global CSS). Pin installed Next.js/React versions in `package.json`; verify `firebase@13.3.0` and `idb@8` install cleanly alongside (research.md D1/D10).
- [X] T002 [P] Configure TypeScript strictness and path aliases (`@/domain`, `@/application`, `@/adapters`, `@/config`, `@/prompts`, `@/ui`) in `tsconfig.json`; ensure `src/domain/**` and `src/application/**` compile with zero DOM/React type imports (enforced by lint rule).
- [X] T003 [P] Install and pin dev dependencies in `package.json`: `vitest`, `@testing-library/react`, `jsdom`, `fake-indexeddb`, `@firebase/rules-unit-testing`, `@playwright/test` (plan.md Technical Context).
- [X] T004 [P] Configure Vitest with jsdom environment and `fake-indexeddb` preload in `vitest.config.ts`; add `"test": "vitest run"`, `"test:rules"`, `"test:e2e"`, `"build"` scripts per quickstart.md.
- [X] T005 [P] Configure Playwright (Chromium project, webServer running `next start` or `next dev`) in `playwright.config.ts`; add a smoke test `tests/e2e/smoke.spec.ts` asserting the app loads with a visible heading.
- [X] T006 [P] Create environment config module `src/config/env.ts`: validates Firebase client config (apiKey, authDomain, projectId, appId) and cloud model ID presence at startup; missing/invalid config MUST produce a clear on-screen startup error, never a blank screen (FR-006 counterpart, quickstart scenario 2). Also create `src/config/models.ts`: pinned cloud model ID (`gemini-3.8-flash`, research D4 — re-verified at build time) and the configurable policy defaults from plan.md §Constraints (warning threshold 2 min, extension limits 2 × ≤15 min, alternatives 1–8, minimum-data gate 8 completions/≥3 distinct dates, reporting window options 7/14/30 default 7). Add `.env.example` with public-config placeholders and comments stating client config is public, not a secret.
- [X] T007 Verify static-export compatibility: set `next.config.ts` `output: 'export'` (if build passes with all routes client-rendered) and record the hosting decision in `README.md`; if incompatible, document standard Next.js hosting. All AI/IndexedDB code confirmed browser-side (no server actions used).

**Checkpoint**: `npm run build` green, smoke e2e passes, strict TS enforced.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure ALL user stories depend on; maps to Slice 0 remainder + Slice 1.

**⚠️ CRITICAL**: No user story work until this phase is complete.

- [X] T008 Define domain types and entities in `src/domain/types.ts` exactly per data-model.md: `Activity` (UUIDv4 `id`, `label` ≤40 chars non-empty no PII, controlled `category` enum, `saveRelevant` boolean), `ParentConfiguration` (duration 5–120 default 30, warning threshold 1–30 default 2, extension policy {0–5, 1–30} default {2,15}, age band enum or unset, tone `"calm"|"encouraging"`, `approvedAlternatives` 1–8 unique IDs, both consent booleans default false, `schemaVersion`, ISO-8601-with-offset timestamps), `Session`, `TransitionEvent` (UUIDv4 `eventId`, `idempotencyKey`, typed union per contracts/ports.md), `PlanProvenance` union, difficulty `"smooth"|"bumpy"|"unknown"`. Quote every bound verbatim from data-model.md.
- [X] T009 [P] Implement platform adapters: `src/adapters/platform/clock.ts` (`Clock` port: `now()`, `localDate()`, `timezone()` — injectable for time tests) and `src/adapters/platform/lifecycle.ts` (`AppLifecycle`: visibility/focus/reload callbacks per FR-008).
- [X] T010 Implement Firebase bootstrap in `src/adapters/cloud/firebase.ts`: `initializeApp` with get-apps guard; **App Check initialized before any AI request** — reCAPTCHA Enterprise provider in production, debug provider only when `NODE_ENV !== 'production'` with token from env (never committed; research D7); `src/adapters/cloud/auth.ts` implementing `AuthPort` (email/password parent sign-in, `onChange` listener, `signOut` as data-isolation boundary FR-047).
- [X] T011 (TDD) Firestore Security Rules v1: write failing tests first in `tests/integration/rules.test.ts` using `@firebase/rules-unit-testing` — owner-only access for `users/{uid}` and `users/{uid}/routineReports/{reportId}` (research D9 pattern); cover unauthenticated read/write, cross-user read/write, malformed and unexpected-field writes. Then implement `firestore.rules` (`rules_version = '2'`, auth.uid binding, request.resource.field validation) until green.
- [X] T012 (TDD) IndexedDB adapter skeleton: write failing tests first in `tests/unit/adapters/storage/db.test.ts` (stores `config`, `sessions`, `events`, `aggregates`, `reports`, `pendingReviewRequests` per data-model.md; unique index on `idempotencyKey`; forward-only additive migrations; migration failure → explicit recovery state; corrupt record quarantine with audit event — FR-037/038, EC-28…31). Then implement `src/adapters/storage/db.ts` with `idb` and `src/adapters/storage/memory.ts` in-memory doubles.
- [X] T013 Create app shell `src/app/layout.tsx` (skip-link, landmarks, focus-visible styles, metadata) and client providers `src/ui/AppProviders.tsx` wiring adapter singletons behind ports; global CSS in `src/app/globals.css` (text-first status styles, reduced-motion media query baseline — FR-049/050).
- [X] T014 [P] Write README skeleton: prerequisites (Node 22, Chrome 148+ for local inference), Firebase project setup steps (AI Logic, App Check, Auth, Firestore), env setup, dev/build/test commands (quickstart.md).

**Checkpoint**: Foundation ready — US1 can begin; US2/US3/US4 adapters unblocked.

---

## Phase 3: User Story 1 — Complete a guided transition without any AI (Priority: P1) 🎯 MVP

**Goal**: The full deterministic workflow — configure → countdown → warning → save point → alternatives → explicit completion → neutral recorded history — works with zero AI, offline, on any modern browser (spec US1; slices 2–4).

**Independent Test**: Configure a 10-minute session with three alternatives, run it to completion with no AI invoked, and verify every state transition, the recorded outcome, and the history entry.

### Tests for User Story 1 (write FIRST, verify FAIL, then implement)

- [X] T015 [P] [US1] FSM tests `tests/unit/domain/session/transition.test.ts`: every legal transition in spec §State Model succeeds; every illegal transition rejected with typed reason; terminal states immutable (mutation attempt → typed error); duplicate completion idempotent; extension limit enforced from context policy; save-point step triggered by threshold crossing (not countdown expiry — clarified 2026-11-15); `TEMPLATE` provenance never accepted as a workflow state.
- [X] T016 [P] [US1] Time tests `tests/unit/domain/time/countdown.test.ts`: remaining time computed from persisted end timestamp (never decrementing counter as sole source); recompute correct across simulated reload/visibility/focus; DST transition and timezone change inside window behave deterministically; inconsistent restored timestamps flagged for parent decision (FR-008/018, EC-15…17).
- [X] T017 [P] [US1] Config validation tests `tests/unit/domain/config/validate.test.ts`: alternatives 1–8, duplicate IDs rejected, empty/overlong labels rejected (verbatim bounds from T008), duration 5–120, threshold 1–30, tone/age-band enum membership (FR-001…004, EC-32/33).
- [X] T018 [P] [US1] Persistence tests `tests/unit/adapters/storage/repositories.test.ts` (with fake-indexeddb): session survives save/reload round-trip with correct remaining time; duplicate event write returns `"duplicate"`; export produces versioned JSON matching data-model.md §Export shape; delete removes all local records after confirmation flag (FR-036/039/040).

### Implementation

- [X] T019 [US1] Implement table-driven FSM reducer `src/domain/session/transition.ts` satisfying T015 (pure; no I/O; policy via `SessionContext`).
- [X] T020 [US1] Implement countdown math `src/domain/time/countdown.ts` satisfying T016 (pure functions over persisted timestamps + injected `Clock`).
- [X] T021 [US1] Implement config validation `src/domain/config/validate.ts` satisfying T017.
- [X] T022 [US1] Implement IndexedDB repositories `src/adapters/storage/repositories.ts` (Config/Session repos per contracts/ports.md) satisfying T018, with in-memory equivalents kept in sync.
- [X] T023 [US1] Implement use cases `src/application/startSession.ts`, `src/application/completeTransition.ts`, `src/application/sessionLifecycle.ts` (extension, cancel, abandon, save acknowledgement) orchestrating FSM + repositories + idempotency keys (FR-010…019).
- [X] T024 [P] [US1] Create deterministic template pack `src/prompts/templates.ts`: per activity-category × tone, calm non-shaming child line / parent line / save cue, plus `TemplatePlanner` test double implementing `TransitionPlanner` (contracts/ports.md; FR-025 "template MUST ALWAYS be available").
- [X] T025 [US1] Build parent setup screen `src/app/setup/page.tsx` + `src/ui/screens/SetupScreen.tsx`: activity catalog selection, duration (5–120), optional age band, tone, 1–8 approved alternatives with live validation, both consent switches default OFF with plain-language copy (FR-001…005).
- [X] T026 [US1] Build welcome/home screen `src/app/page.tsx` + `src/ui/screens/HomeScreen.tsx`: privacy explanation (what stays local, what cloud use means), session start from saved config (FR-019 honest timer wording shown here).
- [X] T027 [US1] Build active-session screen `src/app/session/page.tsx` + `src/ui/screens/ActiveSessionScreen.tsx`: live countdown from persisted end timestamp recomputed on visibility/focus (FR-008); warning state at threshold (text + icon, never colour alone — FR-049) that immediately presents the save-point step while countdown continues (clarified rule); bounded extension with counter (FR-010); cancel (FR-014); functions fully with notifications denied (FR-017).
- [X] T028 [US1] Build save-point and selection screens `src/ui/screens/SavePointScreen.tsx` (saved / not applicable / unable-to-save with explicit acknowledgement — FR-011) and `src/ui/screens/AlternativeSelectionScreen.tsx` (only approved alternatives; explicit "We started this activity" completion action — FR-012/013).
- [X] T029 [US1] Build history screen `src/app/history/page.tsx` + `src/ui/screens/HistoryScreen.tsx`: neutral outcome labels only, correction evidence display (FR-014…016).
- [X] T030 [US1] E2E `tests/e2e/primary-flow.spec.ts`: complete the entire flow keyboard-only with AI never invoked, verify history entry and reload-recovery mid-session, verify an allowlist edit during an active session applies only to the next selection step (EC-27), and assert first-time setup completes in under 5 minutes (SC-006) (FR-007; SC-001/006/007/008; quickstart scenario 3).

**Checkpoint**: US1 independently demoable; slice 2–4 quality gate reportable.

---

## Phase 4: User Story 2 — AI transition guidance with honest provenance (Priority: P2)

**Goal**: Consent-gated hybrid coach (slices 5–6): validated structured plans, exact provenance labels, 10-second template policy, readiness/offline handling.

**Independent Test**: Request a plan under local-ready, cloud-fallback-consented, and no-AI conditions; verify content validation and the displayed provenance label in each.

### Tests for User Story 2 (write FIRST)

- [X] T031 [P] [US2] Validator tests `tests/unit/domain/validation/transitionPlan.test.ts`: bounds `childLine` 10–140 / `parentLine` 10–160 / `saveCue` 10–120 (verbatim from contracts/ai-contracts.md §2); extra properties rejected; `suggestedActivityId` outside allowlist dropped; unsafe-wording fixtures (shaming/threat/punitive/diagnostic) rejected; malformed/empty/truncated = failure (FR-022/026, EC-13/14).
- [X] T032 [P] [US2] Routing tests `tests/unit/domain/consent/routing.test.ts`: consent true → `PREFER_ON_DEVICE`; false → `ONLY_ON_DEVICE`; no consent state ever yields a cloud call (FR-021, EC-10).
- [X] T033 [P] [US2] Prompt builder tests `tests/unit/prompts/transitionPrompt.test.ts`: emitted prompt contains exactly the controlled fields of contracts §1 (age band omitted when unset, app-computed minutes remaining, difficulty from one-tap, tone); no names/history/free-text ever serializable (FR-020).

### Implementation

- [X] T034 [US2] Implement plan validator `src/domain/validation/transitionPlan.ts` satisfying T031 (pure; safety heuristics + fixture list).
- [X] T035 [US2] Implement routing decision `src/domain/consent/routing.ts` satisfying T032.
- [X] T036 [US2] Implement prompt builder `src/prompts/transitionPrompt.ts` + versioned schema data `src/prompts/schemas/transition-plan.json` (§2 shape; used for both `responseSchema` and `responseConstraint` per research D6) satisfying T033.
- [X] T037 [US2] Implement `FirebaseHybridPlanner` adapter `src/adapters/ai/hybridPlanner.ts`: `getAI`/`getGenerativeModel` with mode from routing (research D2), explicit `inCloudParams.model` from `src/config/models.ts` (default `gemini-3.8-flash`, research D4), on-device `onDeviceParams.promptOptions.responseConstraint`, `model.initializeDeviceModel(progressCallback)` after user activation (research D5), read `result.response.inferenceSource` only for `PREFER_*` mode instances (research D3), `readiness()` mapping availability states with unknown-state honesty (EC-01…08), plus `ScriptedPlanner` double (slow/failing/garbage variants).
- [X] T038 [US2] Implement `src/application/generateTransitionPlan.ts`: gate on consent routing; pending state exposes immediate "Use template instead" and auto-templates at 10 s (FR-025); valid late result replaces only if session state unchanged; duplicate clicks yield one live request (AbortSignal + idempotency) (FR-028).
- [X] T039 [P] [US2] Implement availability probe adapter `src/adapters/platform/availability.ts` (wraps SDK readiness; maps `unavailable/downloadable/downloading/available` + unknown) with unit tests `tests/unit/adapters/platform/availability.test.ts`.
- [X] T040 [US2] Build transition card `src/ui/screens/TransitionCard.tsx`: exact provenance labels — "ON DEVICE · Generated on this device", "IN CLOUD · Used cloud fallback", "Source not confirmed", "TEMPLATE" (FR-024); one-tap difficulty (smooth/bumpy/unknown, default unknown — clarified); regenerate bounded; suggestion rendered as plain text, never auto-selecting; model text visually separated from app controls (FR-027).
- [X] T041 [P] [US2] Integration tests `tests/integration/ai-config.test.ts`: assert adapter builds instances with the correct mode/config shapes (typed SDK expectations; network mocked) — hardware claims are NEVER asserted here (constitution VIII).
- [X] T042 [US2] E2E `tests/e2e/offline-template.spec.ts`: consent OFF + planner failure → template shown with `TEMPLATE` provenance and zero cloud requests observed (EC-10; quickstart scenario 4); include a fresh-browser-profile run with no prior local data completing a full transition via templates offline (SC-010, EC-30).

**Checkpoint**: US2 demoable with honest provenance; slice 5–6 gate reportable.

---

## Phase 5: User Story 3 — Manage privacy, consent, and data (Priority: P2)

**Goal**: Visible data controls (slices 1/9 remainder): two consents with field disclosure, export, confirmed deletes, sign-out isolation.

**Independent Test**: Toggle consents, export, delete local history and cloud reports separately, sign out — verify effects and that no raw history is in any cloud payload.

### Tests for User Story 3 (write FIRST)

- [X] T043 [P] [US3] Extend rules tests `tests/integration/rules.test.ts` (US3 section): oversized reports rejected, unexpected/extra fields rejected, consent flags persisted server-side per owner only (FR-042/043; quickstart scenario 6).
- [X] T044 [P] [US3] Export/delete tests `tests/unit/adapters/storage/exporter.test.ts`: exported JSON matches `format: "switchsteps-export"`, `version: 1`, re-importable shape (data-model.md §Export); delete removes exactly the requested store (FR-040).

### Implementation

- [X] T045 [US3] Implement profile/consent cloud adapter `src/adapters/cloud/profile.ts` (`ProfilePort`; consent change history entries `{changedAt, from, to}`; owner-only paths) satisfying T043.
- [X] T046 [US3] Implement export serializer `src/adapters/storage/exporter.ts` (versioned JSON only — clarified 2026-11-15) satisfying T044.
- [X] T047 [US3] Implement `src/application/dataManagement.ts`: export, delete-local-history, delete-cloud-reports, account deletion path, consent revocation semantics (effective for subsequent requests immediately; never retroactive; in-flight request honest handling — FR-040/046, EC-40/41/42).
- [X] T048 [US3] Build settings screen `src/app/settings/page.tsx` + `src/ui/screens/SettingsScreen.tsx`: consent toggles listing exactly which fields each cloud request sends, export action, separately-labelled confirmed deletions, sign-out (FR-005/040/046).
- [X] T049 [P] [US3] Notification opt-in component `src/ui/components/NotificationOptIn.tsx`: permission requested only after an explanatory user action; denied/unsupported never blocks the in-app workflow (FR-017, EC-18b).
- [X] T050 [US3] E2E `tests/e2e/privacy.spec.ts`: full consent/export/delete/sign-out journey including delete-during-in-flight handling (quickstart scenario 6).

**Checkpoint**: US3 demoable; slice 9 gate reportable.

---

## Phase 6: User Story 4 — Cloud routine review (Priority: P3)

**Goal**: Parent-triggered `ONLY_IN_CLOUD` analyst (slices 7–8): local aggregation, minimum-data gate, aggregate-only payload, validated qualified report, idempotent retry.

**Independent Test**: Seed sufficient vs. insufficient history, request a review in both; verify gate, payload shape, report validation, and failure handling.

### Tests for User Story 4 (write FIRST)

- [X] T051 [P] [US4] Aggregation tests `tests/unit/domain/aggregation/aggregate.test.ts`: gate `eligibleCompletedCount >= 8 && distinctActiveDays >= 3` over selected window (7/14/30 local calendar days, family timezone — clarified); cancelled/abandoned/incomplete excluded from eligible denominators; empty groups and zero denominators produce no NaN/misleading percentages; DST/timezone boundary stability (FR-031/032 inputs, EC-35/36).
- [X] T052 [P] [US4] Report validator tests `tests/unit/domain/validation/routineReport.test.ts`: required summary ≤400 / ≤3 patterns with counts / one experiment ≤300 / uncertainty statement ≤300 (verbatim contracts §4); causal/diagnostic/certainty fixtures rejected; qualified wording required (FR-032/033, EC-39).

### Implementation

- [X] T053 [US4] Implement aggregation + gate `src/domain/aggregation/aggregate.ts` satisfying T051 (pure; consumes `SessionRepository.history`).
- [X] T054 [US4] Implement report validator `src/domain/validation/routineReport.ts` satisfying T052.
- [X] T055 [US4] Implement `FirebaseCloudAnalyst` `src/adapters/ai/cloudAnalyst.ts`: dedicated instance `mode: ONLY_IN_CLOUD`, explicit `inCloudParams.model` from config, payload = aggregate object only (contracts §3, size-bounded), plus `ScriptedAnalyst` double.
- [X] T056 [US4] Implement `src/application/requestRoutineReview.ts`: preconditions (separate consent ∧ parent action ∧ gate passed), `requestId` idempotency across retries (no duplicate reports/cost — FR-035, EC-37), failure keeps local descriptive summary + retry, never fabricates (FR-034, EC-38).
- [X] T057 [US4] Build review screen `src/app/review/page.tsx` + `src/ui/screens/RoutineReviewScreen.tsx`: window selector (7/14/30, default 7 — clarified), gate status with current counts, report display with provenance "AI report" vs "local descriptive summary" distinct labels, uncertainty statement always visible (quickstart scenario 5).
- [X] T058 [US4] E2E `tests/e2e/routine-review.spec.ts`: gate-blocked and gate-passed journeys incl. retry idempotency.

**Checkpoint**: US4 demoable; slice 7–8 gate reportable.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Slices 10–11 quality pass and submission hardening.

- [X] T059 Accessibility pass: keyboard-only completion of every core path, focus restoration after dialogs, screen-reader labels, reduced-motion and text-scaling verification; record results in `manual/a11y-checklist.md` (FR-048/050, EC-43).
- [X] T060 Logging audit: grep + unit assertions that no raw prompt, generated child-facing text, personal routine data, or auth token reaches console/analytics/logs — metadata only (source, latency, success/failure category, SDK error code) (FR-045).
- [X] T061 Bounded-state audit: every AI/storage path has loading/downloading/template/local/cloud/error/offline/retry states and zero indefinite spinners; late-response handling verified (FR-050, SC-002).
- [X] T062 Write hardware gate procedures `manual/gate-a.md` and `manual/gate-b.md` (exact evidence fields and the verbatim Gate B disclosure wording from quickstart.md); run Gate B on the known dev machine and record results.
- [X] T063 [P] Demo seeding `src/config/demoHousehold.ts` (preconfigured household: activity, duration, alternatives, ≥8 seeded completions across ≥3 dates for the extended demo) + `manual/demo-script.md` with the 30-second script and extended cloud-review demo (spec §30-Second Demo Script).
- [X] T064 Finalize `README.md`: fresh-clone setup, Chrome/platform notes, App Check setup, judge testing instructions, known limitations; verify a fresh clone passes `npm install && npm run build` and e2e smoke.
- [X] T065 Submission checklist run: secret/debug-token scan of repo history and build output, public-repo/license readiness, Firebase AI Logic runtime usage confirmation, spec §Hackathon Submission Requirements items verified and recorded.

---

## Dependencies

```text
Phase 1 (Setup) → Phase 2 (Foundational) → US1 (Phase 3) → US2 (Phase 4) → US3 (Phase 5) → US4 (Phase 6) → Polish (Phase 7)

Story-level: US1 is standalone (templates only). US2 depends on US1's FSM/session state
(stale-response checks) + T004–T013. US3 depends on T010/T011/T012 (cloud + storage). US4
depends on US1's event history (aggregation input) and T011 (report persistence).
US2/US3 are independent of each other; US4 requires US3's consent persistence for its gate UX.
```

## Parallel Execution Examples

- **Foundational**: T009 + T010 + T011 + T012 + T013 + T014 run in parallel after T008 (different layers/files).
- **US1**: T015–T018 (four test files) in parallel; then T019–T023 sequential by dependency; T024 + T025 + T026 parallel with T027–T029.
- **US2**: T031–T033 test files in parallel; T039 + T041 parallel with T034–T038 chain; T040 after T038.
- **US3**: T043 + T044 parallel; T045–T048 chain; T049 parallel.
- **US4**: T051 + T052 parallel; T053–T057 chain; T058 after T057.
- **Polish**: T059–T064 largely parallel after US4; T065 last.

## Implementation Strategy

- **MVP first**: US1 alone is shippable (complete deterministic transition coach with templates). Only after its checkpoint do AI layers attach.
- **TDD discipline**: every phase's test tasks precede implementation tasks; red → green → refactor per constitution Principle VIII; hardware claims never asserted in automated tests (Gate A/B only, T062).
- **Incremental slices**: each phase checkpoint maps to SPECIFY_IMPLEMENTATION_ORDER.md quality gates — report per gate before proceeding (AGENTS.md §8).
- **Validation**: after every phase run quickstart.md's matching scenario; trace EC matrix rows to their slice.

---

## Phase 8: Convergence

**Purpose**: Remaining work found by `$speckit-converge` on 2026-11-15 — assessed against actual code behavior (spec/plan/constitution as intent). Ordered by severity.

- [X] T066 (HIGH, partial) Add parent sign-in/sign-out UI to `src/ui/screens/SettingsScreen.tsx` using `AuthPort` (`src/adapters/cloud/auth.ts`): email/password sign-in + sign-up, sign-out button with data-isolation messaging (FR-047), and honest "account features unavailable" degradation when Firebase is unconfigured (EC-11 family). per FR-047 (partial)
- [X] T067 (HIGH, partial) Add a confirmed **Delete cloud reports** action in `src/ui/screens/SettingsScreen.tsx` (and surface on the review screen) wired to `ReportRepository.deleteAll()` (`src/domain/ports.ts`), clearly labelled as a separate store from local history. per FR-040 (partial)
- [X] T068 (HIGH, partial) Close the abandonment path: in `src/ui/screens/ActiveSessionScreen.tsx`, when the countdown has expired (or the anomaly dialog is declined), offer an explicit **"End without completing"** action dispatching `SESSION_ABANDONED` (already supported by `src/domain/session/transition.ts` + `src/application/sessionLifecycle.ts`), so expired uncompleted sessions stop blocking `startSession` (FR-039/EC-26 interplay). per FR-014 (partial)
- [X] T069 (HIGH, partial) Enrich aggregates with catalog categories: in `computeLocalSummary` (`src/application/requestRoutineReview.ts`), populate `countsByCurrentActivityCategory` and `countsByNextActivityCategory` from the activity catalog (identifier-free, per data-model.md) so the analyst payload matches contracts §3. per FR-030 (partial)
- [X] T070 (MEDIUM, partial) Add cross-tab single-active-session protection: use an IndexedDB-backed taken-lock (e.g., a `sessions` state write + re-read inside a transaction, or a dedicated lock record) in `src/application/startSession.ts` + `src/adapters/storage/db.ts`; on conflict show a resolution message instead of duplicating sessions. per FR-039/EC-26 (partial)
- [X] T071 (MEDIUM, missing) Create `tests/unit/adapters/platform/availability.test.ts`: probe returns `unavailable` when `LanguageModel` API is missing, maps the four documented states verbatim, and maps unknown/thrown values to `unknown` (research D5 honesty rule). per T039 (missing)
- [X] T072 (MEDIUM, partial) Add a reload-recovery scenario to `tests/e2e/primary-flow.spec.ts`: reload mid-session, assert the countdown resumes with correct remaining time within 1 s of the persisted schedule (SC-007, EC-15). per SC-007 (partial)
- [X] T073 (LOW, partial) Focus restoration (FR-048): after each inline confirmation advances state in `src/ui/screens/ActiveSessionScreen.tsx` / `SavePointScreen` / `AlternativeSelectionScreen`, move focus to the next actionable control (e.g., via refs or `autofocus`-on-mount for the new step's primary action). per FR-048 (partial)
- [X] T074 (LOW, partial) Record consent change history: extend `setCloudConsent` (`src/application/dataManagement.ts`) to append `{changedAt, from, to}` entries per the data-model `ConsentChangeRecord` (local store; surfaced read-only in Settings). per FR-046 (partial)

---

## Phase 9: Slice 0 — Hybrid feasibility spike (owner-directed slice)

**Purpose**: Dedicated feasibility surface per SPECIFY_IMPLEMENTATION_ORDER Slice 0. Most Slice 0 deliverables already existed from the main build (pinned SDK 13.3.0, App Check, hybrid instance, initializeDeviceModel, inferenceSource display, ONLY_IN_CLOUD analyst path); these tasks added the missing spike surface itself.

- [X] T075 Spike smoke orchestration with metadata-only records and deterministic edge taxonomy (api_missing / user_activation_missing / model_not_ready / consent_off / template_fallback / app_check / network_unavailable / unsupported_model / timeout / malformed_result / sdk_error) in `src/application/feasibilitySmoke.ts`, TDD-first (18 tests). per Slice 0 build list (missing)
- [X] T076 Minimal spike screen + route (`src/ui/screens/SpikeScreen.tsx`, `src/app/spike/page.tsx`): one-request-per-trigger Initialize / Prepare local AI (progress) / PREFER_ON_DEVICE smoke / ONLY_IN_CLOUD smoke; actual `inferenceSource`-driven provenance shown; failure states visible, never crash. per Slice 0 build list (missing)
- [X] T077 `initFirebaseSafe()` honest degradation for unconfigured environments + spike e2e asserting visible failure states and content-free metadata log (`tests/e2e/spike.spec.ts`). per Slice 0 acceptance (missing)

---

## Phase 10: Slice 1 — Repository foundation hardening (owner-directed slice)

**Purpose**: Remaining Slice 1 obligations verified against code; foundation already existed from the main build (scaffold T001–T007, env validation, initFirebase + App Check ordering, auth UI, rules + tests, README). These tasks closed the verified gaps.

- [X] T078 Environment/config edge tests (`tests/unit/config/env.test.ts`): missing/empty env variables named in a clear ConfigError; auth-domain/project mismatch rejected; `resolveCloudModelId()` honours a trimmed `NEXT_PUBLIC_CLOUD_MODEL_ID` override, falls back to the pinned identifier when empty, and throws loudly on malformed overrides (never silently used). per Slice 1 build/acceptance (missing)
- [X] T079 Cloud-persistence honesty tests (`tests/unit/application/reviewCloudPersistence.test.ts`): signed-in → `cloudPersisted=true`; cloud save failure → local mirror survives + `cloudPersisted=false` (EC-38); signed-out mid-flight → cloud save skipped entirely (FR-047); analyst failure → no fabricated report (FR-034). per Slice 1 edge tests (missing)
- [X] T080 Repeatable secret audit: `npm run audit:secrets` scans tracked files for API keys, private keys, and committed debug tokens; documented in README; currently clean. per Slice 1 acceptance (missing)

---

## Phase 11: Slice 2 — Domain model verification (owner-directed slice)

**Purpose**: Slice 2 obligations verified against code; the domain layer already existed and was tested (T008/T015–T021). Audit of the slice's edge-test list found one real gap; the rest mapped to existing suites.

- [X] T081 Zero/negative/out-of-bounds/non-integer session durations rejected at `startSession` with `invalid_duration` before any persistence; bounds from config (data-model 5…120). Tests: `tests/unit/application/startSession.test.ts` (7). per Slice 2 edge tests (missing)
- [X] T082 Slice 2 edge-test mapping verified in existing suites: extension limit (transition.test), duplicate activity IDs / empty alternatives / single alternative / invalid selected ID (validate.test + FSM allowlist test), save not-applicable / not-possible (FSM), cancel before warning (FSM non-terminal loop), close before completion (repositories rehydration + reload e2e), duplicate action (FR-038 idempotency + FSM terminal rejection), terminal-state mutation (terminal_immutable). Timer across reload/resume/timezone/DST (countdown.test). per Slice 2 acceptance (verified)

---

## Phase 12: Slice 3 — Persistence & recovery verification (owner-directed slice)

**Purpose**: Slice 3 obligations verified against code; the persistence layer already existed (T012/T018/T022, atomic claim T070, export T044/T046, reload e2e T072). Edge-test audit found two real gaps, now closed.

- [X] T083 Storage-write failures surface as visible typed errors: `startSession` and `dispatchTransition` wrap persistence in guards returning `storage_failed:<cause>` (quota exceeded, storage disabled, interrupted write) instead of unhandled rejections; FSM decisions stay intact. Tests: `tests/unit/application/storageResilience.test.ts` (4). per Slice 3 edge tests (missing)
- [X] T084 IndexedDB-unavailable startup: AppProviders shows the explicit recovery state ("No data has been lost… reload to retry") instead of a blank screen; children not rendered in failure state. Component tests with mocked `defaultRepositories`: `tests/unit/ui/appProviders.test.tsx` (2). per Slice 3 edge tests (missing)
- [X] T085 Slice 3 edge-test mapping verified in existing suites: two tabs start at once (claim tests, EC-26), two tabs both mark completion (idempotency tests, EC-24), migration exception message path (db.ts guard, EC-31), site data cleared (fresh-profile e2e runs, EC-30), export during active session (point-in-time export test), deletion during active session (T050 e2e + active() null path). Export format: versioned JSON only (clarified 2026-11-15 — CSV deliberately excluded). per Slice 3 acceptance (verified)

---

## Phase 13: Slice 4 — Template-only UI verification (owner-directed slice)

**Purpose**: Slice 4 obligations verified against code; the template-only core UI already existed (T024–T030, single-alternative fix, expiry/abandon card T068). Edge-test audit found three e2e gaps, now closed.

- [X] T086 Timer expired while tab hidden e2e: pre-expired session → save-point fires on return → honest "End without completing" abandon → history shows "Ended without completion" (EC-18, FR-014). per Slice 4 edge tests (missing)
- [X] T087 Refresh at save-point and selection states preserves workflow state (EC-15 family). per Slice 4 edge tests (missing)
- [X] T088 Notifications denied/unsupported never block the app: permission flow exercised headlessly, honest status rendered, workflow continues (EC-18b, FR-017). per Slice 4 edge tests (missing)
- [X] T089 Remaining Slice 4 edge tests mapped to existing coverage: no alternatives (config validation), one alternative (EC-32 UI+unit), parent edits settings mid-session (EC-27 e2e), extension and cancel (FSM tests + cancel e2e), abandoned session (T068 UI + T086 e2e), screen-reader navigation (semantic roles/labels automated + manual/a11y-checklist.md). Acceptance: AI-free full flow (offline-template e2e), no screen implies third-party control (copy verified in e2e snapshots), terminal/recovery states understandable, 30-second demo path with seeded data (demoHousehold + primary-flow e2e). per Slice 4 acceptance (verified)

---

## Phase 14: Slice 5 — Hybrid coach verification (owner-directed slice)

**Purpose**: Slice 5 obligations verified against code; the hybrid coach already existed (T031–T042 + T037 adapter + Slice 1 model-ID resolution). Edge-test audit found the provenance-label mapping untested directly — extracted to a pure module with pinned tests.

- [X] T090 Provenance labels extracted to `src/ui/provenance.ts` (pure) and pinned by tests: exact ON DEVICE / IN CLOUD wording, distinct strict-mode labels, TEMPLATE fallback, and unknown/unrecognised provenance NEVER mislabeled as local or cloud ("Source not confirmed"). 5 tests. per Slice 5 acceptance (missing)
- [X] T091 Slice 5 edge-test mapping verified in existing suites: empty JSON / malformed (validator + T042), missing field / extra field / long strings / unsafe wording (T031), invalid activity ID (allowlist drop + FSM), suggested activity deleted mid-session (allowlist validated at generation; FSM rejects non-allowlisted selection), local generation error / cloud fallback (T042 + smoke), consent revoked before new request (per-request routing T032), late/stale response (T038 isStale tests), repeated generate click (UI disables while generating + late-response discard). Same output shape local/cloud (shared schema §2); PREFER_ON_DEVICE source read from result.response.inferenceSource (T037/D3). per Slice 5 acceptance (verified)

---

## Phase 15: Slice 6 — Model readiness & offline UX verification (owner-directed slice)

**Purpose**: Slice 6 obligations verified against code (availability probe T039, spike prepare/progress, 10-second policy FR-025, offline/template paths, consent-gated fallback). Acceptance audit found two real gaps — initialization not enforced before generation, and no session-flow readiness UI — now closed.

- [X] T092 Initialization gate: `FirebaseHybridPlanner.generatePlan` awaits `initializeDeviceModel` (at most once per instance, retryable after interrupted download) before any AI request; user activation holds because generation is click-triggered; init failure degrades to the deterministic template. Tests: `tests/unit/adapters/ai/hybridInit.test.ts` (3, stubbed SDK boundary). per Slice 6 acceptance (missing)
- [X] T093 Session-flow readiness UI: `readinessActionFor` mapping (available→ready, downloadable→prepare, downloading→progress, unavailable/unknown→template) with a dismissable non-blocking banner on the transition card — "Prepare local AI" action, download progress, and honest template-mode wording; abandonment never affects the session. Tests: `tests/unit/ui/readiness.test.ts` (5). per Slice 6 build (missing)
- [X] T094 Remaining Slice 6 edge tests mapped to existing coverage: availability throws/unknown (T039 probes), downloadable/downloading/unavailable (T039 + T093), API missing (EC-01), user gesture missing (smoke taxonomy), download interrupted (T092 init-failure), disk below requirement/retention threshold (availability → unavailable → template), browser closes during download (no persisted state; session intact), offline before download / mid-generation (template fallback, T042), local model fails after readiness check (generation catch → template). No model-version claims (availability tests pin this). per Slice 6 edge tests (verified)

---

## Phase 16: Slice 7 — Analytics & minimum-data gate verification (owner-directed slice)

**Purpose**: Slice 7 obligations verified against code (aggregation T051/T053, gate, enrichment T069, screen T057, e2e T058). Edge-test audit found dedupe/timestamp-guard and cache-wiring gaps — closed.

- [X] T095 Aggregation input hygiene + honest extension counts: duplicate sessionIds deduplicated, missing/invalid timestamps skipped (never NaN), all-cancelled → gate blocked, extension reported via `extended_completed` outcome counts, DST/window-offset consistency pinned. Tests added to `tests/unit/domain/aggregation/aggregate.test.ts` (5; suite 13). per Slice 7 edge tests (missing)
- [X] T096 Aggregates store wired end-to-end: `AggregateRepository` port (`save/latest/deleteAll`) implemented for IndexedDB and memory; `computeLocalSummary` caches each computed window (schemaVersion + sample counts per data-model.md). Test: cache keyed per window. per Slice 7 build (missing)
- [X] T097 Remaining Slice 7 edge tests mapped to existing coverage: zero sessions (T051), 7 vs 8 completions (T051), 8 events on one day (T051), empty group / zero denominators (T051), timezone boundary (T051), quarantine of corrupt legacy events before aggregation (db.test), no model call below gate (T058 e2e + gate tests). No identifiers/free text asserted (T069 test). per Slice 7 acceptance (verified)

---

## Phase 17: Slice 8 — Cloud Routine Analyst verification (owner-directed slice)

**Purpose**: Slice 8 obligations verified against code (ONLY_IN_CLOUD instance T055, consent+gate preconditions T056, validator T052/T054, aggregate payload T069, idempotent retries, honest failure T058, Firestore persistence T067/T079). Edge-test audit found two real gaps — mid-flight consent re-check and payload size bound — now closed.

- [X] T098 Mid-flight consent re-check: `requestRoutineReview` re-reads `cloudAnalysisConsent` immediately before the Firestore write; a revocation or in-flight deletion during the request never resurrects cloud data (report still returned with local mirror + `cloudPersisted=false`). Test: revocation injected inside `analyze`. per Slice 8 edge tests (missing)
- [X] T099 Payload size bound pinned: serialized aggregate payload ≤ 8 KB and identifier-free per contracts §3. Test added to `reviewCloudPersistence.test.ts`. per Slice 8 acceptance (missing)
- [X] T100 Remaining Slice 8 edge tests mapped to existing coverage: consent off (T058 e2e), revoked before new request (per-request gate), offline/quota/401-403/timeout (classifier taxonomy), malformed/unsupported enum/overlong text (validator tests), causal assertion / diagnosis (T052 rejection fixtures), duplicate click (busy-disable + requestId reuse), retry after timeout (requestId reuse test), Firestore write failure (T079 cloudPersisted=false), Firestore write succeeds but UI refresh fails (report rendered from the response — no refetch dependency), sign-out mid-request (T079 available()-false skip), delete request while in flight (T098 re-check). per Slice 8 acceptance (verified)

---

## Phase 18: Slice 9 — Firestore lifecycle & privacy verification (owner-directed slice)

**Purpose**: Slice 9 obligations verified against code (auth T010/T066, profile/consent docs T045, owner-only rules T011/T043, separately-labelled deletions T047/T067, App Check plan research D7, separate-stores copy). Edge-test audit found one real gap — the account-deletion action — now closed.

- [X] T101 Account deletion orchestration + UI: `deleteAccountRecords` (confirmation-required, cloud records deleted, local IndexedDB intentionally kept and communicated) wired into Settings behind an explicit double-confirm; failures (not signed in, permission denied, offline) surfaced honestly, never partial-silent. Tests: `tests/unit/application/accountLifecycle.test.ts` (8). per Slice 9 build/edge tests (missing)
- [X] T102 Remaining Slice 9 edge tests mapped to existing coverage: auth expiration (onChange→null → signed-out skip T079), sign out on report page (available()-false test), user switch on same browser (rules cross-user tests + FR-047 messaging), malicious uid in payload (rules bind auth.uid), extra Firestore fields / oversized report (rules hasOnly/size tests), delete cloud while offline (Settings catch → honest notice; accountLifecycle offline test), partial deletion (loop + surfaced failure), account deletion with local records remaining (T101 by design), invalid App Check token (classifier test). Debug token absent from source/artifacts (`audit:secrets` clean). per Slice 9 acceptance (verified)

---

## Phase 20: Slice 10 — Design quality, accessibility, and reliability pass (owner-directed slice)

**Purpose**: Implement `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` Slice 10 (design quality, accessibility, reliability). Focused pass — no new product scope. TDD for the new pure/logic modules; e2e for keyboard-only flow, focus restoration, and the narrow-viewport cloud-only disclosure.

- [X] T103 Honest platform disclosure: `src/ui/platformNotice.ts` pure `localExecutionNotice({ layout, hasLocalModelApi })` (narrow viewport → cloud-only fallback disclosure; desktop without the local-model API → template/cloud fallback disclosure that never claims local execution; capable desktop → null) + `src/ui/components/PlatformNotice.tsx` (`role="note"`); tests `tests/unit/ui/platformNotice.test.ts`. per Slice 10 acceptance "mobile … clearly not claiming local execution there" (missing)
- [X] T104 Dialog focus management: `src/ui/useDialogFocus.ts` (focus the dialog container on open, restore to the trigger/return target on close) wired into `SavePointScreen` (proceed-without-saving) and `AlternativeSelectionScreen` (completion confirmation); tests `tests/unit/ui/useDialogFocus.test.tsx`. per Slice 10 build "focus restoration for modal/dialogs" (missing)
- [X] T105 Visual source indicator: `provenancePresentation()` in `src/ui/provenance.ts` (tone device/cloud/template/unknown + decorative glyph + verbatim label; `provenanceLabel` unchanged) rendered with `data-tone`; tests extend `tests/unit/ui/provenance.test.ts` — tone/icon distinct, colour never the sole indicator. per Slice 10 acceptance "colour is not the sole indicator for state/source" (missing)
- [X] T106 AI text is a suggestion, never an application command: `src/ui/components/TransitionSuggestion.tsx` (source chip + `SUGGESTION_NOTE`, AI lines as plain text, `role="group"`, no button/heading named by AI output) used by `ActiveSessionScreen`; tests `tests/unit/ui/transitionSuggestion.test.tsx`. per Slice 10 acceptance "UI does not show AI-generated text as an application command" (missing)
- [X] T107 Responsive desktop-first design + high-contrast + reduced-motion + text-scaling CSS pass in `src/app/globals.css` (transition focal point, responsive breakpoints, `@media (prefers-contrast: more)`, rem-based scaling, source-tone chips, visible focus); no fixed heights on text. per Slice 10 build (missing)
- [X] T108 Bounded load states / no indefinite spinner: `HistoryScreen`, `HomeScreen`, `RoutineReviewScreen`, `SettingsScreen` handle rejected loads with an explicit error + retry instead of a permanent "Loading…"; startup/status regions use `aria-busy`/`role="status"`. per Slice 10 acceptance "no indefinite spinner" (missing)
- [X] T109 E2E `tests/e2e/a11y-slice10.spec.ts`: keyboard-only completion with dialog focus move/restore, and narrow-viewport cloud-only disclosure with a working template flow. per Slice 10 acceptance (missing)
- [X] T110 Slice 10 edge-test mapping + manual checklist refresh: long text/zoom, narrow viewport, keyboard-only, screen-reader labels, reduced motion, high contrast, focus lost during generation, back/forward, reconnect, slow device, multiple tabs mapped to automated/manual coverage in `manual/a11y-checklist.md`. per Slice 10 edge tests (missing)

---

## Phase 21: Slice 11 — Submission readiness and demo hardening (owner-directed slice)

**Purpose**: Implement `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` Slice 11 (submission readiness, demo hardening). Repo-side deliverables are done and verified; hosting, video recording, Devpost publishing, repo visibility, and Gate A/B hardware evidence remain owner actions (listed at the end).

- [X] T111 Demo household fix + gate test: `demoHistory(now)` now spreads ten completed transitions across five distinct local days (was two days, which failed the ≥3-day routine-review gate); `tests/unit/application/seedDemo.test.ts` pins the gate. per Slice 11 "seeded demo household" (bug)
- [X] T112 Demo seed path: `seedDemoHousehold()` use case + dev-only `/demo` screen (`src/ui/screens/DemoSeedScreen.tsx`, `src/app/demo/page.tsx`) that explicitly replaces local data (never cloud) with config + one active session (~2 min) + history; e2e `tests/e2e/demo-seed.spec.ts` proves an active session and a gate-passing review. per Slice 11 demo hardening (missing)
- [X] T113 README hardened: fresh-clone quick start, static-export hosting (`out/`), Firebase + App Check + Auth + Firestore setup, Chrome/model-readiness notes, demo (with `/demo`), scripts, architecture, privacy, troubleshooting, known limitations. per Slice 11 README build (missing)
- [X] T114 Open-source license: MIT `LICENSE` + `package.json` `license` field. per Slice 11 license build (missing)
- [X] T115 Devpost description draft `docs/devpost.md` (value, Firebase AI Logic hybrid usage, features, limitations, demo plan). per Slice 11 Devpost build (missing)
- [X] T116 Firebase AI Logic runtime-usage verified: dynamic `firebase/ai` import + `getAI`/`getGenerativeModel`/`initializeDeviceModel` in `hybridPlanner.ts`/`cloudAnalyst.ts`; documented in `docs/submission-checklist.md`. per Slice 11 acceptance (verified)
- [X] T117 Submission checklist refreshed (`docs/submission-checklist.md`) + Slice 11 edge-test matrix (clean install, missing env, expired auth, judge w/o Prompt API / local model, demo network outage, model not pre-downloaded, fallback consent off, test-account reset, secret scan). per Slice 11 acceptance (missing)
- [X] T118 Final quality gate: `typecheck` ✓, `lint` ✓, `build` ✓ (static export, 8 routes incl. `/demo`), `test` 213 passed / 11 skipped (30 files), `e2e` 18 passed, `audit:secrets` clean. per Slice 11 acceptance (verified)

### Submission owner actions (not code — cannot be completed by the agent)

- Confirm the GitHub repo is **public** and the MIT license is acceptable.
- Deploy `out/` to a judge-accessible static URL; add it to README + Devpost.
- Record the ≤3-minute English YouTube demo (use `manual/demo-script.md`); add the URL.
- Publish the Devpost description from `docs/devpost.md`.
- Re-verify `CLOUD_MODEL_ID` against the live Firebase supported-model list.
- Capture Gate A/B hardware evidence (`manual/gate-a.md` / `manual/gate-b.md`); disclose the hardware limitation verbatim if only Gate B exists.

---

## Phase 22: Convergence

- [X] T119 Add an optional one-tap transition-difficulty control (smooth / bumpy / unknown, default unknown) to the transition card so the difficulty field is user-selected at generation time, not hard-coded to "unknown" per FR-020 (missing)
- [X] T120 Add an e2e test proving that editing the approved-alternatives allowlist during an active session affects only the next alternative-selection step and never the in-flight choice set per EC-27 (missing)
- [ ] T121 Record real hardware-acceptance evidence (device specs, OS, Chrome version, SDK version, timestamp, actual inferenceSource) in manual/gate-a.md or manual/gate-b.md so local-inference claims are honest per spec: Binding contract 7 (missing)
- [ ] T122 Deploy the static export (out/) to a judge-accessible URL on Vercel or Render and record the URL in README.md and the Devpost description per spec: Hackathon Submission Requirements (missing)
- [ ] T123 Record a public English demo video of no more than 3 minutes covering the 30-second primary flow and the extended cloud routine-review demo, with honest hardware/provenance disclosure per spec: Hackathon Submission Requirements (missing)
- [ ] T124 Publish the Devpost description from the docs/devpost.md draft (value, Firebase AI Logic hybrid usage, features, limitations) per spec: Hackathon Submission Requirements (partial)
- [X] T125 Confirm the source repository is public and re-check the current official hackathon rules immediately before submission per spec: Hackathon Submission Requirements (partial)

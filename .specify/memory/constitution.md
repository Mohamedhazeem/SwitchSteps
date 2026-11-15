<!--
SYNC IMPACT REPORT
  Version change: 1.0 (source: ./constitution.md) → 1.1.0 (first Spec Kit-ratified version)
  Bump rationale: MINOR — new engineering principles added (SOLID, Clean Architecture,
  Test-First Development, Scalability & Swappability); no existing principle removed or redefined.
  Modified principles: none renamed; product principles I–V consolidated from source sections 1–3 of ./constitution.md.
  Added sections:
    - Principles VI (SOLID), VII (Clean Architecture), VIII (Test-First Development / TDD), IX (Scalability & Swappability)
    - Section "Binding Contracts and Constraints" (consolidated source sections 4–6, 8–11)
    - Section "Development Workflow and Quality Gates" (consolidated source sections 12–14)
  Removed sections: none — all source content preserved in consolidated form.
  Follow-up TODOs: none.
-->

# SwitchSteps Constitution

## Core Principles

### I. Product Mission and Boundary (NON-NEGOTIABLE)

SwitchSteps helps a parent and child move from a screen-based activity to an agreed next
activity with less friction. It addresses the transition around the end of a screen-time
session — not merely setting a timer or blocking an app.

- The product promise is to help a family prepare for, navigate, and learn from
  screen-time transitions. It MUST NOT claim to guarantee compliance, prevent conflict,
  enforce device restrictions, or replace parental judgment.
- **In the moment:** generate a short, context-aware transition plan locally whenever the
  Chrome built-in model is available and local execution is permitted.
- **Over time:** use a separately invoked cloud model to interpret parent-approved
  aggregate patterns and suggest one small routine experiment.
- **Always:** ordinary application code owns timers, permissions, workflow state, event
  recording, validation, consent, and safety boundaries.
- The MVP is a responsive web application whose local-inference target is Chrome Desktop.
  It MUST NOT be described as Android-native, and Chrome's `LanguageModel` API or hardware
  claims MUST NOT be reused for other platforms.
- Explicit non-goals: blocking/monitoring third-party apps, OS-level enforcement, clinical
  or behavioural diagnosis, multi-turn local chat, child accounts, social features, and
  collecting names, exact birth dates, voice, face, or location.

### II. Hybrid AI Split with Honest Provenance (NON-NEGOTIABLE)

The local transition coach and the cloud routine analyst are two distinct AI jobs, never
one chat history moved between devices.

- The local coach receives only the minimum short, single-turn context for the current
  transition. The cloud analyst receives only aggregate statistics required for a
  parent-requested multi-record review.
- `PREFER_ON_DEVICE` MAY fall back to the cloud only when the parent has explicitly
  enabled cloud fallback; otherwise use `ONLY_ON_DEVICE` and show a deterministic template
  on failure. Never silently convert a strict local-only preference into a cloud request.
- Weekly routine analysis is always an explicit parent action with separate consent.
- Display the actual Firebase AI Logic response `inferenceSource`:
  `ON_DEVICE` → "ON DEVICE · Generated on this device"; `IN_CLOUD` → "IN CLOUD · Used
  cloud fallback". If absent or unrecognised, show "Source not confirmed" and never claim
  local or cloud execution. Never infer provenance from browser type, hardware,
  availability, or network state. A template-displayed result MUST record `TEMPLATE`
  provenance, never be presented as an AI result.

### III. Deterministic Workflow Control and Bounded Generation (NON-NEGOTIABLE)

Ordinary application code — not the model — owns session start/end timestamps, countdown
state, warning schedule, state transitions and terminal states, save-progress
confirmation, activity allowlists and final selection, event IDs and idempotency,
consent and permissions, statistical aggregation and minimum-sample gating, and validation
of every model response before display or persistence.

- The model MUST NOT mark a transition complete, extend a session, change parental rules,
  certify saved progress, or write trusted workflow records.
- Both AI jobs are single-turn requests with structured output, validated at runtime even
  when configured with a schema. No multi-turn local conversation.
- The workflow is a finite-state machine (`CONFIGURED → ACTIVE → WARNING_DUE →
  SAVE_POINT_PENDING → PROGRESS_CONFIRMED → ALTERNATIVE_SELECTION → COMPLETED`, plus
  `EXTENDED`, `CANCELLED`, `ABANDONED`, `SAVE_NOT_POSSIBLE`). Terminal states are
  immutable; corrections create auditable correction events.
- A transition is completed only after explicit confirmation that the next activity
  started. Use neutral outcome labels; never label a child "bad", "non-compliant", or
  "failed". Remaining time derives from a persisted target timestamp, recomputed on
  visibility/reload/focus, never from decrementing a counter alone.

### IV. Privacy by Data Minimisation and Informed Consent

- Keep raw transition event history in browser-local IndexedDB by default as the source of
  truth. Never upload raw per-transition events to Firestore or include them in cloud prompts.
- Cloud analysis payloads contain aggregate counts and category-level summaries only.
  Do not collect child names, exact birth dates, voice, face, location, school, contact
  details, or narrative conflict descriptions. Use age bands and controlled activity categories.
- Cloud fallback consent and cloud routine-analysis consent are separate settings, both
  defaulting to off. Explain exactly which fields leave the device, when, and why; allow
  revocation, which takes effect for subsequent requests immediately.
- Do not log prompts, generated child-facing text, personal routine data, or auth tokens
  to console, analytics, crash reports, or server logs.
- Provide local export, delete-local-history, delete-cloud-reports, and account-deletion
  paths, plus schema versioning and safe local migration.

### V. Child-Safe, Honest, Accessible Interaction

- All generated and deterministic copy is calm, short, age-appropriate, non-shaming, and
  free from guilt, humiliation, fear tactics, or punishment recommendations. The model
  MUST NOT diagnose, infer disorder, attribute intent, or claim causality; reports use
  qualified wording ("may be associated with") and always show sample size and reporting window.
- Every AI feature has a deterministic non-AI fallback and a clear retry path; no failure
  may leave a family stuck in a loading state. Never claim an AI result was generated when
  a template was displayed.
- Every model response is safely parsed, validated for required fields, length, enums, and
  allowlist membership; suggestions naming activities outside the active allowlist are
  rejected; output is rendered as plain text, never HTML; model output can never call
  tools, write to Firestore, change settings, or transition workflow state.
- The core transition sequence is usable with keyboard and touch; status is conveyed with
  text, not colour alone; focus styles, reduced motion, and text scaling are supported.

### VI. SOLID Principles

All code MUST honour the five SOLID principles at module level:

- **Single Responsibility:** each module has one reason to change — domain state, time
  calculations, validation, aggregation, consent, persistence, AI prompting, and
  presentation are separate modules.
- **Open/Closed:** workflow rules, tones, activity categories, and fallback templates are
  extended through configuration and new implementations, not by editing core logic.
- **Liskov Substitution:** any implementation of a domain interface (including fallback
  implementations such as the deterministic template provider) MUST be substitutable for
  the real one without breaking callers or tests.
- **Interface Segregation:** consumers depend on small, purpose-specific interfaces
  (e.g., a transition planner interface, not a god-object AI service).
- **Dependency Inversion:** high-level domain and workflow code depend on abstractions;
  Firebase AI Logic, Chrome Prompt API, IndexedDB, and Firestore are injected adapters,
  never direct imports inside domain logic.

### VII. Clean Architecture

- Layering: **domain** (pure state machine, time, validation, aggregation rules) →
  **application** (use cases orchestrating domain and ports) → **adapters**
  (IndexedDB, Firestore, Firebase AI Logic SDK, Chrome Prompt API) → **presentation**
  (UI components). Dependencies point inward only; the domain layer MUST NOT import
  browser, Firebase, or SDK types.
- Every AI capability is consumed through a port (interface) with at least two
  implementations: the real SDK adapter and a deterministic/test adapter. This keeps
  domain logic runnable and testable without a browser, network, or model.
- Prompts and schema definitions are versioned in source control as data, isolated from
  domain logic, with cloud and on-device configuration shapes kept explicit and separate.
- UI components receive state and actions through the application layer; they never query
  Firestore, call the AI SDK, or read IndexedDB directly.

### VIII. Test-First Development (NON-NEGOTIABLE)

- TDD is mandatory for domain code: tests are written first, fail (red), then
  implementation makes them pass (green), then refactor. Unit tests MUST cover state
  transitions, time calculations, validators, aggregations, consent-mode selection, and
  provenance handling before the corresponding implementation is written.
- Integration tests cover Firebase AI Logic configuration and Firestore Security Rules
  (unauthenticated, cross-user, malformed, oversized, and unexpected-field writes) where
  test infrastructure allows.
- Manual acceptance procedures cover actual Chrome local inference and cloud fallback;
  **mocks never count as hardware proof**.
- Every edge case in the reliability list has a deterministic expected result and a test;
  no edge case may leave the application stuck indefinitely or falsely label a session or
  report as complete.

### IX. Scalability and Swappability

- Every external dependency — AI provider, cloud model, storage backend, auth provider,
  notification channel — sits behind a swappable interface so it can be replaced without
  touching domain or workflow code.
- Feature modules (configuration, session, transition, reporting) stay independent so a
  future Android-native client or another model provider is an adapter plus platform
  specification, not a rewrite of the domain core.
- Schemas are small, versioned, and additive; workflow states and contracts evolve by
  explicit migration, never by silent reinterpretation.
- Dependencies are minimal, pinned after checking current official docs, and adding a
  backend or third-party analytics provider requires a constitution amendment.

## Binding Contracts and Constraints

### Hybrid inference contract

- **Local Transition Coach:** mode `PREFER_ON_DEVICE` only with parent-enabled cloud
  fallback, else `ONLY_ON_DEVICE`. Input is one short prompt from controlled fields only
  (age band, current activity, difficulty, progress state, minutes remaining, allowed
  next activities, tone allowlist). Output is a small structured `TransitionPlan`
  (`childLine`, `parentLine`, `saveCue`, optional `suggestedActivityId` constrained to the
  allowlist). No names, raw history, free-form notes, or documents; bounded output tokens.
  Structured output is configured per side: cloud via
  `inCloudParams.generationConfig.responseMimeType`/`responseSchema`, on-device via
  `onDeviceParams.promptOptions.responseConstraint`.
- **Cloud Routine Analyst:** mode `ONLY_IN_CLOUD`, explicit parent action only, input is
  locally calculated aggregates (period, outcome counts, grouped counts, sample size,
  distinct days). Minimum data gate: at least 8 eligible completed transitions across at
  least 3 distinct local calendar dates — a configurable product threshold, never
  described as statistical proof. Output: neutral summary, up to 3 count-backed patterns,
  one low-risk experiment, an uncertainty statement, and the reporting window. On cloud
  failure, keep the local summary and offer retry; never fabricate an interpretation.

### Model, runtime, and configuration governance

- Firebase AI Logic JS SDK (`firebase/ai`) v12.5.0+ with a pinned current stable version;
  the cloud model is always set explicitly via `inCloudParams.model` (verify the current
  identifier against the live supported-model list at build time; treat it as
  configuration, never a product promise). Never rely on implicit defaults.
- `initializeDeviceModel()` runs after a user interaction and before the first prompt;
  model download states (available, downloadable, downloading, unavailable) are shown
  honestly — `LanguageModel.availability()` never implies a model version or a Nano
  version string in UI copy.
- Chrome hardware requirements (16 GB RAM + 4 cores CPU route or >4 GB VRAM GPU route,
  22 GB free profile volume, Chrome 148+ for the conservative gate) are re-checked live
  before acceptance. Gate A: proven `ON_DEVICE` on a qualifying machine. Gate B:
  `IN_CLOUD` fallback disclosed on a non-qualifying machine — Gate B never proves local
  execution, and the real `PREFER_ON_DEVICE` code path is retained regardless.

### Security

- Firebase Authentication protects parent cloud records; App Check is enforced for
  Firebase AI Logic (debug provider only in local development; debug tokens and
  configuration are never committed). Production uses a real attestation provider.
- No private service-account credentials or server secrets in the browser bundle; Firebase
  client config is public configuration, not a secret. Firestore rules are tested for
  unauthenticated, cross-user, malformed, oversized, and unexpected-field writes; a
  client-supplied `uid` is never trusted as authorization.

### Documentation verification

Firebase AI Logic, Chrome Prompt API, and hackathon-rules facts are re-verified against
live official documentation immediately before coding begins and again before submission;
if an API changes, the engineering plan and tests are updated before runtime code.

## Development Workflow and Quality Gates

- TypeScript with strict type checking; domain/state logic, persistence, Firebase
  integration, AI prompt/schema code, validation, and presentation are separate modules.
- TDD red-green-refactor for all domain code (Principle VIII); integration tests for
  Firebase configuration and Firestore rules; recorded manual acceptance for hardware
  gates. The relevant automated checks MUST pass before a feature is merged.
- **Definition of Done:** acceptance criteria pass; negative and edge cases have
  deterministic tests or documented manual tests; state transitions and data writes are
  validated by application code; the privacy/consent boundary is respected; loading,
  empty, offline, unsupported, error, and retry states exist; capability and provenance
  are not overstated; the feature works with AI unavailable using safe deterministic
  behaviour; no debug token, secret, personal data, or raw child-related prompt is
  committed or logged.
- Errors are actionable and never expose secrets or child data; the UI communicates
  loading, downloading, local/cloud generation, template fallback, errors, and retry states.
- Submission readiness additionally requires compliance with the current hackathon rules
  (public repository, open-source license, setup/judging instructions, declared platform,
  demonstrated runtime Firebase AI Logic call, English demo video ≤ 3 minutes on public YouTube).

## Governance

- This constitution supersedes all other practices, specifications, plans, and task lists.
  A conflicting specification is amended only after this constitution is deliberately
  amended first.
- Amendments require: documented rationale, a version increment (MAJOR for removals or
  redefinitions of principles, MINOR for new principles or materially expanded guidance,
  PATCH for clarifications), and a migration plan for affected artifacts.
- All PRs and reviews MUST verify compliance with these principles; complexity beyond the
  minimum MUST be justified; runtime development guidance lives in the project plan docs.
- **Constitutional rule:** a proposed feature that weakens the local/cloud separation,
  privacy defaults, deterministic workflow, child-safety boundary, engineering principles
  VI–IX, or the honesty of the demo MUST be rejected or explicitly approved through a
  constitution amendment before implementation.

**Version**: 1.1.0 | **Ratified**: 2026-11-15 | **Last Amended**: 2026-11-15

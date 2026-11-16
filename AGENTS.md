# AGENTS.md — SwitchSteps Agent Operating Instructions

**Version:** 1.0 · **Ratified:** 2026-11-15 · **Applies to:** every AI coding agent working in this repository

This file is the permanent operating contract for AI agents on SwitchSteps. It reconciles the
existing project documents; where any instruction in this file conflicts with the constitution,
**the constitution wins**. Where this file conflicts with a task prompt, this file wins.

---

## 1. Source-of-truth documents

Read these before any `/specify`, `/plan`, `/tasks`, `/implement`, or equivalent workflow command:

| Document | Status | Authority |
| --- | --- | --- |
| `.specify/memory/constitution.md` | Exists — v1.1.0, canonical | **Binding product and architectural authority.** Highest priority; supersedes all specs, plans, tasks, code, and this file. |
| Root copy of `constitution.md` | **Intentionally removed on 2026-11-15.** Do not restore it; `.specify/memory/constitution.md` is the single canonical constitution. | — |
| `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` | Exists locally — **gitignored, not in fresh clones**. Do not assume it exists after cloning; ask the owner for it or work from this file's slice summary. | Binding implementation order, quality gates, and hardware acceptance gates. |
| Accepted product spec (`specs/`) | **Does not exist yet.** Do not invent, paraphrase, or claim to have read it. Produce it via the spec workflow when the owner runs `/specify`. | — |
| Accepted architecture plan | **Does not exist yet.** The ordering document's Section 3 slices are the current plan-of-record until `/plan` produces one. | — |
| Package manifests / source tree | **None yet.** The repository is pre-implementation scaffolding (Spec Kit templates, scripts, command definitions). | — |

Rules of precedence, in order:

1. Constitution (`.specify/memory/constitution.md`, v1.1.0)
2. Accepted product specification (when it exists)
3. Accepted architecture plan (when it exists)
4. `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` (implementation order and gates)
5. This file
6. Ad-hoc task prompts

If two existing instructions conflict, surface the conflict explicitly to the owner before
proceeding, and never resolve it by silently weakening the constitution.

---

## 2. Project identity

SwitchSteps is a **family transition coach**. It helps a parent and child move from a
screen-based activity to an agreed next activity with less friction, through:

- Advance warnings and an in-app countdown.
- Save-point reminders and explicit save confirmation.
- Parent-facing guidance and child-facing transition language.
- Approved next-activity selection.
- Explicit transition completion (confirmation that the next activity started).
- Local transition history (IndexedDB).
- Optional, separately consented cloud-based routine analysis (aggregates only).

It is **NOT**:

- An AI chatbot, clinical application, or diagnostic/therapeutic tool.
- A system-wide parental-control application. It cannot block, monitor, or control
  third-party apps or the OS, cannot verify external app state, and cannot enforce
  screen-time limits.
- A guarantee of child compliance or conflict-free transitions.

Do not introduce unrelated features or expand the MVP without explicit owner approval. When a
proposed change would weaken the local/cloud separation, privacy defaults, deterministic
workflow, child-safety boundary, engineering principles (constitution Principles VI–IX), or
the honesty of the demo, it **must be rejected or amended through the constitution first**.

---

## 3. Binding architecture

**Accepted technical target: responsive Web, local inference on Chrome Desktop**, using
Firebase AI Logic's JavaScript SDK (`firebase/ai`, v12.5.0+ with a pinned current stable
version) and Chrome's built-in Prompt API through the supported hybrid integration.

**Never** silently switch to Android-native Kotlin, Jetpack Compose, ML Kit Android APIs,
React Native, or a different AI runtime. A future Android client is a separate platform
specification with its own Firebase AI Logic Android integration and acceptance tests — it
must not reuse Chrome's `LanguageModel` API or Chrome hardware claims.

### A. Immediate Transition Coach (local-first moment)

- **Routing is consent-gated:** use `PREFER_ON_DEVICE` **only if the parent has explicitly
  enabled cloud fallback**; otherwise use `ONLY_ON_DEVICE` with a deterministic template when
  local inference is unavailable or fails. Never silently convert a strict local-only
  preference into a cloud request.
- Local inference uses the Chrome built-in model (Gemini Nano, version determined by
  Chrome/AICore). Never name or display a specific Nano version.
- Cloud fallback targets a model explicitly configured via `inCloudParams.model`.
- Input is one short, self-contained, **single-turn** text prompt built from controlled fields
  only (age band, activity ID/label, transition difficulty, save state, app-computed minutes
  remaining, approved alternative IDs/labels, tone allowlist). No names, no raw history, no
  free-form notes, no multi-turn chat, no audio/video/PDF.
- Output is validated structured guidance (`childLine`, `parentLine`, `saveCue`, optional
  `suggestedActivityId` constrained to the parent allowlist). Validate at runtime even when a
  schema is configured; on validation failure show a deterministic template and record
  `TEMPLATE` provenance.
- Provenance comes only from the actual response's `inferenceSource`. Never assume local
  inference succeeded merely because the browser supports the API, the model was available, or
  the request preferred on-device.
- On-device structured output uses `onDeviceParams.promptOptions.responseConstraint`; cloud
  uses `inCloudParams.generationConfig.responseMimeType`/`responseSchema`. Do not copy
  configuration fields between the two sides.

### B. Cloud Routine Analyst (cloud-over-time)

- Inference mode: `ONLY_IN_CLOUD`. Invoked **only** by an explicit parent action **and**
  separate cloud-routine-analysis consent (both default off).
- Receives parent-approved, locally calculated **aggregate** transition statistics (counts by
  outcome, activity, time bucket; sample size; distinct dates). **Never raw transition
  history, timelines, or individual event records.**
- Multi-record routine interpretation returns a structured report: neutral summary, up to 3
  count-backed patterns, one low-risk experiment, reporting window, sample size, and an
  explicit uncertainty statement.
- Minimum-data gate: at least **8 eligible completed transitions across at least 3 distinct
  local calendar dates**. This is a configurable product threshold, never described as
  statistical proof. Below the gate, do not call the model.
- Never claims statistical causation, diagnosis, certainty, or guaranteed improvement; use
  qualified wording ("may be associated with", "worth trying").
- On cloud failure, keep the locally calculated summary, offer retry, and **never fabricate a
  report**.

### C. Deterministic application logic (NON-NEGOTIABLE)

Ordinary application code — never the model — owns:

- Session timers (persisted target timestamps, recomputed on visibility/reload/focus — never a
  decrementing counter as sole source of truth) and warning schedules.
- The transition state machine (`CONFIGURED`, `ACTIVE`, `WARNING_DUE`, `SAVE_POINT_PENDING`,
  `PROGRESS_CONFIRMED`, `ALTERNATIVE_SELECTION`, `COMPLETED`, plus `EXTENDED`, `CANCELLED`,
  `ABANDONED`, `SAVE_NOT_POSSIBLE`) with immutable terminal states and auditable corrections.
- Progress-save confirmation; approved activities and final selection; completion status
  (selection is not completion; save confirmation is not completion).
- Event timestamps, IDs, idempotency, and outcome classification.
- Statistics, aggregation, and minimum-sample gating.
- Consent enforcement, security, authorization, data validation, deletion, and retry/recovery.

The model may suggest language or activities. It must **never** independently change
application state, certify completion, bypass parent restrictions, or determine whether
consent exists. Model output is rendered as plain text, never HTML, and can never invoke
tools, write to Firestore, change settings, or transition workflow state.

---

## 4. Firebase and Chrome API accuracy

This project must use real, currently supported APIs. For any uncertain API, dependency,
model identifier, or SDK configuration:

1. Consult current official documentation.
2. Verify the exact API signature.
3. Verify SDK compatibility (and pin the version).
4. Verify platform and browser requirements.
5. Record unresolved uncertainty before implementing — as a verification task, never a guess.

Official sources:

- Firebase AI Logic: https://firebase.google.com/docs/ai-logic
- Hybrid inference (Web): https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
- Configuration options: https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
- Structured output: https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
- Supported models: https://firebase.google.com/docs/ai-logic/models
- App Check: https://firebase.google.com/docs/ai-logic/app-check
- Chrome built-in AI: https://developer.chrome.com/docs/ai/prompt-api
- Hackathon rules: https://firebasehybridaihackathon.devpost.com/rules

Re-verify these facts against live docs **before coding begins and again before submission**.

### Model identifiers

- Configure cloud models explicitly through `inCloudParams.model` for **every** cloud-capable
  model instance; never rely on SDK defaults.
- Centralize model identifiers in configuration (e.g., a single config module), never inline.
- Verify the exact supported identifier against Firebase's current supported-model list at
  build time. `gemini-3.8-flash` is a documented example only, not a permanent promise.
- Never silently replace an unavailable model with an arbitrary alternative; document every
  model change.

### Local model identity

Refer to the local model exactly as: **"Chrome built-in model (Gemini Nano, version
determined by Chrome/AICore)"**. Do not guarantee a particular Nano version.
`LanguageModel.availability()` returns availability states (available / downloadable /
downloading / unavailable), **not model-version strings** — never infer or hardcode a Nano
version from an availability result. Call `initializeDeviceModel()` after/on a user
interaction and before the first prompt; model download can take minutes and has progress,
interruption, and storage-pressure paths.

### Provenance

Use the actual Firebase AI Logic response's `inferenceSource`. The UI must distinguish:

- `ON_DEVICE` → "ON DEVICE · Generated on this device"
- `IN_CLOUD` → "IN CLOUD · Used cloud fallback"
- Absent/unrecognised → "Source not confirmed" (never mislabel)
- Template fallback → `TEMPLATE` provenance (never presented as AI output)

Never derive provenance from browser capability, model availability, request settings, or
assumptions. Never fabricate a successful local inference result. For the cloud-only analyst,
"CLOUD REVIEW" is a known configured mode, not a hybrid provenance result.

### Hardware acceptance

Chrome's published hardware requirements must be checked against current official docs at
test time. The current acceptance baseline: 16 GB RAM + 4 CPU cores **or** strictly more than
4 GB VRAM; at least 22 GB free disk on the Chrome-profile volume; Chrome 148+; supported
desktop OS.

**Known developer machine: Linux, 8 GB RAM, i5-8250U (4 cores), Radeon 520 (2 GB VRAM) —
satisfies neither route.** Therefore:

- Do not claim local execution has been proven on that machine.
- Gate A (preferred): actual `ON_DEVICE` evidence on qualifying hardware, recorded with device
  specs, Chrome/SDK versions, and timestamp.
- Gate B (fallback): actual `IN_CLOUD` response from a real `PREFER_ON_DEVICE` request on the
  current machine, with the hardware limitation disclosed. Gate B proves the fallback path,
  **not** local inference. Required wording when only Gate B exists:
  > "This development machine does not meet Chrome's published hardware requirements for local
  > inference, so this run uses Firebase AI Logic's cloud fallback. The app reports the actual
  > inference source; local execution is not claimed on this machine."
- Keep hardware acceptance results separate from mocked unit tests. Always retain the real
  `PREFER_ON_DEVICE` code path; do not hard-code cloud calls to get a working demo.

---

## 5. Product and child-safety rules

This is a family-facing product involving children. The following are mandatory:

- No shaming, threats, guilt, humiliation, insults, fear tactics, or manipulative language in
  any generated or deterministic copy.
- No psychological diagnoses, punitive recommendations generated by the model, or causal
  claims about behaviour.
- Do not collect unnecessary personally identifying information: no child names, exact birth
  dates, voice, face, location, school, contact details, or narrative conflict descriptions.
  Prefer controlled categories (age bands, activity categories) over names and free-form text.
- Parents control approved next activities, cloud-fallback consent, and whether routine
  analysis is requested. Cloud-fallback consent and cloud-analysis consent are **separate
  settings, both defaulting to off**, with clear copy about exactly what leaves the device,
  when, and why. Revocation applies to subsequent requests immediately.
- A child or parent must explicitly confirm saved progress (`saved`, `not applicable`,
  `unable to save` with acknowledgement).
- All AI-generated content must be validated (required fields, lengths, enums, allowlist
  membership, safety) before display.
- Provide deterministic fallback language for every AI feature; no family may get stuck in a
  loading state.
- Respect account deletion and data-deletion requests (local history, cloud reports, account
  records are separately labelled, confirmed actions).
- Never send raw transition histories to cloud analysis.
- Do not advertise guaranteed behavioural improvements or medical benefits.

---

## 6. Engineering principles

### Code quality

- Prefer simple, maintainable, modular implementations; avoid unnecessary abstractions and
  premature optimization.
- Strict TypeScript. Keep business logic out of UI components; keep Firebase integration out
  of domain logic (constitution Principles VI–VII: SOLID, Clean Architecture — domain →
  application → adapters → presentation, dependencies point inward).
- Centralize configuration (Firebase client config, model IDs, thresholds, tone/consent
  allowlists).
- Avoid duplicated business rules, giant components, and giant service files.
- Descriptive names; explicit async/error/cancellation handling.
- Preserve existing conventions unless there is a strong technical reason to change them.
- Keep prompts and schema definitions versioned in source control, isolated from domain logic.

### State management

- Explicit transition state machine with defined legal transitions; reject illegal transitions
  with typed reasons. Terminal states are immutable; corrections create auditable events.
- Make important operations idempotent; protect against duplicate completion events, duplicate
  clicks, and stale AI responses arriving after session state changed.
- Recover persisted sessions safely after reload, tab close, browser sleep, timer throttling,
  and clock/timezone changes; on inconsistent restored timestamps ask the parent to resume,
  complete, or cancel rather than silently inventing elapsed time.

### Data management

- Validate data at application boundaries (never trust model-generated statistics or status
  values).
- Versioned local persistence schemas; handle corrupted and partially written records; handle
  migration failures without silently destroying user data.
- Separate raw local event records from cloud-approved aggregates.
- Consistent timestamps; explicit timezone handling (local calendar boundaries, DST
  transitions). IndexedDB is the source of truth for raw history; Firestore holds only parent
  preferences/consent and parent-approved reports.

---

## 7. Privacy and security

Security is a product requirement, not later polish:

- Enforce Firebase Authentication where required (parent account for cloud-persisted reports;
  no child account). Enforce Firestore Security Rules for owner-only access; never trust
  client-side authorization or a client-supplied `uid` as authorization.
- Prevent cross-family data access. Test unauthorized reads, writes, and deletions
  (unauthenticated, cross-user, malformed, oversized, unexpected-field writes).
- Use Firebase App Check where supported and configured (debug provider **only** in local
  development; never commit debug tokens or ship debug configuration; production uses a real
  attestation provider).
- Never place privileged credentials or service-account secrets in browser code. Firebase
  client config is public app configuration, not a secret.
- Validate all cloud payloads and responses.
- Do not expose sensitive session details, raw prompts, generated child-facing text, or
  personal routine data in logs, analytics, crash reports, or console output.
- Do not upload local history without explicit consent.
- Treat account switching and logout as data-isolation boundaries.

---

## 8. Mandatory development workflow

Follow the accepted `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` (locally; see Section 1 note
about fresh clones). Work **one implementation slice at a time** — the current slice order is:
Slice 0 (hybrid feasibility spike) → 1 (repo foundation, Firebase config, security baseline) →
2 (domain model, state machine, pure logic) → 3 (persistence, session recovery) → 4 (parent
setup and core UI, template-only) → 5 (hybrid Transition Coach, provenance UI) → 6 (model
readiness, offline, fallback UX) → 7 (local analytics, minimum-data gate) → 8 (cloud Routine
Analyst) → 9 (Firestore persistence, account lifecycle, privacy controls) → 10 (design,
accessibility, reliability pass) → 11 (submission readiness, demo hardening).

Do not reorder dependency gates or build multiple slices in one giant pass.

Before beginning a slice:

1. Read its requirements and dependencies.
2. Inspect existing code.
3. Identify relevant acceptance criteria.
4. Identify likely edge cases.
5. Investigate uncertain external APIs against live documentation.
6. Create a bounded implementation plan.
7. Get owner approval when a material product or architecture decision is unresolved.

Use the available Superpowers skills where appropriate:

- **Brainstorming** for unresolved design decisions.
- **Writing Plans** for detailed implementation planning.
- **Test-Driven Development** for code changes (constitution Principle VIII: red-green-refactor
  for all domain code; mocks never count as hardware proof).
- **Systematic Debugging** for failures.
- **Requesting Code Review** before acceptance.
- **Verification Before Completion** before reporting a slice done.
- **Finishing Development Branch** for accepted work.

Use GitHub Spec Kit (`.specify/`, the `speckit-*` skills/commands in this repo) for material
product requirements, specification changes, architecture decisions, and dependency-level
changes. Do **not** regenerate the whole product specification for ordinary implementation
tasks. Agent Plan Mode is for focused technical investigations, not a replacement for the
accepted specification.

After every slice, run the ordering document's quality gate (Section 4 there): report files
changed, acceptance criteria passed/failed, automated and manual test results, untested edge
cases, known defects with severity (P0 submission blockers — false provenance, cloud call
without consent, broken core transition, unsafe output, cross-user access, exposed secrets,
fabricated reports — P1 major, P2 minor), and constitution compliance. No P0/P1 may remain
before moving on unless explicitly disclosed and approved.

---

## 9. Testing requirements

Testing is proportional to risk. Use:

- Unit tests for domain logic (state transitions, time calculations, validators, aggregation,
  consent-mode selection, provenance handling) — written **first** per TDD.
- State-machine transition tests (every legal transition succeeds; every illegal one is
  rejected with a typed reason).
- Persistence and migration tests (IndexedDB schema versions, corrupt records, quota).
- Integration tests for Firebase interactions (AI Logic configuration, Firestore rules).
- Structured-output validation tests.
- Security Rules tests (unauthenticated, cross-user, malformed, oversized, unexpected fields).
- Browser compatibility tests.
- End-to-end tests for critical family workflows.
- Manual hardware acceptance tests for actual local inference (Gate A/B evidence; mocks never
  count).

Every important failure path must be tested. At minimum cover: local model available /
downloading / unavailable; browser API missing; cloud fallback (consented and not); offline
mode; cloud timeout; invalid structured response; empty model response; missing inference
provenance; parent revokes fallback consent; parent edits approved alternatives mid-session;
session expires during inference; duplicate button clicks; browser closes during a
transition; interrupted persistence operations; account switching; missing authentication;
cross-family access attempts; insufficient data for routine analysis; cloud report generation
failure; parent deletion request.

Never replace an important integration test with a mock and report that the actual external
service works.

---

## 10. Implementation boundaries

- Do **not** implement the next slice automatically after completing the current one.
- Do **not** expand scope merely because an interesting improvement appears.
- For any suggested architecture change: explain the existing design, the problem, the
  proposed change, affected slices and tests, and privacy/reliability/hackathon implications —
  then wait for approval when the change is material.
- If a requirement cannot be implemented using documented APIs, explicitly report the
  limitation and propose the smallest valid alternative.

---

## 11. Completion protocol

At the end of every implementation task, report:

1. Summary of changes.
2. Files created, modified, and deleted.
3. Tests executed.
4. Actual test results (with output, not summaries).
5. Acceptance criteria passed and failed.
6. Edge cases tested.
7. Security and privacy implications.
8. Remaining defects and blockers.
9. Manual verification required.
10. Any deviations from the constitution or accepted specification.

Never claim that a test passed if it was not executed. Never claim a feature is complete if
critical acceptance criteria remain unverified. Never claim local inference works without
actual `ON_DEVICE` evidence. A slice is ready for acceptance only when its requirements,
tests, and verification evidence are satisfied.

---

## 12. Highest-priority instruction

The constitution and accepted product specifications take precedence over convenience, speed,
and speculative feature ideas. The objective is a reliable, honest, demonstrably hybrid
SwitchSteps product — not a large quantity of code.

When in doubt:

- Preserve user privacy.
- Preserve deterministic application control.
- Prefer documented APIs.
- Fail safely.
- Keep the active implementation slice small.
- Report uncertainty honestly.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

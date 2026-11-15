# SwitchSteps — Project Constitution

**Version:** 1.0  
**Status:** Binding product and engineering principles for the hackathon MVP  
**Last reviewed:** 2026-11-15  
**Project:** SwitchSteps — a hybrid transition coach for families

> This constitution is the highest-priority project contract. Product specifications, technical plans, tasks, generated code, tests, and demo claims must comply with it. When a later specification conflicts with this document, update the constitution deliberately before implementing the conflicting change.

---

## 1. Product mission

SwitchSteps helps a parent and child move from a screen-based activity to an agreed next activity with less friction.

The product addresses the transition around the end of a screen-time session—not merely the act of setting a timer or blocking an app.

**Product promise:** SwitchSteps helps a family prepare for, navigate, and learn from screen-time transitions. It does not guarantee that a child will comply, prevent conflict, enforce device restrictions, or replace parental judgment.

The defining hybrid principle is:

- **In the moment:** generate a short, context-aware transition plan locally whenever the Chrome built-in model is available and local execution is permitted.
- **Over time:** use a separately invoked cloud model to interpret parent-approved aggregate patterns across multiple completed transitions and suggest a small routine experiment.
- **Always:** ordinary application code owns timers, permissions, workflow state, event recording, validation, consent, and safety boundaries.

The product must remain useful when neither AI path is available by using deterministic, parent-safe templates.

## 2. Target user and product boundary

### Primary user

A parent or guardian managing one household routine. The parent configures screen-time session details and acceptable next activities. The child may view the transition screen and choose from the parent-approved alternatives, but the MVP does not create child accounts.

### MVP platform decision

The MVP is a **responsive web application whose local-inference target is Chrome Desktop**. It uses the Firebase AI Logic JavaScript SDK and Chrome's built-in Prompt API.

- Do not describe this MVP as an Android-native application.
- Chrome's built-in Prompt API is not supported on Chrome for Android or iOS. Mobile browsers may use the cloud path only when the parent has explicitly permitted cloud fallback and the Firebase hybrid SDK supports that runtime.
- A future Android-native client is a separate platform implementation with its own Firebase AI Logic Android integration, device acceptance tests, and platform-specific specification. Do not reuse Chrome's `LanguageModel` API or Chrome hardware claims for Android.
- The local model identity in product copy is **“Chrome built-in model (Gemini Nano; version managed by Chrome/AICore)”**. Never promise or display a specific Nano version unless it is obtained from a reliable version-reporting source.

### Explicit non-goals for the MVP

The MVP must not claim to:

1. Block, terminate, monitor, or control third-party apps or the operating system.
2. Read usage statistics from other applications or intercept a child's device activity.
3. Save progress inside arbitrary third-party games or verify that an external app has saved correctly.
4. Enforce screen-time limits at OS level.
5. Diagnose behavioural, developmental, psychological, or medical conditions; provide therapy; or make clinical claims.
6. Guarantee that a transition will be conflict-free or that an AI suggestion will work.
7. Implement multi-turn local chat, audio, video, PDF input, or long-running agent workflows.
8. Require a child identity, child email address, exact date of birth, photo, voice recording, location, or free-form behavioural diary.
9. Build a public social network, content marketplace, reward economy, or multi-family community.

## 3. Product principles

### P1 — Transition support, not device enforcement

The product manages its own session and transition workflow. It must never imply that a timer inside SwitchSteps can control another app. Parents and children confirm actions that happen outside SwitchSteps.

### P2 — Local-first moment, cloud-over-time

The local transition coach receives only the minimum short, single-turn context needed for the current transition. The cloud routine analyst receives only the aggregate statistics required for a parent-requested multi-record review.

These are two distinct AI jobs, not one chat history moved between devices.

### P3 — Cloud fallback requires informed parental permission

`PREFER_ON_DEVICE` can fall back to the cloud. It is not a privacy lock.

- If the parent has explicitly enabled cloud fallback for transition suggestions, the transition model may use `PREFER_ON_DEVICE`.
- If the parent has not enabled cloud fallback, the transition model must use `ONLY_ON_DEVICE`; if local inference is unavailable or fails, show a deterministic template.
- Never silently change a strict local-only preference into a cloud request.
- Weekly routine analysis is always an explicit parent action and requires separate consent to send aggregated routine statistics to the cloud.

### P4 — Actual inference provenance, never inferred provenance

For requests using `PREFER_ON_DEVICE`, show the actual Firebase AI Logic response's `inferenceSource` value:

- `ON_DEVICE` → **“ON DEVICE · Generated on this device”**
- `IN_CLOUD` → **“IN CLOUD · Used cloud fallback”**

If the source value is absent or unrecognised, show **“Source not confirmed”** and do not claim local or cloud execution.

For strict `ONLY_ON_DEVICE` mode, the UI may show **“LOCAL-ONLY MODE”** based on the selected mode, but it must not pretend that this label was read from `inferenceSource` unless the response actually includes that value.

For the separate `ONLY_IN_CLOUD` weekly review, show **“CLOUD REVIEW · Analysed aggregated routine history”**. This is a known configured cloud-only path, not a hybrid provenance result.

Never infer source from browser type, hardware, availability state, network state, or which model was configured.

### P5 — Deterministic workflow control

AI may generate wording and a bounded suggestion. Ordinary application code must own:

- Session start/end timestamps and countdown state.
- Warning schedule and user-triggered extensions.
- State transitions and terminal states.
- Save-progress confirmation.
- Activity allowlists and final activity selection.
- Event IDs, idempotency, timestamps, and outcome classification.
- Consent, permissions, authentication, authorization, and data deletion.
- Statistical aggregation and minimum-sample gating.
- Validation of every model response before display or persistence.

The model must never mark a transition complete, extend a session, change a parental rule, certify that progress was saved, or directly write trusted workflow records.

### P6 — Bounded, structured generation

Both AI jobs use single-turn requests with structured output. The application must validate the returned data at runtime even when the SDK is configured with a schema.

Do not build a multi-turn local conversation. Each transition request is self-contained and contains all required context in one prompt.

### P7 — Respectful, non-coercive child-facing language

All generated and deterministic copy must be:

- Calm, short, age-appropriate, non-shaming, and non-threatening.
- Free from guilt, humiliation, insults, fear tactics, or punishment recommendations.
- Framed as a transition aid, not a diagnosis or judgement about a child.
- Consistent with the parent's chosen tone and allowed alternatives.

Parents remain responsible for reviewing and using suggestions. The interface must make it easy to ignore, edit, or replace a suggestion with a template.

### P8 — Privacy by data minimisation

- Do not collect child names, exact date of birth, voice, face, location, school, contact details, or narrative conflict descriptions in the MVP.
- Use age bands and controlled activity categories.
- Keep raw transition event history in browser-local IndexedDB by default.
- Do not upload raw per-transition events to Firestore or include them in cloud prompts.
- Cloud analysis payloads contain aggregate counts and category-level summaries only.
- Do not log prompts, generated child-facing text, or personal routine data to console, analytics, crash reports, or server logs.
- Explain clearly what leaves the device, when it leaves, and why.

### P9 — Honest resilience

A failure must not leave a family stuck in an AI loading state. Every AI feature has a deterministic non-AI fallback and a clear retry path where appropriate.

Do not promise offline cloud analysis. Do not promise background timers or notifications while the browser is closed. Do not claim an AI result was generated when the app displayed a template.

### P10 — Accessible, low-friction interaction

- The core transition sequence must be usable with keyboard and touch.
- Every status must be conveyed with text and not colour alone.
- Buttons must have descriptive labels and visible focus styles.
- Support reduced motion and reasonable text scaling.
- Child-facing screen copy must be brief and readable at a glance.
- Never make the AI source badge the only way to understand whether a transition is complete.

## 4. Binding hybrid inference contract

### Local Transition Coach

**Purpose:** Generate immediate transition language for one session.

**Default mode:** `PREFER_ON_DEVICE` only when the parent has enabled cloud fallback. Otherwise use `ONLY_ON_DEVICE`.

**Input:** One short text prompt built from controlled fields only:

- `ageBand` (coarse category; optional if not set).
- `currentActivityId` and a short configured activity label.
- `transitionDifficulty` (parent-selected category or `unknown`).
- `progressState` (for example `needs_save_point`, `saved`, `not_applicable`).
- `minutesRemaining` calculated by application code.
- `allowedNextActivityIds` and their safe labels.
- `tone` selected from a small allowlist.

**Output contract:** A small structured `TransitionPlan` containing:

- `childLine`: short child-facing transition sentence.
- `parentLine`: short parent-facing prompt.
- `saveCue`: concise save-point guidance, or a neutral no-save-needed instruction.
- `suggestedActivityId`: optional ID that must match an item in the supplied allowlist.

The application must not accept arbitrary activity names as trusted output. The child/parent still chooses the actual next activity. The model's suggestion is optional and cannot change the transition state.

**Prompt limits:** No multi-turn transcript, no raw history, no names, no unbounded free-form notes, no external document, no audio/video/PDF. Keep input and output compact. Use a bounded output token limit supported by the chosen SDK/model configuration; do not copy unsupported configuration fields between cloud and on-device parameters.

**Schema configuration:** For hybrid Web structured output, configure both sides according to the current Firebase documentation:

- Cloud: `inCloudParams.generationConfig.responseMimeType = "application/json"` and `responseSchema`.
- On-device: `onDeviceParams.promptOptions.responseConstraint`.

Do not assume the two sides use identical configuration property names.

### Cloud Routine Analyst

**Purpose:** Interpret trends across multiple completed transitions and suggest one practical routine experiment.

**Mode:** `ONLY_IN_CLOUD`.

**Invocation:** Explicit parent action only, with separate consent for cloud routine review.

**Input:** Locally calculated aggregate metrics, such as:

- Reporting period and the family's configured timezone.
- Total eligible transitions and counts by outcome.
- Counts grouped by current activity, next-activity category, time-of-day bucket, and selected transition conditions.
- Counts indicating whether save-point preparation or advance choice was used.
- Sample size and number of distinct calendar days represented.

Do not send raw transition timelines, child names, free-form notes, or exact event records.

**Minimum data gate:** The initial MVP requires at least 8 eligible completed transitions across at least 3 distinct local calendar dates in the selected reporting window. This is a conservative product threshold, not a scientifically validated sample size. Keep it configurable and never describe it as statistical proof. Below the threshold, do not call the model; explain that more observations are needed.

**Output contract:** Structured routine review containing:

- A short neutral summary.
- Up to 3 observed patterns, each with the supporting count/sample size.
- One low-risk experiment the parent can try.
- A clear uncertainty/limitations statement.
- The reporting window and number of eligible observations.

The model must use qualified wording such as “may be associated with” or “worth trying”. It must not claim causation, certainty, diagnosis, or guaranteed behavioural improvement.

If cloud inference fails, keep the locally calculated summary, do not fabricate an AI interpretation, and offer a retry.

## 5. Model, runtime, and configuration governance

1. The Web client uses the Firebase AI Logic JavaScript SDK (`firebase` package, `firebase/ai` entry points) and Chrome Desktop's built-in Prompt API for local inference.
2. The supported hybrid Web path requires Firebase AI Logic JS SDK v12.5.0 or later and Chrome Desktop. At implementation time, select and pin the current compatible stable SDK version; do not blindly copy an old package version.
3. The cloud model for every model instance that can invoke cloud inference must be explicitly set through `inCloudParams.model`.
4. A currently documented example is `gemini-3.8-flash`. Verify the identifier against the live [Firebase AI Logic supported-model list](https://firebase.google.com/docs/ai-logic/models) at build time. Treat the identifier as configuration, not a permanent product promise.
5. Never rely on an SDK's implicit default cloud model.
6. The local model is referred to generically as the Chrome built-in model (Gemini Nano, version managed by Chrome/AICore). Do not hard-code a Nano version in UI copy.
7. `LanguageModel.availability()` reports availability states, not a model-version string. The application may show readiness states such as available, downloadable, downloading, or unavailable, but must not infer a model version from them.
8. Firebase AI Logic's Web integration requires `initializeDeviceModel()` after or on a user interaction and before sending a prompt request. Model download can take several minutes; expose preparation and progress states.
9. The actual response's `inferenceSource` is the source of truth for hybrid responses. Availability is not proof that a particular response ran locally.
10. Do not claim local execution on hardware that has not passed an actual inference test.
11. Re-check official Firebase and Chrome docs immediately before implementation and submission. If a documented API or SDK changes, update the engineering plan and tests before changing runtime code.

### Cloud model example

Use this only as an initial configurable example, subject to build-time verification:

```ts
const CLOUD_MODEL_ID = "gemini-3.8-flash";

// Every cloud-capable model instance explicitly sets inCloudParams.model.
```

## 6. Hardware and acceptance requirements

Chrome's published built-in model hardware requirements currently include:

- CPU route: 16 GB RAM or more and at least 4 CPU cores; **or**
- GPU route: strictly more than 4 GB VRAM;
- At least 22 GB free space on the volume containing the Chrome profile;
- A supported desktop operating system and current compatible Chrome version.

For the project's conservative demo gate, use Chrome 148+ and re-check the live Chrome documentation at test time.

The developer's known machine is:

- Linux desktop.
- 8 GB RAM.
- Intel i5-8250U, 4 cores.
- Radeon 520, 2 GB VRAM.

This machine does not meet either hardware route. Do not claim `ON_DEVICE` execution on it unless a real inference response proves otherwise.

**Gate A — preferred:** Demonstrate a successful Firebase AI Logic generation whose `inferenceSource` is `ON_DEVICE` on a qualifying Chrome Desktop machine (16 GB RAM + 4 cores, or >4 GB VRAM; 22 GB free disk; supported OS; Chrome 148+ for this conservative acceptance gate).

**Gate B — fallback demonstration:** On a non-qualifying machine, demonstrate a successful `IN_CLOUD` response from a `PREFER_ON_DEVICE` request and disclose that the hardware does not meet Chrome's local-inference requirements. Gate B proves cloud fallback and transparent source reporting; it does not prove local execution.

The implementation must retain the real `PREFER_ON_DEVICE` code path. Do not replace hybrid routing with a hard-coded cloud call merely to obtain a working demo.

## 7. Product workflow and deterministic states

### Session lifecycle

The application owns a finite-state workflow. At minimum:

1. `CONFIGURED` — a parent-selected activity, duration, age band (optional), tone, and approved alternatives exist.
2. `ACTIVE` — the session has started and the app has a calculated end time.
3. `WARNING_DUE` — the configured warning threshold has been reached.
4. `SAVE_POINT_PENDING` — the app asks for progress to be saved, where applicable.
5. `PROGRESS_CONFIRMED` — parent/child explicitly confirms saved or not applicable.
6. `ALTERNATIVE_SELECTION` — the app displays parent-approved choices.
7. `COMPLETED` — parent/child confirms that the next activity has started.

Additional explicit outcomes/states must cover:

- `EXTENDED` — parent approves a bounded extension; record the extension and return to `ACTIVE`.
- `CANCELLED` — parent cancels the session.
- `ABANDONED` — the session was not completed; do not classify as a successful transition.
- `SAVE_NOT_POSSIBLE` — user reports inability to save; the workflow may continue only after an explicit acknowledgement.
- `TEMPLATE_USED` — AI was not used and a deterministic transition card was displayed; this is provenance metadata, not a workflow state.

Terminal states are immutable. Corrections must create an auditable correction event rather than silently rewriting history.

### Completion definition

A transition is counted as completed only after the parent/child explicitly confirms that the next activity has started. Selecting an alternative alone is not completion. Confirming that a game was saved is not completion.

Use neutral outcome labels. Never label a child as “bad”, “non-compliant”, “difficult”, or “failed”. Record only the workflow outcome.

### Timer rules

- Calculate remaining time from a persisted target/end timestamp, not by decrementing a counter as the sole source of truth.
- Recompute remaining time on page visibility changes, reload, resume, and focus.
- Explain that timers and warnings are not OS-level enforcement and may not fire while a browser is closed or suspended.
- If notification permission is missing or denied, keep the in-app countdown and warning fully functional.
- Do not request notification permission on first load; request only after a user action that explains the benefit.
- If system time changes or a session is restored with inconsistent timestamps, ask the parent to resume, complete, or cancel; do not silently invent elapsed time.

## 8. Data ownership and persistence

### Browser-local data

Use IndexedDB for:

- Household/session configuration needed for offline use.
- Raw transition sessions and events.
- Local statistics and report-input aggregates.
- Pending parent-requested cloud-review payloads, if retry is supported.

The browser-local database is the source of truth for raw transition history in the MVP. Data can be lost if the user clears browser site data or the browser evicts storage; communicate this and provide a local export/delete option.

### Firestore data

Use Firestore only for data that needs cloud persistence, such as:

- Parent account preferences and consent flags, if the user is signed in.
- Parent-approved routine reports.
- Minimal application metadata required to retrieve the reports.

Do not upload raw transition events by default. Do not create a Firestore collection of each child's activities for the MVP.

### Suggested ownership model

- `users/{uid}`: parent preferences, locale/timezone, consent settings, schema version, created/updated timestamps.
- `users/{uid}/routineReports/{reportId}`: structured reports and their aggregate sample metadata.

Firestore rules must ensure that an authenticated user can read/write only their own user document and report documents. Never trust a client-supplied `uid` as authorization.

### Data lifecycle

Provide:

- Export of local transition history in a documented JSON or CSV format.
- Delete-local-history action with confirmation.
- Delete-cloud-reports action with confirmation.
- Account deletion path that removes that parent's cloud documents and clearly explains that browser-local data is a separate store unless it is also explicitly deleted.
- Schema versioning and safe local database migration.

## 9. Consent and security requirements

- Use a parent/guardian account for cloud-persisted reports. The child does not need an account.
- Firebase Authentication protects access to parent-specific cloud records.
- Firebase App Check must be configured and enforced for Firebase AI Logic. Use the App Check debug provider only in local development; never commit debug tokens or ship debug configuration.
- Use a production Web App Check attestation provider (reCAPTCHA Enterprise) before public production use. Hackathon debug tokens may be used only as permitted by the official rules and Firebase documentation.
- Never put private service-account credentials or server secrets in the browser bundle.
- Treat Firebase client config as public app configuration, not a secret.
- Firestore Security Rules must be tested for unauthenticated, cross-user, malformed, oversized, and unexpected-field writes.
- Cloud fallback consent and cloud routine-analysis consent are separate settings.
- Default both cloud-sharing consents to off unless the parent actively enables them with clear copy.
- Explain exactly which fields are sent for each cloud request and allow the parent to revoke consent.
- Consent revocation takes effect for subsequent requests immediately; it does not retroactively retract a request already sent.
- Avoid logging any raw prompt, generated response, household activity labels, child-related data, or auth token.

## 10. AI safety and output validation

For every model response:

1. Parse structured data safely; treat malformed or truncated output as failure.
2. Validate required fields, length limits, enum membership, and allowed IDs using application code.
3. Reject suggestions that name an activity outside the active allowlist.
4. Reject empty, duplicated, overlong, unsafe, shaming, threatening, or coercive wording.
5. Do not render model output as HTML; render as plain text.
6. Do not let model output call tools, write to Firestore, change settings, alter timers, or transition workflow state.
7. If validation fails, show a deterministic approved template and record `TEMPLATE` provenance.
8. If the model gives a harmful or clinically framed recommendation, discard it and use a safe fallback. Do not ask the cloud model to judge whether its own response is safe.

The weekly analyst must not diagnose, infer a disorder, attribute intent, or claim causality. Every report must show its sample size and reporting window and state that observations are descriptive, not proof of cause.

## 11. Reliability and edge-case requirements

The implementation must explicitly handle:

- Chrome unsupported, old, non-desktop, or missing Prompt API.
- `LanguageModel.availability()` returning available, downloadable, downloading, or unavailable.
- A model download taking minutes, failing, being interrupted, or being removed after storage pressure.
- User activation missing when initializing the local model.
- Local model failure after it previously appeared available.
- Cloud fallback not consented to, cloud unavailable, quota/rate limit, App Check failure, authentication loss, and timeout.
- Browser offline before a session, during a session, during local generation, or during weekly analysis.
- First-run state with no local model downloaded and no network.
- User refreshing, closing, suspending, or reopening the tab during a session.
- Browser timer throttling, system sleep, clock changes, daylight-saving transitions, and timezone changes.
- Duplicate button clicks, concurrent requests, stale responses, repeated completion events, and multiple open tabs.
- IndexedDB unavailable, quota exceeded, migration failure, or local data cleared.
- User changes allowlist, settings, timezone, age band, or consent during an active session.
- No approved alternatives configured, one alternative, too many alternatives, or duplicate activity IDs.
- `suggestedActivityId` absent, invalid, or outside the current allowlist.
- Save point not applicable, save failed, or parent/child chooses to proceed without a save.
- Parent extends repeatedly, cancels, abandons, or leaves the session unfinished.
- Too few transitions for analysis, sparse categories, zero denominators, uneven dates, and empty groups.
- Cloud report generation succeeds but Firestore persistence fails, or persistence succeeds but UI refresh fails.
- Report retry causing duplicate reports or duplicate cost.
- User requests deletion while a cloud request is in flight.
- Accessibility: keyboard-only operation, screen-reader labels, focus return after dialogs, text scaling, reduced motion, and colour-independent status.

Every edge case must have a deterministic expected result and a test. No edge case may leave the application stuck indefinitely or falsely label a session/report as complete.

## 12. Quality attributes and engineering standards

- Use TypeScript with strict type checking.
- Prefer small domain modules and explicit interfaces over a monolithic component.
- Separate domain/state logic, data persistence, Firebase integration, AI prompt/schema code, validation, and presentation.
- Keep model prompts and schema definitions versioned in source control.
- Add unit tests for state transitions, time calculations, validators, aggregations, and consent-mode selection.
- Add integration tests for Firebase AI Logic configuration and Firestore access where test infrastructure allows.
- Add manual acceptance procedures for actual Chrome local inference and cloud fallback; mocks do not count as hardware proof.
- Keep dependencies minimal and pin compatible versions after checking current official docs.
- Do not silently add a backend or third-party analytics provider.
- Errors must be actionable and must not expose secrets or child data.
- UI must communicate loading, downloading, local/cloud generation, template fallback, errors, and retry states.

## 13. Current technical contract and documentation checks

The implementation must verify these facts against live documentation before coding and again before submission:

- Firebase AI Logic Web hybrid inference uses Chrome's Prompt API for on-device requests.
- Web on-device inference is a single-turn operation, not local multi-turn chat; supported input paths include text-only and text plus one image, and structured output is supported.
- `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`, and `ONLY_IN_CLOUD` are valid routing modes.
- `inferenceSource` is available on responses from `PREFER_ON_DEVICE` and `PREFER_IN_CLOUD` and reports `ON_DEVICE` or `IN_CLOUD`.
- The cloud model is explicitly configured via `inCloudParams.model` for every cloud-capable model instance.
- Chrome local model setup must follow the current `initializeDeviceModel()` and user-activation requirements.
- `LanguageModel.availability()` returns readiness states, not a Nano version string.
- Current Chrome hardware and browser requirements must be checked at acceptance-test time.
- Firebase App Check is required for Firebase AI Logic; debug credentials must never be committed.

Official references:

- [Firebase AI Logic — Web hybrid getting started](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)
- [Firebase AI Logic — Web hybrid configuration](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options)
- [Firebase AI Logic — Web hybrid structured output](https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output)
- [Firebase AI Logic — supported models](https://firebase.google.com/docs/ai-logic/models)
- [Firebase AI Logic — App Check](https://firebase.google.com/docs/ai-logic/app-check)
- [Chrome — Prompt API and hardware requirements](https://developer.chrome.com/docs/ai/prompt-api)
- [#BuildHybridAI 2026 official rules](https://firebasehybridaihackathon.devpost.com/rules)

## 14. Definition of Done

A feature is not complete merely because its happy path works. It is complete only when:

- Its acceptance criteria pass.
- Its negative and edge cases have deterministic tests or documented manual tests.
- Its state transitions and data writes are validated by application code.
- Its privacy/consent boundary is respected.
- Its loading, empty, offline, unsupported, error, and retry states are present where relevant.
- It does not overstate model capability or inference provenance.
- It works with AI unavailable using safe deterministic behaviour.
- No debug token, secret, personal data, or raw child-related prompt is committed or logged.
- The relevant automated checks pass and the manual test result is recorded.

The submission is ready only when the repository is public, has an open-source license, includes setup and judging instructions, runs on the declared platform, demonstrates Firebase AI Logic being imported and called at runtime, and includes an English demo video no longer than three minutes uploaded publicly to YouTube, as required by the current hackathon rules.

---

**Constitutional rule:** If a proposed feature weakens the local/cloud separation, privacy defaults, deterministic workflow, child-safety boundary, or honesty of the demo, it must be rejected or explicitly approved through a constitution amendment before implementation.

# Feature Specification: SwitchSteps MVP — Hybrid Transition Coach

**Feature Branch**: `001-mvp-product-spec`

**Created**: 2026-11-15

**Status**: Draft

**Input**: User description: "Create a complete, testable product specification for SwitchSteps using the repository's constitution as the binding project contract. SwitchSteps is a parent-guided transition coach that helps a family move from a screen-based activity to an agreed next activity — responsive Web MVP, local inference on Chrome Desktop through Firebase AI Logic hybrid inference, deterministic session workflow, local-first data, and parent-consented cloud routine analysis."

**Binding contract**: This spec complies with the project constitution (`.specify/memory/constitution.md`, v1.1.0). Where this spec and the constitution disagree, the constitution wins and this spec must be amended first.

---

## Clarifications

### Session 2026-11-15

- Q: When the countdown reaches the warning threshold, should the save-point step begin right away, or only after the countdown fully expires? → A: Immediately at threshold crossing; the countdown keeps running in the background.
- Q: While the family waits for an AI-generated transition plan, what should the app let them do, and how long should it wait before steering them to the deterministic template? → A: "Use template instead" available immediately; automatic template display after 10 seconds of waiting; a valid late result may replace the template only if session state is unchanged.
- Q: Which reporting window should the weekly routine review use when the parent requests it? → A: Parent selects from fixed options — last 7, 14, or 30 local calendar days (default 7).
- Q: Who sets the transition-difficulty context that gets passed to the transition coach, and at what moment? → A: Optional one-tap category on the transition card at generation time — smooth / bumpy / unknown (default unknown).
- Q: What format should the local history export produce? → A: JSON only, with a versioned schema that is human-readable and re-importable.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Complete a guided transition without any AI (Priority: P1)

A parent configures a screen activity, a session duration, and a short list of approved next activities. When the session nears its end, the app shows a countdown and a warning, asks the family to reach a save point, presents the approved alternatives, and records the outcome after the family explicitly confirms that the next activity started. The entire flow works with no AI feature enabled, offline, and on a browser without any local model.

**Why this priority**: The transition workflow is the product. If AI is unavailable, slow, or rejected, the family must still complete a transition and build local history. This story alone is a viable MVP.

**Independent Test**: Configure a session, run it to completion entirely without invoking any AI feature, and verify every state transition, the recorded outcome, and the history entry. Delivers a complete, reusable transition record.

**Acceptance Scenarios**:

1. **Given** a parent has saved a configuration with one screen activity, a 10-minute duration, and three approved alternatives, **When** they start a session, **Then** the app enters the active state and displays a live countdown computed from a persisted end timestamp.
2. **Given** an active session whose remaining time reaches the configured warning threshold, **When** the threshold is crossed, **Then** the app displays a warning state with a text label (not colour alone) and the countdown continues.
3. **Given** a warning state for a save-relevant activity, **When** the app reaches the save-point step, **Then** the parent/child can explicitly confirm "saved", "not applicable", or "unable to save"; choosing "unable to save" requires an explicit acknowledgement before the flow continues.
4. **Given** a confirmed save state, **When** the app shows alternatives, **Then** only parent-approved activities are offered, and selecting one does **not** complete the transition.
5. **Given** a selected alternative, **When** the parent/child presses the explicit confirmation action ("We started this activity"), **Then** the app records a completed transition with a neutral outcome label and shows it in local history.
6. **Given** an active session, **When** the parent cancels it or leaves it unfinished, **Then** the outcome is recorded as cancelled or abandoned, never as a successful transition, and never with negative language about the child.

---

### User Story 2 — Get AI transition guidance with honest provenance (Priority: P2)

During a transition, the family can request transition language. When the local model is ready, the app generates a short, structured plan (child-facing line, parent-facing line, save cue, and optionally a suggested activity drawn from the parent-approved list). The app always displays where the result actually came from — on-device, cloud fallback, or a deterministic template — and the model can never change the session state, the final choice, or any parental rule.

**Why this priority**: This is the hybrid AI differentiator and the hackathon's core requirement, but it must layer onto a working deterministic product (Story 1), never replace it.

**Independent Test**: Request a transition plan in three controlled conditions — local model ready, cloud fallback consented, and no AI available — and verify the generated content, validation, and the displayed provenance label in each case.

**Acceptance Scenarios**:

1. **Given** a parent who has enabled cloud fallback and a transition request on a qualifying desktop browser, **When** the app generates a plan, **Then** the displayed source label matches the actual response's reported inference source ("ON DEVICE · Generated on this device" or "IN CLOUD · Used cloud fallback").
2. **Given** a parent who has **not** enabled cloud fallback, **When** local inference is unavailable or fails, **Then** the app never sends a cloud request and immediately shows a deterministic template labelled as template content.
3. **Given** any generated plan, **When** the response is validated, **Then** a suggested activity outside the parent-approved allowlist is rejected, and a plan with missing, overlong, empty, or unsafe (shaming, threatening, or punitive) wording is discarded and replaced by a template with `TEMPLATE` provenance.
4. **Given** a displayed plan, **When** the parent/child acts on it, **Then** the model's suggestion never marks the transition complete, extends the session, changes settings, or writes trusted workflow records; only explicit user actions do.
5. **Given** a hybrid response whose provenance value is absent or unrecognised, **When** the plan is displayed, **Then** the label reads "Source not confirmed" and never claims local or cloud execution.

---

### User Story 3 — Manage privacy, consent, and data (Priority: P2)

A parent can see exactly what data the app keeps and what leaves the device, control two separate cloud consents (transition cloud fallback and cloud routine analysis, both off by default), export their local history, delete local history and cloud reports as separate confirmed actions, and sign out. Raw transition history never leaves the device by default, and consent revocation applies to all subsequent requests immediately.

**Why this priority**: The constitution makes privacy a product requirement, not polish; without visible, working data controls the product is not acceptable for family use.

**Independent Test**: Toggle each consent, inspect what each cloud request would send (fields only), export, delete local history, delete cloud reports, and sign out — verifying each action's effect and that no raw event history is included in any cloud payload.

**Acceptance Scenarios**:

1. **Given** default settings, **When** the parent reviews the privacy screen, **Then** both cloud consents are off, the app explains in plain language what is stored locally, and no cloud request occurs during normal local use.
2. **Given** a parent preparing to enable a cloud consent, **When** the consent UI is shown, **Then** it lists exactly which fields are sent for that feature and states that revocation affects future requests only.
3. **Given** accumulated local history, **When** the parent exports it, **Then** a readable, versioned file downloads, and **When** the parent confirms local deletion, **Then** local records are removed while cloud-persisted reports (if any) remain a separate deletion action.
4. **Given** cloud-persisted reports, **When** the parent deletes them with confirmation, **Then** the cloud copies are removed and local history is unaffected.
5. **Given** an in-flight cloud request, **When** the parent revokes the relevant consent, **Then** the in-flight request is not retroactively retracted but every subsequent request is blocked, and the UI communicates this honestly.

---

### User Story 4 — Review routine patterns via parent-triggered cloud analysis (Priority: P3)

A parent can request a weekly routine review. The app calculates aggregate statistics locally, checks a minimum-data gate, and — only with separate consent and an explicit parent action — sends aggregate counts and category summaries (never raw events) to a cloud-only model, which returns a structured, qualified report with observed patterns, one low-risk experiment, its sample size, and an uncertainty statement. On any failure the app keeps the locally calculated descriptive summary and offers a retry.

**Why this priority**: This demonstrates the "cloud over time" half of the hybrid architecture and is valuable, but it depends on completed transitions (Story 1) and separate consent (Story 3), so it comes after them.

**Independent Test**: Seed sufficient (and separately, insufficient) local history, attempt a review in each case, and verify the gate behaviour, the aggregate-only payload, report validation, and failure handling.

**Acceptance Scenarios**:

1. **Given** fewer than the required eligible completed transitions or fewer than the required distinct dates, **When** the parent requests a review, **Then** no cloud request is made and the app explains that more observations are needed, stating the current counts.
2. **Given** sufficient eligible data and separate consent enabled, **When** the parent explicitly requests the review, **Then** only aggregate counts, category-level summaries, the reporting window, the family timezone, the sample size, and the number of distinct days are sent — never raw timelines, identifiers, or free-form notes.
3. **Given** a returned report, **When** it is validated, **Then** it contains a neutral summary, at most three observed patterns each backed by its supporting count, exactly one low-risk experiment, the reporting window, the sample size, and an explicit uncertainty statement — and any causal, diagnostic, or certainty claim causes rejection, not display.
4. **Given** a cloud failure (offline, quota, timeout, or service error), **When** the review fails, **Then** the locally calculated descriptive summary remains visible, clearly distinguished from any AI report, with a retry action and no fabricated report content.

---

### Edge Cases

The full traceable matrix is in the **Edge-Case Test Matrix** section below (EC-01 … EC-42). Highlights:

- What happens when the browser does not support the required local-inference API at all? (Template-only product; no misleading readiness claims — EC-01, EC-02.)
- How does the system behave when the model is downloading, interrupted, or removed under storage pressure? (Bounded progress states; template fallback; session never blocked — EC-05 … EC-08.)
- What happens when the browser is closed, refreshed, or throttled mid-session? (Persisted timestamps; safe rehydration; parent decides on inconsistent time — EC-15 … EC-19.)
- How are duplicate clicks, stale AI responses, and multiple tabs handled? (Idempotency; stale-response rejection; single-active-session conflict resolution — EC-24 … EC-27.)
- What happens when storage is unavailable, full, or cleared? (Explicit failure states; no silent data loss — EC-28 … EC-31.)
- What happens with insufficient, sparse, or malformed analysis data? (Gate blocks; zero denominators never produce misleading numbers — EC-32 … EC-35.)
- What happens on consent revocation, sign-out, or deletion during in-flight requests? (Honest, bounded handling — EC-36 … EC-40.)

---

## Requirements *(mandatory)*

### Functional Requirements

**Configuration**

- **FR-001**: System MUST let a parent choose the current screen activity from a controlled category catalog and set a session duration between 5 and 120 minutes (default 30).
- **FR-002**: System MUST let a parent optionally select one coarse age band from a fixed list; if unset, transition prompts omit age-band context.
- **FR-003**: System MUST let a parent choose a tone from a small fixed allowlist (minimum: Calm, Encouraging).
- **FR-004**: System MUST let a parent define 1–8 approved next activities, each with a unique identifier and a short label from controlled categories; duplicate IDs and empty labels MUST be rejected with clear errors.
- **FR-005**: System MUST provide two independent consent switches — (a) cloud fallback for transition suggestions, (b) cloud routine analysis — both defaulting to off, each with plain-language copy of exactly what is sent.
- **FR-006**: System MUST persist configuration locally and restore it after restart.
- **FR-007**: System MUST let a parent edit configuration at any time; edits to the approved-alternatives list during an active session MUST take effect only for future alternative-selection steps, never invalidate an already-displayed choice set mid-step.

**Session lifecycle**

- **FR-008**: Starting a session MUST create an active session with a persisted end timestamp; all remaining-time calculations MUST derive from that persisted timestamp and be recomputed on page load, visibility change, and focus — never by decrementing a counter as the sole source of truth.
- **FR-009**: System MUST transition to a warning state when remaining time reaches the configured threshold (default: 2 minutes before end), announced with text and icon, never colour alone. The save-point step (or, for non-save activities, the alternative-selection step) MUST begin immediately when the threshold is crossed, while the countdown continues running in the background.
- **FR-010**: System MUST support a bounded extension (default: at most 2 extensions of up to 15 minutes each, configurable), each recorded as an auditable extension event, after which the session returns to the active state.
- **FR-011**: For save-relevant activity categories, the workflow MUST include a save-point step where the parent/child explicitly confirms "saved", "not applicable", or "unable to save"; "unable to save" MUST require an explicit acknowledgement before the flow continues.
- **FR-012**: After save confirmation, the app MUST show exactly the parent-approved alternatives and require selection before the confirmation step.
- **FR-013**: A transition MUST be completed only by an explicit confirmation action ("We started this activity"); selecting an alternative or confirming a save MUST NOT count as completion.
- **FR-014**: Parent MUST be able to cancel an active session (recorded as cancelled) and the system MUST record an unfinished session as abandoned; neither outcome may be presented in negative language about the child.
- **FR-015**: Terminal outcomes MUST be immutable; any correction MUST create a new auditable correction event referencing the original record rather than rewriting history.
- **FR-016**: System MUST record every session outcome with a neutral label (completed / extended / cancelled / abandoned) and never label a child as bad, non-compliant, difficult, or failed.
- **FR-017**: System MUST fully function when notification permission is missing or denied; permission MUST be requested only after a user action that explains the benefit, never on first load, and timers/warnings MUST NOT depend on OS-level notifications.
- **FR-018**: On restored sessions with inconsistent or changed-clock timestamps, system MUST ask the parent to resume, complete, or cancel rather than silently inventing elapsed time.
- **FR-019**: System MUST communicate that in-app timers are not OS-level enforcement and may not fire while the browser is closed or suspended.

**AI Job A — Local Transition Coach**

- **FR-020**: Each transition-coach request MUST be a single-turn request built exclusively from controlled fields: optional age band, current activity ID and label, transition difficulty category selected via an optional one-tap control on the transition card at generation time (smooth / bumpy / unknown; default unknown), save state, app-computed minutes remaining, approved alternative IDs and labels, and selected tone. No names, free-form notes, raw history, multi-turn transcript, or media inputs are permitted.
- **FR-021**: Routing MUST follow consent: cloud fallback enabled → prefer-on-device routing with an explicitly configured cloud model; cloud fallback disabled → strict local-only routing.
- **FR-022**: Every response MUST be validated at runtime regardless of schema configuration: required fields, length limits, enum membership, allowlist membership of any suggested activity.
- **FR-023**: A suggested activity outside the current allowlist MUST be rejected; the suggestion MUST NEVER make the final selection or change app state.
- **FR-024**: Provenance MUST be displayed from the actual response's reported inference source; absent or unrecognised values MUST display "Source not confirmed". Provenance MUST NEVER be inferred from browser type, hardware, availability, or network state.
- **FR-025**: If local inference is unavailable, fails, or validation fails, the app MUST display a deterministic approved template and record `TEMPLATE` provenance; a template MUST ALWAYS be available for every transition category and tone. While a generation request is pending, a "Use template instead" action MUST be available immediately; if no validated result arrives within 10 seconds, the app MUST automatically display the template, and a valid AI result arriving later MAY replace it only if the session state is unchanged (otherwise it is discarded per FR-028).
- **FR-026**: Generated text containing shaming, threats, guilt, punitive recommendations, diagnoses, or clinically framed claims MUST be discarded and replaced by a safe fallback without asking a model to judge its own output.
- **FR-027**: Model output MUST be rendered as plain text, never as markup that could execute, and MUST be visually and structurally separated from app-owned controls and workflow state.
- **FR-028**: Repeated generation requests MUST be safe: duplicate clicks produce at most one live request or reuse the last valid result, and stale responses arriving after session state changed MUST be discarded.

**AI Job B — Cloud Routine Analyst**

- **FR-029**: The routine analyst MUST use a separate, cloud-only model instance and MUST run only on an explicit parent action with the separate cloud-analysis consent enabled.
- **FR-030**: The request payload MUST contain only locally calculated aggregates: reporting window and family timezone, total eligible transitions, counts by outcome, counts grouped by current activity, next-activity category, and time-of-day bucket, save-point and advance-choice usage counts, sample size, and number of distinct calendar days. Raw timelines, individual event records, identifiers, and free-form text are prohibited.
- **FR-031**: A minimum-data gate MUST block all model calls below at least 8 eligible completed transitions across at least 3 distinct local calendar dates in the selected window; the reporting window MUST be selected by the parent from fixed options — last 7, 14, or 30 local calendar days (default 7), with local-time calendar boundaries and the family's timezone applied. Below the gate the app MUST show current counts and explain that more observations are needed, and MUST describe the gate as a product threshold, not statistical proof.
- **FR-032**: Every returned report MUST be validated to contain: a short neutral summary, at most 3 observed patterns each with its supporting count/sample size, exactly one low-risk experiment, the reporting window, the eligible sample size, and an explicit uncertainty/limitations statement.
- **FR-033**: Reports containing causal claims, diagnoses, certainty, or guaranteed behavioural improvement MUST be rejected, not displayed.
- **FR-034**: On cloud failure (offline, quota, timeout, auth, or service error) the app MUST keep the locally calculated descriptive summary — clearly labelled as distinct from an AI report — and offer a retry without fabricating content.
- **FR-035**: Review requests and retries MUST be idempotent so that retries cannot create duplicate reports or duplicate cloud cost; a failed request MUST NOT persist a fake report.

**Data & persistence**

- **FR-036**: All raw sessions, transition events, configuration, and local aggregates MUST be stored in browser-local storage on this device, which is the source of truth for transition history.
- **FR-037**: Local persistence MUST use versioned schemas with safe migrations; corrupted or partially written records MUST be handled without silent data loss, and migration failure MUST surface an explicit recovery state.
- **FR-038**: Every persisted event MUST carry a stable unique identifier and an idempotency key; duplicate writes MUST NOT create duplicate outcomes.
- **FR-039**: An active session MUST survive refresh, tab close/reopen, and browser suspension, resuming with correct remaining time; concurrent tabs MUST be prevented from running duplicate active sessions via conflict resolution rather than silent duplication.
- **FR-040**: System MUST provide local history export in a documented, versioned JSON format (human-readable and re-importable) and confirmed deletion of local history, cloud reports, and account records as separately labelled actions.
- **FR-041**: Cloud persistence MUST be limited to the parent profile/preferences/consent document and parent-approved routine reports; raw per-transition events MUST NOT be uploaded by default.

**Privacy & security**

- **FR-042**: Cloud-persisted data MUST require a parent account; the product MUST NOT create child accounts or require child identity data (name, exact birth date, voice, face, location, contact details).
- **FR-043**: Cloud records MUST be enforceable as owner-only via server-side rules; client-side checks alone MUST NOT be treated as authorization.
- **FR-044**: Application-integrity protection for cloud services MUST be enforced; a development-only debug attestation provider is permitted solely in local development and its tokens MUST never be committed or shipped.
- **FR-045**: System MUST NOT log raw prompts, generated child-facing text, personal routine data, or auth tokens to console, analytics, crash reports, or server logs.
- **FR-046**: Before each distinct cloud request type, the UI MUST show which fields are sent; consent revocation MUST take effect for all subsequent requests immediately and MUST be communicated as not retroactive.
- **FR-047**: Account switching and sign-out MUST be treated as data-isolation boundaries; on sign-out the app MUST leave no cross-account access to local or cloud data on the same browser profile.

**Accessibility & reliability**

- **FR-048**: The complete core transition flow MUST be operable with keyboard only, with visible focus styles and focus restoration after dialogs.
- **FR-049**: All statuses (warning, save state, provenance, errors, loading) MUST be conveyed with text; colour MUST never be the sole indicator.
- **FR-050**: The UI MUST support reduced-motion preferences and reasonable text scaling, and MUST present bounded states (loading, downloading, template, local, cloud, error, offline, retry) with no indefinite spinner on any AI path.

### Key Entities *(include if feature involves data)*

- **ParentConfiguration**: household-level settings — activity catalog selections, default duration, optional age band, tone, approved-alternatives list, both consent flags, schema version.
- **Activity**: a controlled category entry with unique ID, short label, category, and a save-relevance flag; referenced by configurations, sessions, and suggestions.
- **Session**: one screen-time session — selected activity, planned duration, persisted end timestamp, extension count, current workflow state, and terminal outcome; immutable terminal outcomes with correction-event references.
- **TransitionEvent**: an atomic, idempotent, timestamped workflow event (state change, save acknowledgement, extension, selection, completion, correction) with stable ID and event type.
- **TransitionPlan**: AI or template output — child-facing line, parent-facing line, save cue, optional suggested activity ID (must match allowlist), and provenance (on-device / in-cloud / template / not-confirmed); never a workflow state.
- **AggregatedSummary**: locally calculated, identifier-free counts for a reporting window — outcome counts, grouped counts, sample size, distinct-day count, timezone, schema version.
- **RoutineReport**: a parent-approved cloud analysis result — neutral summary, ≤3 count-backed patterns, one experiment, reporting window, sample size, uncertainty statement, and generation provenance (AI report vs. local descriptive summary).
- **ConsentSettings**: two independent flags (transition cloud fallback; cloud routine analysis) with change history and effective-from semantics.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A parent can complete the entire configured-to-completed transition flow in under 5 minutes of interaction time for a short session, and the seeded 30-second demo path runs end-to-end in approximately 30 seconds.
- **SC-002**: 100% of AI-dependent features have a reachable deterministic fallback: in a test matrix covering no model, failed generation, and invalid responses, the family can always complete the transition without waiting indefinitely (zero unbounded loading states).
- **SC-003**: In all tested generations, every displayed provenance label matches the actual recorded provenance with zero mismatches; unknown provenance is never displayed as local or cloud.
- **SC-004**: With both consents off, zero cloud requests are emitted during a full local workflow run (verified by payload inspection), and every cloud payload that is emitted contains only aggregate/controlled fields with zero raw event records or personal identifiers.
- **SC-005**: 100% of review requests below the minimum-data gate are blocked before any model call, with the current counts shown to the parent.
- **SC-006**: A first-time parent can complete initial setup (activity, duration, alternatives, tone) in under 5 minutes using only on-screen guidance.
- **SC-007**: After a refresh or browser restart mid-session, the session resumes with remaining time accurate to within one second of the persisted schedule in all tested cases, including across daylight-saving and timezone changes within the same reporting window.
- **SC-008**: The core flow is completable using keyboard only, and every status is understandable without relying on colour (verified with a screen reader and greyscale check).
- **SC-009**: Every edge case in the Edge-Case Test Matrix has a defined expected outcome and a passing automated or documented manual test before slice acceptance.
- **SC-010**: A fresh device/browser profile with no prior data can complete a full transition using templates (first-run offline-safe behaviour).

---

## Assumptions

- **Users**: One household per parent account; parent and child may share a device; the parent is present for setup and cloud actions; the child interacts mainly with the transition screen. No child authentication.
- **Device & browser**: A current desktop Chrome browser is the supported local-inference target; other browsers get the deterministic template experience (cloud-only where separately consented and supported). Chrome version and hardware requirements are re-verified against live documentation at build and acceptance time rather than hard-coded here.
- **Language & locale**: English-only UI for the MVP; dates use the family's configured local calendar and timezone.
- **Defaults**: Warning threshold 2 minutes; extension limits 2 × up to 15 minutes; approved alternatives 1–8; minimum-data gate 8 eligible completions across ≥3 distinct local dates; routine-review reporting window options 7/14/30 local calendar days (default 7); transition-difficulty categories smooth / bumpy / unknown (default unknown). All are configurable in configuration, not magic numbers in logic.
- **Data durability**: Browser-local data can be lost if site data is cleared; the product communicates this and provides export. Cloud persistence is opt-in only.
- **Demo seeding**: The demo household is preconfigured so the primary demo requires no live setup typing.
- **Dependencies**: The hybrid AI capability depends on the documented platform hybrid-inference integration and its current API surface; any uncertain API detail is recorded as an implementation verification task (see Binding Platform & AI Contracts) rather than guessed.

---

## Binding Platform & AI Contracts *(constitution-mandated)*

These are binding product contracts from the constitution, recorded here so every downstream artifact inherits them. They are contracts, not implementation choices, and MUST NOT be re-litigated during planning or tasks.

1. **Platform**: Responsive Web MVP; local inference on Chrome Desktop only. No Android-native implementation in this MVP; Chrome mobile has no supported built-in model path for this design. A future native client requires its own platform specification.
2. **AI Job A routing**: `PREFER_ON_DEVICE` only when the parent enabled cloud fallback (with the cloud model explicitly set via `inCloudParams.model` for every cloud-capable instance); otherwise `ONLY_ON_DEVICE` with deterministic template fallback. Never silently convert local-only to cloud.
3. **AI Job B routing**: `ONLY_IN_CLOUD`, parent-triggered, separately consented, aggregates only.
4. **Structured output**: Job A returns `childLine`, `parentLine`, `saveCue`, optional `suggestedActivityId` (allowlist-checked). Job B returns the RoutineReport shape in FR-032. Runtime validation is mandatory even when schemas are configured.
5. **Local model identity**: Always described as "Chrome built-in model (Gemini Nano, version determined by Chrome/AICore)". Availability states never imply a version.
6. **Provenance labels**: `ON DEVICE · Generated on this device`, `IN CLOUD · Used cloud fallback`, `Source not confirmed`, and `TEMPLATE` — exactly, and only from actual response data or known explicit mode.
7. **Hardware acceptance**: Gate A (proven on-device on qualifying hardware, recorded with device/OS/browser/SDK details) or Gate B (actual cloud-fallback response on non-qualifying hardware with the required disclosure wording). The known development machine (8 GB RAM, 4-core i5-8250U, 2 GB VRAM) qualifies for Gate B only.
8. **Verification duty**: All platform/API/model-identifier facts are verified against live official documentation before coding and again before submission (references below). Uncertain details become implementation verification tasks.
9. **Model identifiers**: Centralized in configuration; the cloud model example `gemini-3.8-flash` is verified at build time against the supported-model list and never hard-promised in UI copy.

---

## State Model

States: `CONFIGURED`, `ACTIVE`, `WARNING_DUE`, `SAVE_POINT_PENDING`, `PROGRESS_CONFIRMED`, `ALTERNATIVE_SELECTION`, `COMPLETED`, plus non-linear states `EXTENDED`, `CANCELLED`, `ABANDONED`, `SAVE_NOT_POSSIBLE`.

| From | Event | To |
| --- | --- | --- |
| CONFIGURED | Parent starts session | ACTIVE |
| ACTIVE | Remaining time ≤ threshold | WARNING_DUE |
| ACTIVE | Parent approves bounded extension | EXTENDED → ACTIVE |
| WARNING_DUE | Threshold crossed; save-relevant activity | SAVE_POINT_PENDING |
| WARNING_DUE | Threshold crossed; save not applicable | ALTERNATIVE_SELECTION |
| SAVE_POINT_PENDING | Saved / not applicable confirmed | PROGRESS_CONFIRMED |
| SAVE_POINT_PENDING | Unable to save + explicit acknowledgement | SAVE_NOT_POSSIBLE → PROGRESS_CONFIRMED |
| PROGRESS_CONFIRMED | Continue | ALTERNATIVE_SELECTION |
| ALTERNATIVE_SELECTION | Alternative selected + explicit completion confirmation | COMPLETED (terminal) |
| ACTIVE / WARNING_DUE | Parent cancels | CANCELLED (terminal) |
| ACTIVE / WARNING_DUE | Session ends without completion | ABANDONED (terminal) |

Invariants: terminal states are immutable (corrections create auditable correction events); `EXTENDED` and `SAVE_NOT_POSSIBLE` are transitional records, not terminal outcomes; `TEMPLATE` provenance is event metadata, never a workflow state; illegal transitions are rejected with typed reasons; completion exists only via FR-013. The save-point step is triggered by crossing the warning threshold, not by countdown expiry; the countdown continues in the background during the save and selection steps (clarified 2026-11-15).

---

## Screens (minimum set)

1. **Welcome / privacy explanation** — what the app does, what stays on the device, what cloud use means.
2. **Parent setup** — activity, duration, optional age band, tone, approved alternatives, both consent switches with field disclosure.
3. **Home / session setup** — start a session from saved configuration.
4. **Active session** — countdown, warning state, extension and cancel actions.
5. **Transition card** — generated or template content with the exact provenance label and regenerate action.
6. **Save-point acknowledgement** — saved / not applicable / unable to save (with acknowledgement).
7. **Alternative selection & completion** — approved choices plus the explicit "We started this activity" confirmation.
8. **Transition history** — neutral outcome labels, correction evidence, no child-negative language.
9. **Weekly routine review** — minimum-data gate status, separate consent, report with provenance (AI vs. local descriptive summary), retry.
10. **Settings / privacy / data management** — consent toggles, export, local delete, cloud report delete, sign out.

---

## Edge-Case Test Matrix

Each row MUST have a defined expected outcome and a test (automated where possible, documented manual otherwise) before slice acceptance.

**Environment & model readiness**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-01 | Local-inference API unsupported / browser too old / non-desktop | Template-only experience; no false readiness claims |
| EC-02 | `availability()` = unavailable | "Prepare local AI" guidance or template; no generation attempt loop |
| EC-03 | `availability()` = downloadable / downloading | Bounded progress UI; session workflow never blocked |
| EC-04 | User activation missing for model initialization | Clear prompt to tap once; no silent failure |
| EC-05 | Model download delayed (minutes) | Family can proceed with templates immediately |
| EC-06 | Download fails or is interrupted | Error state + retry; no corruption; template works |
| EC-07 | Storage pressure removes model after prior availability | Re-detect; template fallback; honest state |
| EC-08 | Disk below retention threshold | Model-removal messaging; template path |

**Generation & responses**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-09 | Local generation fails after prior success | Template fallback; retry path |
| EC-10 | Cloud fallback consent off; local fails | Template only; zero cloud requests |
| EC-11 | Cloud error / offline / quota / App Check failure / timeout | Honest error + template; metadata-only logging |
| EC-12 | Unsupported cloud model identifier | Config-level failure surfaced; no silent model swap |
| EC-13 | Malformed / empty / truncated response | Treated as failure → template, `TEMPLATE` provenance |
| EC-14 | Missing / extra fields, overlong strings, unsafe wording | Field-level validation rejects → template |
| EC-14b | Provenance field absent or unknown | "Source not confirmed" label |

**Session time & lifecycle**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-15 | Refresh / tab close / reopen mid-session | Session resumes with correct remaining time |
| EC-16 | Browser sleep / throttled timers | Time recomputed from persisted timestamp on wake |
| EC-17 | System clock change / DST / timezone change mid-session | Parent asked to resume, complete, or cancel; no invented elapsed time |
| EC-18 | Timer expires while tab hidden | Warning/completion surface on return; never silent auto-completion |
| EC-18b | Notification permission denied or unsupported | In-app countdown/warnings fully functional; permission requested only after an explanatory user action (FR-017) |
| EC-19 | Extension limit reached | No further extension offered; recorded honestly |
| EC-20 | Cancel / abandon at any non-terminal state | Terminal outcome recorded; never counted successful |

**Concurrency & input safety**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-24 | Duplicate completion / save / generate clicks | Idempotent; single effect |
| EC-25 | Stale AI response after state changed | Discarded; never applied |
| EC-26 | Two tabs run sessions concurrently | Single-active-session enforcement or explicit conflict resolution |
| EC-27 | Allowlist edited during active session | Next selection step uses new list; in-flight step unaffected |

**Storage**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-28 | Local storage unavailable | Explicit degraded state; no silent loss |
| EC-29 | Quota exceeded | Bounded error + recovery guidance |
| EC-30 | Site data cleared mid-project | Communicated durability limits; export offered |
| EC-31 | Migration failure | Explicit recovery state; no data destroyed |

**Configuration validity**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-32 | Zero or one approved alternative | Valid; single-choice selection works |
| EC-33 | Invalid / duplicate activity IDs | Rejected at configuration time with clear errors |
| EC-34 | Save not applicable / not possible | Explicit acknowledgement paths per FR-011 |

**Analysis**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-35 | Below minimum-data gate (count or distinct dates) | No model call; explanation with current counts |
| EC-36 | Empty groups / zero denominators / sparse categories | No NaN or misleading percentages; "not enough data" shown |
| EC-37 | Retry after timeout | Idempotent; no duplicate report or cost |
| EC-38 | Report generated but persistence fails | Report marked unpersisted; retry offered; no fake record |
| EC-39 | Causal / diagnostic / certain claim in report | Rejected; not displayed |

**Privacy lifecycle**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-40 | Consent revoked while request in flight | In-flight not retracted; future requests blocked; UI honest |
| EC-41 | Sign-out / account switch on shared browser | Data isolation enforced; no cross-account access |
| EC-42 | Deletion (local / cloud / account) with confirmation | Correct store affected; local and cloud independently labelled |

**Accessibility**

| ID | Condition | Expected outcome |
| --- | --- | --- |
| EC-43 | Keyboard-only / screen reader / reduced motion / text scaling / high contrast | Full core flow usable; statuses textual |

---

## 30-Second Demo Script

Primary demo (preconfigured household, local model prepared where hardware allows):

- **0–4s**: Open the preconfigured active session with 2 minutes remaining; countdown and warning visible.
- **4–10s**: Generate the transition plan; show the actual source chip (ON DEVICE / IN CLOUD per the recorded gate evidence).
- **10–17s**: Acknowledge the save point.
- **17–24s**: Select an approved next activity.
- **24–30s**: Confirm "We started this activity"; show the recorded outcome in history.

Extended demo: parent-triggered cloud routine review showing the minimum-data gate, the aggregate-only payload disclosure, the structured report with uncertainty statement, and retry behaviour on failure.

Hardware honesty: if only Gate B evidence exists, the demo narration uses the required disclosure wording (Binding Platform & AI Contracts, item 7).

---

## Out of Scope

- Android-native or iOS clients (separate future platform specifications).
- Blocking, monitoring, or controlling third-party apps or the OS; verifying third-party save state; OS-level screen-time enforcement.
- Multi-turn local chat; audio, video, PDF, or image inputs; long-running agent workflows.
- Clinical, diagnostic, therapeutic, or behavioural-science claims; personalised behavioural profiles of the child.
- Child accounts or child identity collection (names, exact birth dates, voice, face, location, contacts).
- Public/social features, multi-family communities, reward economies, content marketplaces.
- Automatic uploads of raw transition history; background timers/notifications while the browser is closed.
- Scientific validation of the minimum-data threshold.

---

## Hackathon Submission Requirements

- Public source repository with an open-source license, containing all source, assets, and setup/judging instructions.
- Source code that imports and calls the hybrid AI integration at runtime (demonstrably, not as a mock).
- Firebase AI Logic configured with App Check enforced; no debug tokens, secrets, or child data committed.
- Judge-accessible hosted demo on the declared Web/Chrome platform where feasible.
- Public English demo video ≤ 3 minutes (primary 30-second flow + extended cloud-review demo), with honest hardware/provenance disclosure.
- Devpost description covering value proposition, hybrid usage, features, and limitations; rules re-checked live immediately before submission.

---

## References (official documentation to re-verify before implementation and submission)

- Firebase AI Logic overview: https://firebase.google.com/docs/ai-logic
- Web hybrid getting started: https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
- Web hybrid configuration options: https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
- Web hybrid structured output: https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
- Supported models: https://firebase.google.com/docs/ai-logic/models
- App Check for AI Logic: https://firebase.google.com/docs/ai-logic/app-check
- Chrome Prompt API & hardware requirements: https://developer.chrome.com/docs/ai/prompt-api
- Hackathon rules: https://firebasehybridaihackathon.devpost.com/rules

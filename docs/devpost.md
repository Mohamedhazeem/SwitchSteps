# Devpost description — SwitchSteps

> Copy/paste source for the Devpost submission. Keep claims honest: local inference is only
> claimed where Gate A evidence exists; otherwise disclose the Gate B cloud-fallback wording.

## Elevator pitch

**SwitchSteps** is a calm, family-friendly transition coach that helps a parent and child move from
a screen-based activity to an agreed next activity — with advance warnings, an in-app countdown, a
save-point reminder, parent-approved choices, and an explicit completion step. It is a
**Firebase AI Logic hybrid** app: a consent-gated, on-device-first **Transition Coach** suggests
wording for the hand-off, and a separate, parent-triggered **Cloud Routine Analyst** turns
locally-computed aggregates into a cautious weekly reflection.

## The problem

Transitions away from screens are a daily flashpoint for many families. Existing tools either
**block** apps (adversarial, and they don't help the hand-off) or just **time** them (no support
for the moment that matters). SwitchSteps focuses on the transition itself: a predictable,
parent-controlled routine with optional, honest AI help — and it never claims to control other apps
or to guarantee behaviour.

## How it works (Firebase AI Logic hybrid)

- **Job A — Transition Coach (hybrid, on-device first).** One short, single-turn request built from
  controlled fields only (age band, activity category/label, difficulty, save state, minutes
  remaining, parent-approved alternatives, tone). If the parent has opted into cloud fallback the
  request uses `PREFER_ON_DEVICE` with an explicit `inCloudParams.model`; otherwise it uses
  `ONLY_ON_DEVICE` with a deterministic template fallback. Structured output (`childLine`,
  `parentLine`, `saveCue`, optional `suggestedActivityId`) is validated at runtime, and the
  suggested activity must be on the parent's allowlist. The app always shows the **actual**
  `inferenceSource` — `ON DEVICE · Generated on this device` or `IN CLOUD · Used cloud fallback`.
- **Job B — Cloud Routine Analyst (`ONLY_IN_CLOUD`, parent-triggered).** Runs only with separate
  cloud-analysis consent and an explicit parent action. Statistics are computed **locally**; only
  **aggregates** (counts by outcome/activity/time bucket, sample size, distinct days) are sent —
  never raw transition history. A minimum-data gate (≥8 completions across ≥3 distinct days) is a
  product threshold, not statistical proof. The report is explicitly uncertain and never claims
  causation or diagnosis; on failure the local summary stays and nothing is fabricated.
- **Deterministic core.** Ordinary application code — never the model — owns timers, the transition
  state machine, save confirmation, approvals, completion, consent, aggregation, and outcomes.
  Model output is rendered as a **suggestion**, never as an application command.

## Key features

- Countdown with persisted target timestamps (recomputed on reload/visibility/focus), warning
  period, bounded extensions, and cancel/abandon paths.
- Save-point acknowledgement: **saved / not applicable / unable to save** (with explicit ack).
- Parent-approved next-activity selection and an **explicit** "we started this activity"
  confirmation (selection is not completion).
- Honest provenance chips, template fallback for every AI feature, and no indefinite spinners.
- Local-first data: raw history in IndexedDB with export/delete; optional Firestore for parent
  profile/consent and approved reports, protected by owner-only security rules.
- Two separate, default-off cloud consents with clear "what leaves the device" copy.
- Accessible: keyboard-only flow, visible focus, screen-reader semantics, reduced-motion and
  high-contrast support, and a mobile layout explicitly labelled cloud-only.

## Built with

- **Firebase AI Logic** (hybrid Web inference via the Firebase JS SDK) + **Chrome built-in Prompt API**
  (Gemini Nano, version managed by Chrome/AICore).
- Firebase **App Check** (reCAPTCHA Enterprise; mandatory for AI Logic), **Authentication**,
  **Firestore** (+ Security Rules).
- **Next.js** (App Router, static export), **React**, strict **TypeScript**, **IndexedDB**,
  **Vitest**, **Playwright**.

## Limitations (honest)

- Local inference requires Chrome Desktop 148+ on qualifying hardware; other devices use
  templates/cloud-only and the UI says so.
- No Android/iOS local inference; no third-party app blocking, monitoring, or save detection.
- Not a clinical tool; no diagnosis, no guaranteed behaviour change.
- Raw transition history is local-only and is lost if browser site data is cleared (export provided).

## Try it

- Hosted demo: _<add the deployed `out/` URL>_
- Repo: <https://github.com/Mohamedhazeem/SwitchSteps>
- Demo video (≤3 min, English): _<add YouTube URL>_
- Setup: see the repo `README.md` (Node 22, Firebase config in `.env.local`, `npm run dev`).

## Demo plan (≤3 minutes)

1. 0:00–0:20 — the problem and the product boundary (a coach, not a blocker).
2. 0:20–0:50 — 30-second core flow: active session → transition suggestion with the real source
   chip → save point → choose an approved activity → explicit completion.
3. 0:50–1:40 — the Firebase AI Logic hybrid: show the on-device/cloud provenance label, and the
   template fallback when the model is unavailable.
4. 1:40–2:30 — extended cloud routine review: gate, local aggregate summary, AI report with
   uncertainty, and the honest failure/retry path.
5. 2:30–3:00 — privacy, accessibility, and limitations; close.

> If local inference was not proven on qualifying hardware, use the verbatim Gate B disclosure in
> `manual/gate-b.md` during the demo.
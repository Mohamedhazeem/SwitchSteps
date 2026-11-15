# Quickstart: Setup & Validation — SwitchSteps MVP

**Date**: 2026-11-15 · Validation guide only; implementation details belong in `tasks.md`. References: [contracts/](./contracts/), [data-model.md](./data-model.md), [research.md](./research.md), and `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` (slice order + quality gates).

## Prerequisites

- Node.js 22 LTS, npm.
- **Chrome Desktop 148+** for local-inference scenarios (Prompt API stable at 148 — research D8). Other browsers: template/cloud-only paths only.
- A Firebase project with: Firebase AI Logic enabled, App Check configured (**required** for AI Logic since 2026-11-02 — research D7: reCAPTCHA Enterprise for production, debug provider only for local dev), Firebase Authentication (parent sign-in), Firestore in native mode with security rules deployed.
- Chrome local-model requirements for Gate A: 16 GB RAM + ≥4 cores, **or** >4 GB VRAM; ≥22 GB free disk on the Chrome-profile volume. The known dev machine (8 GB RAM / 4 cores / 2 GB VRAM) supports **Gate B only**.

## Setup

```bash
npm install                 # pins next (App Router), firebase 13.3.0, idb 8 (see plan.md Technical Context)
cp .env.example .env.local  # Firebase client config (public app config) + project IDs
npm run dev                 # Next.js dev server
```

App Check debug token: set locally (e.g. `_self` + debug token in the Chrome App Check panel); **never commit** — `.gitignore` already blocks `*debug-token*`.

## Test commands (TDD — write tests first per constitution Principle VIII)

```bash
npm run test          # Vitest unit + component (domain, validators, aggregation, consent, UI)
npm run test:rules    # Firestore rules: unauth / cross-user / malformed / oversized / extra fields
npm run test:e2e      # Playwright: primary flow, offline/template, reload recovery, duplicate clicks
npm run build         # production build; must succeed with strict type-check
```

## Validation scenarios (run in order after each slice; map to slices 0–11)

1. **Hybrid feasibility (Slice 0)**: Start dev server in Chrome 148+; tap "Prepare local AI" after a user gesture; readiness state shows honestly (available/downloadable/downloading/unavailable — never a version string); one `PREFER_ON_DEVICE` request displays the actual `inferenceSource` chip; separate `ONLY_IN_CLOUD` smoke request succeeds online. Failure states visible, page never crashes. Record Gate A or B evidence (below).
2. **Foundation & security (Slice 1)**: Clean install from README on a fresh clone; missing env → clear startup error, not a blank screen; App Check debug token absent from repo history/build output (`git log -p | grep -i debug-token` = no hits); rules tests green.
3. **Deterministic core (Slices 2–4)**: Without any AI, complete configure → countdown → warning (threshold crossing triggers the save-point step immediately, countdown keeps running — clarified 2026-11-15) → save confirmation → alternative selection → explicit "We started this activity" → outcome in history with neutral labels. Cancel/abandon/extension paths record correct outcomes; reload mid-session resumes within 1 s with correct remaining time (SC-007); two tabs never duplicate an active session (EC-26).
4. **Hybrid coach (Slices 5–6)**: With cloud-fallback consent ON → `PREFER_ON_DEVICE` path, provenance chip matches response; consent OFF + local failure → template, `TEMPLATE` provenance, **zero** cloud requests (verify in network tab); pending generation shows "Use template instead" immediately and auto-templates after 10 s; a late valid result replaces the template only if session state unchanged; malformed/unsafe/allowlist-invalid responses → template (EC-13/14).
5. **Analytics & analyst (Slices 7–8)**: Seed ≥8 completions across ≥3 distinct local dates → 7-day window passes gate, aggregate payload contains counts only; seed below gate (7 completions or 1 date) → no model call, counts shown (EC-35); retry after timeout produces exactly one report (`requestId` reused); cloud failure → local descriptive summary + retry, clearly distinct from AI reports (EC-38).
6. **Persistence & privacy (Slice 9)**: Export downloads versioned JSON matching `data-model.md` §Export; local delete and cloud-report delete act on the correct store with confirmation; cross-user rules tests pass; sign-out isolates data.
7. **Quality pass (Slice 10)**: Keyboard-only completion of the core flow; statuses textual not colour-only; reduced-motion and text-scaling verified; no indefinite spinner anywhere.
8. **Submission readiness (Slice 11)**: Fresh clone → `npm install && npm run build` succeeds; hosted demo reachable; demo video ≤3 min with honest hardware wording if Gate B only.

## Hardware acceptance gates (manual — mocks never count; spec §Binding Platform & AI Contracts)

**Gate A (on qualifying hardware)**: record `availability()` with generation-matching options → `initializeDeviceModel()` after user gesture → real `PREFER_ON_DEVICE` request → captured `inferenceSource === "ON_DEVICE"` → log device RAM/CPU/GPU/VRAM, free disk, OS, Chrome version, SDK version, timestamp.

**Gate B (known dev machine)**: real `PREFER_ON_DEVICE` request → `inferenceSource === "IN_CLOUD"` → UI shows "IN CLOUD · Used cloud fallback" → disclosure recorded with this exact wording:

> "This development machine does not meet Chrome's published hardware requirements for local inference, so this run uses Firebase AI Logic's cloud fallback. The app reports the actual inference source; local execution is not claimed on this machine."

Gate B proves the fallback path only — never present it as local-inference proof.

## Edge-case traceability

Run the matrix in spec §Edge-Case Test Matrix (EC-01…EC-43) against the matching slice; every row needs a deterministic expected result and a test before slice acceptance (SC-009).

# Phase 0 Research: SwitchSteps MVP — Hybrid Transition Coach

**Date**: 2026-11-15 · All platform facts below were verified against live official documentation on 2026-11-15 (verification duty per spec §Binding Platform & AI Contracts item 8). Re-verify at build time and again before submission.

Format: **Decision** / **Rationale** / **Alternatives considered**.

---

## D1 — Firebase AI Logic JS SDK version

**Decision**: Pin `firebase` **13.3.0** (current stable, released 2026-11-11); `firebase/ai` entry point. Documented hybrid-Web minimum remains v12.5.0 (`inferenceSource` available since v12.5.0).
**Rationale**: v13.x is current stable; the legacy `firebase/vertexai` alias was fully removed in v12.0.0, so only `firebase/ai` is supported.
**Alternatives considered**: v12.x — rejected (stale default hybrid cloud model, missing current fixes).
**Sources**: https://firebase.google.com/docs/ai-logic/hybrid/web/get-started · https://firebase.google.com/support/release-notes/js

## D2 — Hybrid model instantiation & mode selection (verified API surface)

**Decision**: `const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() })`; per-instance config via `getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE, inCloudParams: {...}, onDeviceParams: {...} })`. Modes are exactly `InferenceMode.PREFER_ON_DEVICE | ONLY_ON_DEVICE | PREFER_IN_CLOUD | ONLY_IN_CLOUD` via the `mode` option. `PREFER_*` falls back to the other source; `ONLY_*` throws when the preferred source is unavailable (handle as failure → template). Instance config is fixed for its lifetime — create two distinct instances (hybrid coach, cloud-only analyst).
**Rationale**: Matches verified current docs; `createGenerativeModel` is not the documented pattern.
**Sources**: hybrid/web/get-started, hybrid/web/configuration-options (URLs in plan references).

## D3 — Provenance semantics (critical nuance)

**Decision**: `result.response.inferenceSource` is reported **only for `PREFER_*` modes**, with values exactly `ON_DEVICE` / `IN_CLOUD`. `ONLY_*` modes do not report it. Provenance labelling therefore distinguishes: hybrid response → read actual `inferenceSource`; strict mode → label from the known configured mode (e.g. `LOCAL-ONLY MODE`, `CLOUD REVIEW`); absent/unrecognised → "Source not confirmed"; template → `TEMPLATE`.
**Rationale**: Prevents the provenance bug of expecting `inferenceSource` on strict-only modes.
**Sources**: hybrid/web/get-started, configuration-options.

## D4 — Cloud model identifier

**Decision**: Config default `inCloudParams.model = "gemini-3.8-flash"` — verified stable (since 2026-09-02) and Spark-plan eligible. Never rely on the SDK default (v13.0.0 default is `gemini-3.5-flash-lite`); set the model explicitly for every cloud-capable instance. Avoid `-latest` aliases (can hot-swap) and retiring Gemini 2.5 IDs.
**Rationale**: Spec names it as the verified example; stable, no-cost-plan tier fits the hackathon.
**Alternatives considered**: `gemini-3.5-flash-lite` (SDK default) — acceptable fallback ID if re-verification at submission finds `gemini-3.8-flash` retired; the ID lives in one config module so swapping is one line + doc note.
**Sources**: https://firebase.google.com/docs/ai-logic/models

## D5 — Local model initialization & readiness

**Decision**: `initializeDeviceModel()` is a **method on the model instance** (`model.initializeDeviceModel(progressCallback)`), must run (1) after/on an end-user page interaction and (2) before any model query; supports a progress callback for download UI. `LanguageModel.availability()` (via the SDK's readiness path) reports `unavailable` / `downloadable` / `downloading` / `available`; handle any unrecognised state as "unknown readiness" (honest label), not as a version or as readiness.
**Rationale**: Verified naming/shape; the spec's four-state model matches official docs; only the `localizing` state could not be verified on official Chrome pages and is treated as unknown if ever observed.
**Sources**: hybrid/web/get-started · https://developer.chrome.com/docs/ai/prompt-api

## D6 — Structured output configuration (both sides, non-identical)

**Decision**: Cloud: `inCloudParams.generationConfig.responseMimeType = "application/json"` + `responseSchema` (schema-helper). On-device: `onDeviceParams.promptOptions.responseConstraint`. `onDeviceParams` also accepts `createOptions` (`expectedInputs`/`expectedOutputs`/`initialPrompts`) — unused in MVP. Runtime validation is mandatory regardless of schema success.
**Rationale**: Verified exact property names; the two sides intentionally differ.
**Sources**: hybrid/web/generate-structured-output.

## D7 — App Check is a hard requirement

**Decision**: App Check enforcement is **required** for Firebase AI Logic (required since 2026-11-02). Web attestation provider: **reCAPTCHA Enterprise**; debug provider is development-only and its tokens must never be committed or shipped. Initialize App Check before AI requests.
**Rationale**: Verified against the App Check page; supersedes any older "recommended" framing.
**Sources**: https://firebase.google.com/docs/ai-logic/app-check

## D8 — Chrome Prompt API platform facts

**Decision**: Prompt API is stable on the web in **Chrome 148** (desktop). Hardware: CPU route 16 GB RAM + ≥4 cores, or GPU route strictly >4 GB VRAM; ≥22 GB free space on the Chrome-profile volume; if free space drops below ~10 GB post-download, Chrome removes the model (re-downloads when eligible). Chrome for Android/iOS is not supported → mobile web is template/cloud-only. Known dev machine (8 GB RAM / 4 cores / 2 GB VRAM) qualifies only for Gate B (cloud fallback) evidence.
**Rationale**: Verified; matches spec Gate A/B definitions.
**Sources**: https://developer.chrome.com/docs/ai/prompt-api

## D9 — Firestore per-user ownership rules

**Decision**: Standard pattern — `rules_version = '2'`; `match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }` with a nested match for `users/{uid}/routineReports/{reportId}`; plus field/size validation in rules. Test unauthenticated, cross-user, malformed, oversized, and unexpected-field writes with `@firebase/rules-unit-testing`.
**Rationale**: Verified primitives on the official rules docs; nothing breaking in the current pattern.
**Sources**: https://firebase.google.com/docs/firestore/security/get-started

## D10 — Application stack

**Decision**: **Next.js (App Router) + TypeScript strict** — owner-directed on 2026-11-15, superseding the earlier Vite 7 + Preact 11 SPA decision. UI: React components in `src/ui/` rendered by thin App Router routes in `src/app/`; every interactive screen is a client component (all AI/storage capabilities are browser-side). Supporting deps unchanged: `idb` 8, `firebase` 13.3.0; tests: Vitest 3 + `@testing-library/react` + `fake-indexeddb`, `@firebase/rules-unit-testing`, Playwright. Pin the Next.js version installed by `create-next-app`; prefer static export (`output: 'export'`) for judge-accessible hosting if Slice 1 verification confirms compatibility.
**Rationale**: Explicit owner direction; consistent with constitution Principles VI–IX because `domain/`/`application/`/`adapters/` remain framework-agnostic modules — Next.js is a delivery shell, not a domain coupling; swappability is preserved (the UI layer can be replaced without touching domain logic).
**Alternatives considered**: Vite 7 + Preact 11 SPA (previous decision — rejected only because of explicit owner direction; still architecturally valid); other meta-frameworks (no advantage over the directed choice).

## D11 — Offline & failure behaviour (design synthesis)

**Decision**: One deterministic template set per (activity category × tone), locally bundled. Generation request lifecycle: pending → (10 s) auto-template (FR-025) → late valid result replaces only if session state unchanged (FR-028). Cloud review waits for connectivity with explicit retry; never fabricates content. All failures surface bounded states (loading/downloading/template/local/cloud/error/offline/retry).
**Rationale**: Directly implements FR-025/FR-028/FR-034 and the spec's clarified wait policy; no new decisions needed.
**Alternatives considered**: none required.

---

**NEEDS CLARIFICATION items resolved**: none — the spec entered planning with zero open markers; all research items above were documentation-verification tasks, and each is now resolved with a cited decision.

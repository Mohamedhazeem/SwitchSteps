# Implementation Plan: SwitchSteps MVP — Hybrid Transition Coach

**Branch**: `001-mvp-product-spec` | **Date**: 2026-11-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-mvp-product-spec/spec.md`

**Binding order**: Implementation slices follow `docs/plan/SPECIFY_IMPLEMENTATION_ORDER.md` (Slices 0–11), which is the authoritative build order and quality-gate definition.

## Summary

Build a responsive web MVP that guides a family from a screen activity to a parent-approved next activity: deterministic session workflow (countdown → warning → save point → alternatives → explicit completion), local-first data, and two hybrid AI jobs — a consent-gated local-first Transition Coach and a parent-triggered, aggregates-only Cloud Routine Analyst — on Chrome Desktop via Firebase AI Logic (`firebase/ai`) hybrid inference, with honest provenance labels driven by the actual response `inferenceSource` and deterministic templates as universal fallback.

Technical approach: strict-TypeScript single-page app in a clean-architecture layout (domain → application → adapters → UI); pure domain core (state machine, time, validation, aggregation) behind ports; Firebase AI Logic, Chrome Prompt API readiness, IndexedDB, and Firestore behind swappable adapters; TDD per the constitution with hardware acceptance kept separate from mocks.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode) on **Next.js (App Router)** — owner-directed stack (2026-11-15), superseding the earlier Vite+Preact SPA decision; pin the version installed by `create-next-app` and re-verify at build time. Node.js 22 LTS for tooling.

**Primary Dependencies**: Next.js App Router + React (runtime UI); `firebase` 13.3.0 (`firebase/ai` entry point — hybrid Web support minimum is v12.5.0; v13.3.0 is current stable as of 2026-11-15, verified); `idb` 8.x as a thin IndexedDB promise wrapper. App Check is **mandatory** for Firebase AI Logic (enforcement required since 2026-11-02, verified): reCAPTCHA Enterprise in production, debug provider only for local development. All AI/storage capabilities are browser-side (`"use client"` components); domain/application/adapters remain framework-agnostic modules.

**Storage**: Browser-local IndexedDB — raw sessions, transition events, configuration, local aggregates (source of truth). Firestore — parent profile/preferences/consent document and parent-approved routine reports only (`users/{uid}`, `users/{uid}/routineReports/{reportId}`); raw transition history is never uploaded.

**Testing**: Vitest 3.x (unit + component, `@testing-library/react`, `fake-indexeddb`); `@firebase/rules-unit-testing` (Firestore security rules); Playwright (end-to-end family workflows); documented manual procedures for Chrome model readiness and hardware Gate A/B (mocks never count as hardware proof).

**Target Platform**: Chrome Desktop 148+ (Prompt API stable at 148, verified) for local inference; other modern browsers get template/cloud-only behaviour honestly labelled. No Android/iOS claim.

**Project Type**: Next.js App Router application; no custom backend (Firebase BaaS + rules). Hosting is a static export (`output: 'export'`) if compatible at Slice 1 verification, otherwise standard Next.js hosting; either way judge-accessible.

**Performance Goals**: Session resume within 1 second of reload with correct remaining time (SC-007); 30-second seeded demo path (SC-001); template fallback offered immediately and auto-shown after 10 seconds of a pending generation (FR-025); no unbounded loading state on any path (SC-002).

**Constraints**: All defaults configurable (warning threshold 2 min, extensions 2 × ≤15 min, 1–8 alternatives, gate 8 completions/≥3 distinct dates, 7/14/30-day windows); no secrets or debug tokens committed; prompts/schemas versioned in source; cloud-capable model instances always set `inCloudParams.model` explicitly (config default `gemini-3.8-flash`, verified stable; re-verify at build and submission).

**Scale/Scope**: One household per parent account; local data volume per family is small (hundreds of events/year); 10 screens; 12 implementation slices.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design — see notes below.*

| Constitution principle | Gate | Status |
| --- | --- | --- |
| I. Product mission & boundary (Chrome Desktop Web, no enforcement, no clinical claims) | Spec and plan stay within MVP boundary; Android explicitly deferred | ✅ PASS |
| II. Hybrid AI split with honest provenance | Consent-gated `PREFER_ON_DEVICE`/`ONLY_ON_DEVICE` routing; `inferenceSource`-driven labels; template provenance metadata-only | ✅ PASS |
| III. Deterministic workflow control | App-owned FSM (`CONFIGURED`→…→`COMPLETED` + terminal states) with immutable terminals; model output validated, never state-changing | ✅ PASS |
| IV. Privacy by minimisation & informed consent | IndexedDB-local raw history; aggregates-only cloud payloads; two consents default-off; export/delete paths | ✅ PASS |
| V. Child-safe, honest, accessible interaction | Content validation + template fallbacks; keyboard/text-first accessibility FRs | ✅ PASS |
| VI. SOLID | Ports for every external dependency; small single-purpose modules | ✅ PASS |
| VII. Clean Architecture | domain → application → adapters → ui layering; domain imports no browser/Firebase types | ✅ PASS |
| VIII. Test-First (NON-NEGOTIABLE) | TDD mandated per slice; rules tests; manual hardware gates separate from mocks | ✅ PASS |
| IX. Scalability & swappability | Swappable AI/storage/auth adapters; pinned deps; versioned additive schemas | ✅ PASS |

**Post-design re-check (Phase 1)**: No violations introduced. Design additions keep all gates: the `TransitionPlanner`/`RoutineAnalyst` ports have deterministic test adapters; `inferenceSource` is read only for `PREFER_*` modes per verified SDK semantics; App Check enforcement is now a verified hard requirement (research.md D7). Complexity Tracking table remains empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-mvp-product-spec/
├── plan.md              # This file ($speckit-plan command output)
├── research.md          # Phase 0 output — verified Firebase/Chrome facts + stack decisions
├── data-model.md        # Phase 1 output — entities, stores, schemas, state machine
├── quickstart.md        # Phase 1 output — setup + validation scenarios + hardware gates
├── contracts/           # Phase 1 output — AI schemas and domain port interfaces
│   ├── ai-contracts.md
│   └── ports.md
└── tasks.md             # Phase 2 output ($speckit-tasks command - NOT created by $speckit-plan)
```

### Source Code (repository root)

```text
src/
├── app/                 # Next.js App Router routes (thin pages; client screens render via src/ui)
│   ├── layout.tsx       # App shell, providers, global styles, a11y baseline
│   ├── page.tsx         # Screen 1–3: welcome/privacy + home/session setup
│   ├── setup/page.tsx   # Screen 2: parent setup
│   ├── session/page.tsx # Screens 4–7: active session (countdown, transition card, save, selection)
│   ├── history/page.tsx # Screen 8: transition history
│   ├── review/page.tsx  # Screen 9: weekly routine review
│   └── settings/page.tsx# Screen 10: settings/privacy/data management
├── domain/              # Pure logic: no React, browser, Firebase, or DOM imports
│   ├── session/         # State machine, transitions, extension rules
│   ├── time/            # Countdown/target-timestamp math, DST/timezone handling
│   ├── validation/      # TransitionPlan & RoutineReport validators, content safety
│   ├── aggregation/     # Eligibility, minimum-data gate, grouped counts
│   └── consent/         # Routing decision from consent flags
├── application/         # Use cases: orchestrate domain + ports
│   ├── startSession.ts
│   ├── generateTransitionPlan.ts
│   ├── completeTransition.ts
│   ├── requestRoutineReview.ts
│   └── dataManagement.ts   # export / delete flows
├── adapters/
│   ├── ai/              # firebase/ai hybrid planner, cloud analyst, test doubles
│   ├── storage/         # IndexedDB adapter, schema migrations, export serializer
│   ├── cloud/           # Firebase init, App Check, Auth, Firestore profile/report adapter
│   └── platform/        # Clock, visibility/focus events, availability probe
├── config/              # Pinned model IDs, thresholds, consent copy, schema versions
├── prompts/             # Versioned prompt builders + JSON schemas (data files)
└── ui/                  # "use client" React components for screens 1–10
    └── screens/

tests/
├── unit/                # Domain first (TDD): FSM, time, validators, aggregation, consent
├── integration/         # Firebase AI config, Firestore rules, storage migrations
└── e2e/                 # Playwright: primary flow, offline/template, recovery

manual/                  # Gate A/B hardware procedures, a11y checklists, demo script
```

**Structure Decision**: Next.js App Router single app (no backend/ directory; Firebase is the backend). Routes in `src/app/` are thin; all interactive screens are `"use client"` components in `src/ui/` because every AI/storage capability is browser-side. The `domain/` layer is framework-free so it is unit-testable without React or a browser, satisfying Principles VII and VIII; `adapters/` isolates every swappable external dependency per Principles VI and IX; `prompts/` and `config/` are data, versioned in source per the constitution.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations — table intentionally empty.

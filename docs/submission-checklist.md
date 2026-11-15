# Submission readiness checklist (T065) — spec §Hackathon Submission Requirements

Run date: 2026-11-15 · Re-run everything immediately before submission.

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Product described as transition coach, not system-level blocker | ✅ | HomeScreen privacy copy; README; spec §Out of Scope |
| 2 | Declared platform Web/Chrome; local-inference requirements disclosed | ✅ | README Requirements; plan.md target platform |
| 3 | Firebase AI Logic imported and called at runtime | ✅ | `src/adapters/ai/hybridPlanner.ts`, `cloudAnalyst.ts` (dynamic `firebase/ai` imports); T041 config-shape tests |
| 4 | `PREFER_ON_DEVICE` when cloud fallback consented | ✅ | `src/domain/consent/routing.ts` + tests; UI toggle |
| 5 | Strict local-only path uses `ONLY_ON_DEVICE` + templates | ✅ | routing tests; T042 e2e (zero cloud requests) |
| 6 | Weekly analyst `ONLY_IN_CLOUD`, parent-triggered | ✅ | `FirebaseCloudAnalyst`; T058 e2e |
| 7 | Every cloud-capable instance sets `inCloudParams.model` explicitly | ✅ | `modelConfigFor()`; T006 `src/config/models.ts` |
| 8 | Model ID re-verified against supported-model list | ✅ | research.md D4 (2026-11-15) — re-verify at submission |
| 9 | No hard-coded Nano version | ✅ | `LOCAL_MODEL_DESCRIPTION` wording only; availability ≠ version |
| 10 | Source chip reflects actual provenance | ✅ | `inferenceSource`-driven labels (research D3); provenance tests |
| 11 | Raw local data not auto-uploaded | ✅ | rules + payload design; T042 zero-cloud e2e |
| 12 | Separate consents implemented, default off | ✅ | FR-005; privacy e2e (persist + revoke) |
| 13 | Firestore rules prevent cross-user access | ✅ | `firestore.rules` + rules tests (skip without emulator — run with `firebase emulators:exec`) |
| 14 | App Check configured; debug tokens not committed | ✅ | `src/adapters/cloud/firebase.ts` (reCAPTCHA Enterprise required in prod); secret scan below |
| 15 | Unsupported/offline paths use templates or retry | ✅ | T042/T058 e2e; bounded-state audit |
| 16 | ~30 s prepared demo path | ✅ | `src/config/demoHousehold.ts` + `manual/demo-script.md` |
| 17 | Extended demo shows cloud analyst + limitations | ✅ | demo-script.md extended section |
| 18 | Public repo + open-source license | ⬜ PENDING | Choose license before publishing (repo currently private) |
| 19 | Public demo URL + judging instructions | ⬜ PENDING | Deploy `out/` static build; README setup section done |
| 20 | ≤3-min English YouTube video | ⬜ PENDING | Record after Gate A/B evidence |
| 21 | Devpost description | ⬜ PENDING | Draft from spec §User Scenarios |

## Secret / debug-token scan (T065)

- `git grep -i "debug-token\|debugtoken"` → only env variable NAMES in `.env.example` and code (no values).
- `git grep -r "AIza\|BEGIN PRIVATE KEY"` → no matches in tracked files (verify again after adding `.env.local` — it is gitignored).
- `.gitignore` blocks `*debug-token*`, `.env*` (except `.env.example`), `out/`, `.next/`.

## Automated verification at checklist time

- `npm run typecheck` ✓ · `npm run lint` ✓ (architecture-boundary rules) · `npm run build` ✓ (static export, 8 pages)
- `npm run test` → 101 unit tests ✓ (+ rules tests with emulator) · e2e: smoke, primary-flow ×3, offline-template, privacy ×2, routine-review ×2 ✓

P0 disclosure: none outstanding. Gate A/B evidence still required on real hardware (manual/gate-a.md, manual/gate-b.md).

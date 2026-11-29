# Submission readiness checklist — spec §Hackathon Submission Requirements

Run date: **2026-11-16** (Slice 11). Re-run everything immediately before submitting.

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Product described as a transition coach, not a system-level blocker | ✅ | HomeScreen privacy copy; README "What it is / is not"; spec §Out of Scope |
| 2 | Declared platform Web/Chrome; local-inference requirements disclosed | ✅ | README Requirements; `plan.md` target platform |
| 3 | Firebase AI Logic imported and called at runtime | ✅ | `src/adapters/ai/hybridPlanner.ts` + `cloudAnalyst.ts` dynamic `import("firebase/ai")`, `getAI`/`getGenerativeModel`/`initializeDeviceModel`; verified by grep 2026-11-16 |
| 4 | `PREFER_ON_DEVICE` when cloud fallback consented | ✅ | `src/domain/consent/routing.ts` + tests; Settings toggle |
| 5 | Strict local-only path uses `ONLY_ON_DEVICE` + templates | ✅ | routing tests; offline-template e2e (zero cloud requests) |
| 6 | Weekly analyst `ONLY_IN_CLOUD`, parent-triggered | ✅ | `FirebaseCloudAnalyst`; routine-review e2e |
| 7 | Every cloud-capable instance sets `inCloudParams.model` explicitly | ✅ | `modelConfigFor()`; `src/config/models.ts` |
| 8 | Cloud model id re-verified against the supported-model list | ⚠ RE-VERIFY | `research.md` D4 (2026-11-15); re-check `CLOUD_MODEL_ID` before submission |
| 9 | No hard-coded Nano version | ✅ | Only "Chrome built-in model (Gemini Nano, version determined by Chrome/AICore)" wording; availability ≠ version |
| 10 | Source chip reflects the actual provenance | ✅ | `inferenceSource`-driven labels (`src/ui/provenance.ts`); provenance tests |
| 11 | Raw local data not auto-uploaded | ✅ | rules + aggregate-only payload; offline-template e2e |
| 12 | Separate consents, default off | ✅ | FR-005; privacy e2e (persist + revoke) |
| 13 | Firestore rules prevent cross-user access | ✅ | `firestore.rules` + `npm run test:rules` (needs the Firestore emulator) |
| 14 | App Check configured; debug tokens not committed | ✅ | `src/adapters/cloud/firebase.ts` (reCAPTCHA Enterprise in prod); secret scan below |
| 15 | Unsupported/offline paths use templates or retry | ✅ | offline-template + routine-review e2e; Slice 10 bounded-state audit |
| 16 | ~30 s prepared demo path | ✅ | `/demo` seed + `src/config/demoHousehold.ts` + `manual/demo-script.md`; `tests/e2e/demo-seed.spec.ts` |
| 17 | Extended demo shows the cloud analyst + limitations | ✅ | `manual/demo-script.md` extended section; `docs/devpost.md` |
| 18 | Public repo + open-source license | ✅ | Flipped to PUBLIC on 2026-11-29 with `gh repo edit ... --visibility public`; verified `gh repo view --json visibility` → `PUBLIC` and unauthenticated API → HTTP 200. MIT `LICENSE` present. |
| 19 | Hosted demo URL + judging instructions | ⬜ OWNER | Static export builds to `out/`; deploy to any static host and add the URL to README + Devpost |
| 20 | ≤3-min English YouTube video | ⬜ OWNER | Record after Gate A/B evidence; add URL to README + Devpost |
| 21 | Devpost description | ✅ DRAFT / ⬜ PUBLISH | `docs/devpost.md` (draft) — publish on Devpost |

## Slice 11 edge tests (required by the slice)

| Edge test | How it is covered | Status |
| --- | --- | --- |
| Clean install | `npm install` from `package-lock.json`; README quick start; fresh-clone build verified | ✅ (`npm run build`) |
| Missing env | `src/config/env.ts` throws a clear `ConfigError`; app degrades to templates (EC-11); `initFirebaseSafe()` returns null | ✅ unit (`tests/unit/config/env.test.ts`) |
| Expired auth | Auth `onChange` → signed-out; cloud persistence skipped (`reviewCloudPersistence` tests) | ✅ unit |
| Judge device without Prompt API | Readiness → template; `platformNotice` discloses; `offline-template` e2e | ✅ |
| Judge device without local model | Readiness `unavailable`/`unknown` → deterministic template (FR-025) | ✅ |
| Demo network outage | Offline → template fallback with TEMPLATE provenance, local summary kept, retry offered | ✅ e2e |
| Model not pre-downloaded | Readiness `downloadable` → "Prepare local AI" with progress; session never blocks on download (Slice 6) | ✅ |
| Fallback consent off | Routing → `ONLY_ON_DEVICE`; no cloud request; zero-cloud e2e | ✅ |
| Test-account data reset | Settings: export / delete local / delete cloud reports / delete account (double-confirmed); `/demo` resets local demo data | ✅ e2e + unit |
| Public repository secret scan | `npm run audit:secrets` clean; `.env*`, `*debug-token*`, `out/`, `.next/` gitignored | ✅ |

## Secret / debug-token scan (re-run 2026-11-16)

- `npm run audit:secrets` → **secret audit clean** (no API keys, private keys, or debug-token values).
- Tracked sensitive files: only `.env.example` (empty placeholders).
- `.gitignore` blocks `.env*` (except `.env.example`), `*debug-token*`, `out/`, `.next/`, `*.tsbuildinfo`.
- `out/` and `.next/` are not tracked.

## Automated verification (2026-11-16)

- `npm run typecheck` ✓
- `npm run lint` ✓ (architecture-boundary rules)
- `npm run build` ✓ (static export; routes: `/`, `/setup`, `/session`, `/history`, `/review`, `/settings`, `/spike`, `/demo`)
- `npm test` → **213 passed | 11 skipped** (30 files)
- `npx playwright test` → **18 passed** (smoke, primary-flow ×3, offline-template, privacy ×3, routine-review ×2, spike, a11y-slice10 ×3, demo-seed)
- Rules tests: `npm run test:rules` (requires the Firestore emulator)

## Outstanding before submission (owner actions)

**Deadline: Nov 30, 2026, 2:00 PM PT** (contest closes; commits after that are not evaluated).
Rules re-checked 2026-11-29 from https://firebasehybridaihackathon.devpost.com/rules.

- Repository is now **PUBLIC** (fixed 2026-11-29; verified via `gh` and unauthenticated API 200). MIT license visible.
- **P0 BLOCKER — judge-accessible demo URL** (currently a placeholder in `docs/devpost.md`).
- **P0 BLOCKER — ≤3-minute English YouTube demo video** (currently a placeholder in `docs/devpost.md`).
- P0/P1: none from the code side.
-`gh repo edit Mohamedhazeem/SwitchSteps --visibility public` is the one-command fix for the visibility blocker (owner action).
- Deploy `out/` to a judge-accessible static URL; add it to README + Devpost.
- Record the ≤3-minute English YouTube demo; add the URL.
- Re-verify `CLOUD_MODEL_ID` against the live supported-model list.
- Gate A/B hardware evidence on real hardware (see `manual/gate-a.md`, `manual/gate-b.md`); the
  demo video must disclose the hardware limitation with the verbatim Gate B wording if only Gate B
  evidence exists.
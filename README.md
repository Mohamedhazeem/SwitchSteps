# SwitchSteps

A calm, family-friendly **transition coach**: SwitchSteps helps a parent and child move from a
screen-based activity to an agreed next activity with less friction — advance warnings, save-point
reminders, parent-approved next activities, and honest AI provenance.

Built for **Chrome Desktop** hybrid inference (Firebase AI Logic JS SDK + Chrome's built-in model).
The entire core workflow works **without any AI** using deterministic templates.

> This project is an in-progress hackathon MVP. See `specs/001-mvp-product-spec/spec.md` for the
> binding product specification and `.specify/memory/constitution.md` for the project contract.

## Requirements

- Node.js 22 LTS
- **Chrome Desktop 148+** for local on-device inference (see
  [Chrome Prompt API requirements](https://developer.chrome.com/docs/ai/prompt-api)):
  16 GB RAM + 4 cores **or** >4 GB VRAM, ≥22 GB free disk on the Chrome-profile volume.
  Other browsers get the deterministic template experience (cloud-only where consented).
- A Firebase project with **AI Logic**, **App Check (mandatory)**, **Authentication**, and **Firestore**.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your Firebase web app config (public values, not secrets)
npm run dev                  # Next.js dev server → http://localhost:3000
```

Firebase console checklist: enable AI Logic, register the app for App Check
(reCAPTCHA Enterprise for production; debug provider only for local development — see
[research.md D7](specs/001-mvp-product-spec/research.md)), enable Email/Password auth,
deploy `firestore.rules`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev / static-export build (`out/`) / serve |
| `npm run typecheck` / `lint` | Strict TypeScript / ESLint (architecture-boundary rules enforced) |
| `npm run test` | Vitest unit + component tests (domain-first, TDD) |
| `npm run test:rules` | Firestore Security Rules tests (needs the Firestore emulator) |
| `npm run test:e2e` | Playwright end-to-end family workflows |
| `npm run audit:secrets` | Scan tracked files for committed API keys / debug tokens (run before every push) |

## Architecture

Clean architecture with inward-only dependencies (see
[plan.md](specs/001-mvp-product-spec/plan.md)): `src/domain` (pure state machine, time,
validation, aggregation) → `src/application` (use cases) → `src/adapters` (Firebase AI Logic,
IndexedDB, Firestore, platform) → `src/ui` (`"use client"` screens). The model never changes
workflow state; ordinary application code owns timers, consent, validation, and outcomes.

## Known limitations (MVP)

- No Android/iOS support for local inference; mobile browsers are template/cloud-only.
- Raw transition history lives only in browser-local IndexedDB; clearing site data deletes it
  (export is provided).
- AI generation is single-turn with bounded output; multi-turn chat is out of scope.
- Hardware acceptance follows Gate A (proven on-device) or Gate B (cloud fallback with honest
  disclosure) — see `manual/gate-a.md` / `manual/gate-b.md` when implemented.

## License

TBD before public submission (hackathon rules require an open-source license).

## Judging & demo

- **Demo scripts:** `manual/demo-script.md` (30-second primary flow + extended cloud-review demo).
- **Hardware acceptance:** `manual/gate-a.md` / `manual/gate-b.md` — local inference is claimed only
  with actual `ON_DEVICE` evidence on qualifying hardware; otherwise the cloud-fallback path is shown
  with the required disclosure.
- **Submission status:** see `docs/submission-checklist.md` (license, hosting, and video are pending).
- **Validation:** `npm run typecheck && npm run lint && npm run build && npm run test && npm run test:e2e`.

## License

To be chosen before the repository goes public (hackathon rules require an open-source license).

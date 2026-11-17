# SwitchSteps

A calm, family-friendly **transition coach**. SwitchSteps helps a parent and child move from a
screen-based activity to an agreed next activity with less friction — advance warnings, an in-app
countdown, save-point reminders, parent-approved next activities, and honest AI provenance.

Built for **Chrome Desktop** hybrid inference (Firebase AI Logic JS SDK + Chrome's built-in model).
The entire core workflow also works **without any AI** using deterministic templates.

> **Status:** hackathon MVP. The binding product specification is
> [`specs/001-mvp-product-spec/spec.md`](specs/001-mvp-product-spec/spec.md); the project contract
> is [`.specify/memory/constitution.md`](.specify/memory/constitution.md).

---

## What it is — and what it is not

SwitchSteps **is** a parent-guided routine-support tool: it runs a deterministic transition
workflow (countdown → warning → save point → parent-approved choice → explicit completion) and can
optionally suggest wording on-device or, with separate consent, via the cloud.

SwitchSteps **is not** a parental-control or screen-time blocker. It cannot block or monitor other
apps, verify that another app saved progress, enforce device limits, or guarantee a child's
compliance. It makes no clinical or diagnostic claims.

## Requirements

- **Node.js 22 LTS** and npm.
- **Chrome Desktop 148+** for local on-device inference. Chrome's published hardware requirements
  (checked at test time) are currently: **16 GB RAM + 4 CPU cores, or >4 GB VRAM**, and **≥22 GB
  free disk** on the Chrome-profile volume. Other/non-qualifying browsers get the deterministic
  template experience (and cloud fallback only where the parent has consented).
- A **Firebase project** with **AI Logic**, **App Check** (mandatory for AI Logic), **Authentication**
  (Email/Password), and **Firestore**.

## Quick start (fresh clone)

```bash
git clone https://github.com/Mohamedhazeem/SwitchSteps.git
cd SwitchSteps
npm install
cp .env.example .env.local   # fill in your Firebase web app config (public values, not secrets)
npm run dev                  # http://localhost:3000
```

The app runs with **templates only** even if Firebase is not configured: AI features degrade
honestly (no fabricated results), and the full transition workflow still works offline.

### Firebase console setup

1. Create a project and register a **Web app**; copy the config values into `.env.local`
   (`NEXT_PUBLIC_FIREBASE_*`). These are public app configuration, **not secrets**.
2. **AI Logic** → enable the API and choose the cloud model. The cloud model id is centralized in
   [`src/config/models.ts`](src/config/models.ts) (`CLOUD_MODEL_ID`) and can be overridden with
   `NEXT_PUBLIC_CLOUD_MODEL_ID`; re-verify it against the
   [supported-model list](https://firebase.google.com/docs/ai-logic/models) at build time.
3. **App Check** → register the app. Use **reCAPTCHA Enterprise** in production
   (`NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY`). For local development only, an App Check **debug
   token** may be used via `NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN` — **never commit it**.
4. **Authentication** → enable **Email/Password** (parent accounts only; children never need one).
5. **Firestore** → create the database and deploy the rules in [`firestore.rules`](firestore.rules)
   (owner-only access). Rules tests: `npm run test:rules` (needs the Firestore emulator).

## Build & host (judge-accessible)

```bash
npm run build     # static export → out/
```

`next.config.ts` uses `output: "export"`, so the app is a fully static site (no server component,
no custom backend — Firebase is the backend). Deploy the generated `out/` directory to any static
host. This project is **not** deployed to Firebase Hosting; use Vercel, Render, Netlify, etc.

Platform config files are included: [`vercel.json`](vercel.json) (Vercel) and
[`render.yaml`](render.yaml) (Render Blueprint).

### Deploy on Vercel (recommended for Next.js)

1. Import the Git repo.
2. Framework preset **Next.js**; Build command `npm run build`; Output directory `out`
   (Vercel auto-detects the static export).
3. Add the `NEXT_PUBLIC_*` variables below under **Settings → Environment Variables**. They are
   inlined at **build time**, so they must be set for the production build (not just locally).
4. Deploy.

### Deploy on Render (static site)

1. New → **Static Site**, connect the repo.
2. Build command `npm run build`; Publish directory `out`.
3. Add the `NEXT_PUBLIC_*` variables below in the site's **Environment** settings.
4. Deploy.

### Required environment variables (public app config, not secrets)

Set these in the host's build environment (copy the values from your local `.env.local`):

| Variable | Example / notes |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase web app key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `switchsteps-app.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `switchsteps-app` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase web app id |
| `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` | reCAPTCHA Enterprise site key (App Check) |
| `NEXT_PUBLIC_CLOUD_MODEL_ID` | optional; defaults to `gemini-3.8-flash` |

> `npm run start` is the standard Next.js server and is **not** used for the static export; the
> host serves `out/` for you.

## Chrome / model readiness (local inference)

- Local inference uses **Chrome's built-in model (Gemini Nano, version determined by Chrome/AICore)**.
  The app never hard-codes or claims a specific Nano version.
- Call **Prepare local AI** in the session flow (a user gesture) to download/initialize the model;
  progress is shown and abandoning the download never affects the session.
- `LanguageModel.availability()` returns states (available / downloadable / downloading /
  unavailable) — **not** a model-version string. If the model is unavailable, or the browser lacks
  the Prompt API, the app uses the deterministic template and labels it honestly.
- Provenance is always taken from the **actual response** `inferenceSource`
  (`ON DEVICE · Generated on this device` / `IN CLOUD · Used cloud fallback`), never inferred from
  browser capability. Template fallback is labelled `TEMPLATE · Deterministic fallback`; an
  unrecognised source shows `Source not confirmed`.

## Demo

A preconfigured demo household makes the 30-second demo reproducible without live typing.

1. Open **`/demo`** → **Replace local data with demo household** (dev tool; replaces only this
   browser's local data, never cloud data).
2. Follow [`manual/demo-script.md`](manual/demo-script.md): the 30-second primary flow and the
   extended cloud routine-review demo.

The demo household seeds one active session (~2 minutes left) and ten completed transitions across
five days, so the routine-review minimum-data gate passes deterministically.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` | Static-export production build (`out/`) |
| `npm run typecheck` | Strict TypeScript (`tsc --noEmit`) |
| `npm run lint` | ESLint (architecture-boundary rules) |
| `npm run test` | Vitest unit + component tests (domain-first, TDD) |
| `npm run test:rules` | Firestore Security Rules tests (needs the Firestore emulator) |
| `npm run test:e2e` | Playwright end-to-end family workflows |
| `npm run audit:secrets` | Scan tracked files for committed API keys / debug tokens |

## Architecture

Clean architecture with inward-only dependencies (see
[`plan.md`](specs/001-mvp-product-spec/plan.md)): `src/domain` (pure state machine, time,
validation, aggregation) → `src/application` (use cases) → `src/adapters` (Firebase AI Logic,
IndexedDB, Firestore, platform) → `src/ui` (`"use client"` screens). The model never changes
workflow state; ordinary application code owns timers, consent, validation, and outcomes.

## Privacy & data

- Raw transition history stays in **browser-local IndexedDB**; you can export (versioned JSON) or
  delete it. Clearing site data deletes it.
- **Firestore** holds only the parent profile/preferences/consent and parent-approved reports —
  never raw transition history.
- Two **separate** cloud consents, both **off by default**: cloud fallback for suggestions, and
  cloud routine analysis. The cloud analyst receives **aggregates only** (counts, never raw events).
- No child names, birth dates, voice, face, location, or free-form notes are collected.

## Known limitations (MVP)

- No Android/iOS local inference; mobile browsers are template/cloud-only and are explicitly
  labelled as a cloud-only fallback layout.
- In-app timers are reminders, not device enforcement; they may not fire while the browser is closed.
- AI generation is single-turn with bounded, validated output; multi-turn chat is out of scope.
- Local inference is claimed only with actual `ON_DEVICE` evidence on qualifying hardware (Gate A).
  Otherwise the cloud-fallback path is shown with the required disclosure (Gate B) — see
  [`manual/gate-a.md`](manual/gate-a.md) / [`manual/gate-b.md`](manual/gate-b.md).

## Troubleshooting

- **"missing required configuration"** — copy `.env.example` to `.env.local` and fill in the
  `NEXT_PUBLIC_FIREBASE_*` values from the Firebase console.
- **App Check / AI request fails** — in production set `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY`
  (reCAPTCHA Enterprise). For local dev, an App Check debug token may be used but must never be
  committed.
- **"Local AI is unavailable"** — the device/browser does not meet Chrome's Prompt API
  requirements; the app uses templates. See `manual/gate-a.md`.
- **Cloud review unavailable** — offline, unconfigured, or consent is off. The local descriptive
  summary stays visible and nothing is fabricated; retry from the review screen.
- **Reset demo data** — open `/demo` and reload the demo household (replaces local data only).

## License

Released under the **MIT License** — see [`LICENSE`](LICENSE).

## Submission & judging

- **Submission checklist:** [`docs/submission-checklist.md`](docs/submission-checklist.md).
- **Devpost description:** [`docs/devpost.md`](docs/devpost.md).
- **Demo scripts:** [`manual/demo-script.md`](manual/demo-script.md).
- **Hardware acceptance:** [`manual/gate-a.md`](manual/gate-a.md) / [`manual/gate-b.md`](manual/gate-b.md).
- **Accessibility:** [`manual/a11y-checklist.md`](manual/a11y-checklist.md).
- **Validation:** `npm run typecheck && npm run lint && npm run build && npm run test && npm run test:e2e`.
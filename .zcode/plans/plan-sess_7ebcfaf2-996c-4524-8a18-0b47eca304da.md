# SwitchSteps UI modernization — mobile-first Tailwind, warm family theme, dark mode, skeletons, stability

## Context

Owner request: modern, quality, **mobile + desktop multi-screen** UI, animated, family-centric theme, Tailwind; add **skeleton loaders** for loading/buffering and improve **UI/UX + stability**. Current UI: 10 screens + 3 components styled by hand-written `globals.css`; no Tailwind. **213 unit + 18 Playwright e2e tests must keep passing** — they are entirely role/label/text-based; verified that no e2e/unit test asserts on the loading placeholders ("Loading…", "Starting up…") that skeletons will replace.

**Owner-approved design:** warm & friendly family theme (cream background, teal-green primary, coral/amber accents) + automatic dark mode via `prefers-color-scheme`.

**Stack:** Tailwind CSS v4 (`@tailwindcss/postcss`), CSS-variable tokens via `@theme inline`, **pure CSS animations** (no framer-motion — safer for Playwright visibility timing, covered by the reduced-motion kill switch), and a small hand-rolled primitive set (no heavy UI lib — keeps a11y/test control).

## New files

- `postcss.config.mjs` — `@tailwindcss/postcss`.
- `src/ui/lib/cn.ts` — class-join helper.
- `src/ui/components/ui/`:
  - `Button.tsx` — `primary|secondary|danger`, min-h 2.75rem, focus ring, press animation, loading-spinner slot.
  - `Card.tsx` — rounded-2xl surface, soft shadow, dark-mode aware.
  - `Chip.tsx` — pill + `source` variant honoring `data-tone` (device/cloud/template/unknown) with glyph + verbatim label.
  - `Banner.tsx` — warning/alert banners.
  - `Skeleton.tsx` — shimmer placeholder (`aria-hidden`, parent keeps `aria-busy`); variants: text, card, stat, list-row.
  - `AppNav.tsx` — single nav DOM that reflows: sticky top bar on ≥768px, **bottom tab bar on mobile** (CSS-only reflow of the same links — no duplicated link text, which would break Playwright strict mode).
  - `PageHeader.tsx` — h1 + subtitle with entrance animation.

## Modified files

- `package.json` — add pinned `tailwindcss` + `@tailwindcss/postcss`.
- `src/app/layout.tsx` — Nunito via `next/font` (fallback: rounded system stack if fetch fails), viewport meta, keep `lang`, skip-link, `#main-content`.
- `src/app/globals.css` — rewritten as Tailwind v4 entry: `@import "tailwindcss"`, theme tokens, custom `narrow` breakpoint at **700px** (kept in sync with `PlatformNotice.tsx:11-16` matchMedia), dark palette, keyframes (`fade-in-up`, `shimmer`, `pulse-soft`, `pop`), preserved global a11y rules (skip-link, focus-visible, reduced-motion kill switch, high-contrast bumps, `text-size-adjust`).
- All 10 screens + 3 components: replace global classes/inline styles with Tailwind + primitives.

## Mobile-first multi-screen support

- Base styles target mobile (390px, matching the e2e narrow test); `sm/md/lg` progressively enhance: two-column session layout with focal countdown on desktop, stacked cards on mobile.
- Full-height flexible layout (`min-h-dvh`), safe-area padding (`env(safe-area-inset-*)`), 44px+ touch targets, thumb-reachable primary actions at the bottom of mobile screens.
- Mobile bottom nav via the single `AppNav` DOM reflowed by CSS.

## Skeletons (loading/buffering)

- `AppProviders.tsx` start-up: keep `h1 "SwitchSteps"` + "Starting up…" `role="status"` text, add skeleton card/list under it.
- `HistoryScreen.tsx` + `RoutineReviewScreen.tsx`: replace plain "Loading…" text with skeleton rows (keep `aria-busy`, `role="status"` text made visually-hidden or retained per screen as verified safe).
- `ActiveSessionScreen.tsx`: while `generating`/`preparing`, show a skeleton suggestion card (fixed min-height — no layout shift when the result arrives). Button labels stay verbatim ("Generating…", "Preparing… N%").

## Stability improvements

- React **error boundary** client component wrapping screen content in `AppProviders` — a render crash shows a recovery screen (reload/retry) instead of a blank page; the existing "Storage problem" init-error state and its unit test are preserved.
- Layout stability: reserved min-heights for dynamic regions (suggestion, report, history), no CLS from animations (transform/opacity only).
- Keep `role="timer"` mm:ss + `aria-live="off"`, all roles/ARIA/DOM order/keyboard tab order (a11y-slice10 dialog flow), model text as plain text only.

## Verification

1. `npm run typecheck`, `npm run lint`, `npm test` (213 pass / 11 skip), `npm run build` (static export).
2. `npx playwright test` — all 18 e2e pass, including the 390px narrow-viewport a11y flow and keyboard dialog flow.
3. Browser automation visual pass: dev server at mobile 390px + desktop, light + dark, skeletons exercised via throttled loading states.
4. Report per AGENTS.md §11 completion protocol. Out of scope: logic/copy/state-machine changes; owner items (hosting, video, repo public) unchanged.
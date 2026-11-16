# Accessibility checklist (T059) — FR-048/050, EC-43

Manual verification procedure for each release slice. Automated coverage: Vitest UI tests use
semantic roles/labels; e2e navigates by accessible name.

## Keyboard-only operation (FR-048)

- [ ] Complete the entire flow (home → session → warning → save point → selection → completion) using only Tab/Shift+Tab/Enter/Space.
- [ ] Visible focus outline on every interactive element (`.focus-visible` ring in `globals.css`).
- [ ] Skip link appears on first Tab ("Skip to main content").
- [ ] Dialog-style confirmations (save-not-possible, completion) are reachable and escapable via Back buttons.

## Screen-reader semantics (FR-049)

- [ ] Countdown region has `role="timer"`; warning banner `role="status"`; errors `role="alert"`.
- [ ] Every state change announces text — never colour alone (warning banner has "⚠ WARNING PERIOD" text; provenance chips carry full wording).
- [ ] Provenance labels read fully: "ON DEVICE · Generated on this device", "IN CLOUD · Used cloud fallback", "TEMPLATE · Deterministic fallback", "Source not confirmed".

## Reduced motion & scaling (FR-050)

- [ ] `prefers-reduced-motion: reduce` disables animations/transitions (global CSS rule present).
- [ ] 200% text scaling keeps the core flow usable (system font stack, no fixed heights on text).
- [ ] Colour contrast: `--fg` on `--surface` ≥ 4.5:1; status chips readable without colour.

## Focus management

- [ ] Confirmations are inline regions (no portal dialogs in MVP) — focus stays on the control; verify focus ring follows.
- [ ] After each state advance, the next actionable control is keyboard-reachable within one or two Tabs.

## Results

Record the run (date, Chrome version, result) here before slice acceptance:

| Date | Chrome | Result | Notes |
| --- | --- | --- | --- |
| 2026-11-15 | 159 (Playwright Chromium) | Automated roles/labels verified via e2e | Manual pass pending on real hardware |

---

## Slice 10 verification (2026-11-16)

Automated (unit) coverage added this slice:

- `tests/unit/ui/provenance.test.ts` — tone + glyph + verbatim label; unknown never mislabeled.
- `tests/unit/ui/platformNotice.test.ts` — narrow layout always discloses cloud-only fallback and never claims local execution.
- `tests/unit/ui/useDialogFocus.test.tsx` — dialog focus moves in on open and returns to the trigger on close.
- `tests/unit/ui/transitionSuggestion.test.tsx` — model output is plain text, never a button/heading/command.

Automated (e2e) coverage added this slice (`tests/e2e/a11y-slice10.spec.ts`):

- Keyboard-only completion of the full flow (save point → selection → explicit completion).
- Save-not-possible dialog: focus moves into the dialog and is restored to its trigger on "Go back".
- Narrow viewport (390×780): honest cloud-only disclosure shown; template flow completes; no "Generated on this device" claim.

Still requires a manual pass on real hardware / real screen reader (record below):

| Date | Chrome | Result | Notes |
| --- | --- | --- | --- |
| 2026-11-16 | 159 (Playwright Chromium) | Automated roles/labels/focus/narrow-layout verified | Manual screen-reader + real-hardware pass pending |

## Slice 10 edge-test matrix (required by the slice)

| Edge test | Coverage | Status |
| --- | --- | --- |
| Long text and zoom | `rem`-based type, no fixed heights, wrapping copy; verify at 200% zoom | Automated structure / manual zoom pending |
| Narrow viewport | `tests/e2e/a11y-slice10.spec.ts` (390×780 cloud-only flow) | Automated ✓ |
| Keyboard only | `tests/e2e/a11y-slice10.spec.ts` (Tab/Enter/Space completion) | Automated ✓ |
| Screen-reader labels | roles/labels/names asserted in e2e + unit; manual NVDA/VoiceOver pass pending | Automated ✓ / manual pending |
| Reduced motion | `globals.css` `@media (prefers-reduced-motion: reduce)` disables animation/transition | CSS ✓ / manual pending |
| High contrast | `globals.css` `@media (prefers-contrast: more)` strengthens borders/text | CSS ✓ / manual pending |
| Focus lost during model generation | `useDialogFocus` + `isStale` guard (`generateTransitionPlan`); stale/late results discarded | Automated (unit) ✓ |
| Browser back/forward | Next.js App Router client routes; session state recomputed from persisted `endTimestamp` on load (`tests/e2e/primary-flow.spec.ts` reload case) | Automated ✓ / manual pending |
| Network reconnect | offline/planner-failure → deterministic template with TEMPLATE provenance (`tests/e2e/offline-template.spec.ts`) | Automated ✓ |
| Slow device | 10 s auto-template deadline (`generateTransitionPlan`, `AUTO_TEMPLATE_MS`) | Automated (unit) ✓ |
| Multiple tabs | Single-active-session claim / idempotency (`tests/unit/.../repositories.test.ts`, EC-26/EC-24) | Automated ✓ |

## Notes on honest claims

- Colour is never the sole indicator: every source chip carries a distinct glyph **and** the full
  verbatim label; warnings carry "⚠ WARNING PERIOD" text.
- AI output is rendered as a suggestion (`role="group"`, explicit note), never as an application
  command; there is no button, link, or heading named by model output.
- The narrow/mobile layout is explicitly labelled a cloud-only fallback and never claims local
  execution; provenance is still driven only by the actual response `inferenceSource`.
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

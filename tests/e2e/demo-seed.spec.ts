// Slice 11 — demo hardening: the /demo seed loads a usable household (one active
// session near the warning threshold + ten completed transitions across five
// days) so the routine-review minimum-data gate passes without any live typing.
import { test, expect } from "@playwright/test";

test("demo seed loads an active session and gate-passing history", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Replace local data with demo household" }).click();
  await page.getByRole("button", { name: "Yes, load demo data" }).click();
  await expect(page.getByText(/Demo household loaded/)).toBeVisible({ timeout: 10_000 });

  // Active session is ready (warning/save-point fires at ~2 minutes remaining).
  await page.goto("/session");
  await expect(page.getByRole("timer")).toBeVisible({ timeout: 10_000 });

  // History shows the seeded completed transitions with neutral labels.
  await page.goto("/history");
  await expect(page.getByText(/Completed — next activity confirmed started/).first()).toBeVisible({ timeout: 10_000 });

  // Routine-review gate passes (8+ completions across 3+ days): the request
  // button is offered (the click path itself is covered by routine-review.spec).
  await page.goto("/review");
  await expect(page.getByRole("button", { name: /Request cloud review/ })).toBeVisible({ timeout: 15_000 });
});
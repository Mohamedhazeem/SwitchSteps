// T050 — Privacy/data-management e2e (FR-040/046, EC-30/42): consent toggles
// persist, export downloads, confirmed local deletion clears history, and the
// UI keeps working on a fresh profile afterwards.
import { test, expect } from "@playwright/test";

test("consent, export, and confirmed local deletion journey", async ({ page }) => {
  // Fresh profile: no setup yet — settings still usable (consent-first UX).
  await page.goto("/settings");

  // Enable then revoke cloud fallback; revocation copy is honest (FR-046).
  await page.getByLabel(/Cloud fallback for transition suggestions/).click();
  await expect(page.getByLabel(/Cloud fallback for transition suggestions/)).toBeChecked({ timeout: 10_000 });
  await page.getByLabel(/Cloud fallback for transition suggestions/).click();
  await expect(page.getByText(/Consent revoked/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByLabel(/Cloud fallback for transition suggestions/)).not.toBeChecked();

  // Export on a fresh profile produces a download (FR-040).
  const downloadPromise = page.waitForEvent("download", { timeout: 15_000 });
  await page.getByRole("button", { name: /Export local history \(JSON\)/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^switchsteps-export-\d{4}-\d{2}-\d{2}\.json$/);

  // Confirmed deletion path: cancel first, then confirm (EC-42).
  await page.getByRole("button", { name: "Delete local history" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Delete local history" })).toBeVisible();
  await page.getByRole("button", { name: "Delete local history" }).click();
  await page.getByRole("button", { name: "Confirm: delete all local history" }).click();
  await expect(page.getByText(/Local transition history deleted/)).toBeVisible();

  // Deletion does not break the app on a fresh profile (SC-010 adjacent).
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Welcome to SwitchSteps/ })).toBeVisible();
});

test("consent state persists across reload (FR-005)", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel(/Cloud fallback for transition suggestions/).click();
  await expect(page.getByLabel(/Cloud fallback for transition suggestions/)).toBeChecked({ timeout: 10_000 });
  await page.reload();
  await expect(page.getByLabel(/Cloud fallback for transition suggestions/)).toBeChecked({ timeout: 15_000 });
  // Clean up: leave consents off.
  await page.getByLabel(/Cloud fallback for transition suggestions/).click();
  await expect(page.getByLabel(/Cloud fallback for transition suggestions/)).not.toBeChecked({ timeout: 10_000 });
});

test.describe("Slice 4 edge cases", () => {
  test("notifications denied/unsupported never block the app (EC-18b, FR-017)", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("button", { name: "Enable reminders" })).toBeVisible({ timeout: 15_000 });
    // Trigger the permission flow directly (headless Chromium auto-denies — no
    // prompt UI), avoiding the DOM-click race with the permission re-render.
    await page.evaluate(() => Notification.requestPermission());
    await page.reload();
    // Either way an honest status appears and the app continues working.
    await expect(page.getByText(/Reminders (enabled|are blocked)|aren't available/i)).toBeVisible({ timeout: 15_000 });
    // The workflow remains fully usable afterwards.
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: /Welcome to SwitchSteps/ })).toBeVisible();
  });
});

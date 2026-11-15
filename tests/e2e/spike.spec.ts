// Slice 0 — spike surface e2e: loads, one-request-per-trigger buttons visible,
// and failure states are visible without crashing the page (unconfigured env).
import { test, expect } from "@playwright/test";

test("spike surface shows honest failure states without crashing (Slice 0 acceptance)", async ({ page }) => {
  await page.goto("/spike");
  await expect(page.getByRole("heading", { name: /feasibility spike/i })).toBeVisible({ timeout: 10_000 });

  // Initialize on an unconfigured environment → clear, visible message, no crash.
  await page.getByRole("button", { name: "Initialize Firebase" }).click();
  await expect(page.locator("main")).toContainText(/config missing|ready|App Check/i, { timeout: 15_000 });

  // Consent-off smoke → honest consent_off category in the metadata log.
  await page.getByRole("button", { name: "Run PREFER_ON_DEVICE smoke" }).click();
  await expect(page.getByText(/category: (consent_off|template_fallback|api_missing|model_not_ready|sdk_error|timeout)/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /feasibility spike/i })).toBeVisible(); // still alive

  // Metadata log stays content-free.
  const log = await page.locator("main").innerText();
  expect(log).not.toMatch(/childLine|parentLine|saveCue/);
});

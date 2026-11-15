import { test, expect } from "@playwright/test";

test("app loads with a visible heading", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "SwitchSteps" })).toBeVisible();
});

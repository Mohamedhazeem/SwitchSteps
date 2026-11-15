// T042 — offline/template e2e: consent OFF + planner unavailable → deterministic
// template with honest TEMPLATE provenance and zero cloud requests (EC-10);
// fresh browser profile with no prior data completes a full transition with
// templates offline (SC-010, EC-30).
import { test, expect, type Page } from "@playwright/test";

async function seedSessionNearWarning(page: Page) {
  await page.goto("/");
  await page.evaluate(() => {
    const now = Date.now();
    const config = {
      id: "household",
      activityCatalog: [{ id: "cur-1", label: "Video game", category: "creative", saveRelevant: true }],
      defaultDurationMinutes: 30,
      warningThresholdMinutes: 2,
      extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
      tone: "calm",
      approvedAlternatives: [{ id: "alt-1", label: "Lego time", category: "creative", saveRelevant: false }],
      cloudFallbackConsent: false, // strict local-only; planner unconfigured → template (EC-10)
      cloudAnalysisConsent: false,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const session = {
      sessionId: "e2e-offline-1",
      activityId: "cur-1",
      activityLabel: "Video game",
      plannedDurationMinutes: 30,
      extensionMinutes: 0,
      endTimestamp: now + 3_000,
      state: "ACTIVE",
      extensionCount: 0,
      difficulty: "unknown",
      saveState: "unset",
    };
    return new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("switchsteps", 1);
      open.onupgradeneeded = () => {
        const db = open.result;
        const sessions = db.createObjectStore("sessions", { keyPath: "sessionId" });
        sessions.createIndex("state", "state");
        const events = db.createObjectStore("events", { keyPath: "eventId" });
        events.createIndex("sessionId", "sessionId");
        events.createIndex("at", "at");
        events.createIndex("idempotencyKey", "idempotencyKey", { unique: true });
        db.createObjectStore("config", { keyPath: "id" });
        db.createObjectStore("aggregates", { keyPath: "windowDays" });
        db.createObjectStore("reports", { keyPath: "reportId" });
        db.createObjectStore("pendingReviewRequests", { keyPath: "requestId" });
        db.createObjectStore("quarantine", { keyPath: "id", autoIncrement: true });
      };
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction(["config", "sessions"], "readwrite");
        tx.objectStore("config").put(config);
        tx.objectStore("sessions").put(session);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
      open.onerror = () => reject(open.error);
    });
  });
}

test("consent OFF + no local model: template fallback with TEMPLATE provenance, zero cloud requests (EC-10)", async ({ page }) => {
  let cloudRequests = 0;
  page.on("request", (req) => {
    const url = req.url();
    if (/firebasestorage|firebaseio|cloudfunctions|aiplatform|generativelanguage/i.test(url)) cloudRequests++;
  });

  await seedSessionNearWarning(page);
  await page.goto("/session");

  // Warning threshold crossed → save point first.
  await expect(page.getByRole("heading", { name: "Save-point check" })).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "We saved the progress" }).click();

  await expect(page.getByRole("heading", { name: /What's next/ })).toBeVisible();

  // Generate with consent OFF and an unconfigured environment → deterministic
  // template, honestly labelled (no "Source not confirmed" mislabels either).
  await page.getByRole("button", { name: "Show transition suggestion" }).click();
  await expect(page.getByText(/TEMPLATE · Deterministic fallback/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/wrap up the screen time/i)).toBeVisible({ timeout: 10_000 });

  expect(cloudRequests).toBe(0);

  // Fresh-profile completion continues: full transition via templates (SC-010).
  // Single approved alternative → implicit choice (EC-32), Continue appears directly.
  await page.getByRole("button", { name: /Continue with “Lego time”/ }).click();
  await page.getByRole("button", { name: "We started this activity" }).click();
  await expect(page.getByRole("heading", { name: /Transition completed/ })).toBeVisible({ timeout: 10_000 });
});

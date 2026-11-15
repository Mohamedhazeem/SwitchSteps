// T058 — Routine review e2e: gate-blocked journey shows counts and makes no
// model call; with sufficient seed data the request path is exercised honestly
// (unconfigured environment → local summary + retry, never fabricated content).
import { test, expect, type Page } from "@playwright/test";

const MINUTE = 60_000;

async function seedHistory(page: Page, completions: number, distinctDays: number) {
  await page.goto("/");
  await page.evaluate(
    ([count, days]) => {
      const sessions = [];
      for (let i = 0; i < (count as number); i++) {
        const dayOffset = i % Math.max(1, days as number);
        const hour = 9 + (i % 9);
        sessions.push({
          sessionId: `seed-${i}`,
          activityId: "cur-1",
          activityLabel: "Video game",
          plannedDurationMinutes: 30,
          extensionMinutes: 0,
          endTimestamp: Date.now() - dayOffset * 24 * 60 * 60_000 - hour * 60_000,
          state: "COMPLETED",
          extensionCount: 0,
          difficulty: "unknown",
          saveState: "saved",
          selectedAlternativeId: "alt-1",
          outcome: { outcome: "completed", endedAt: Date.now() - dayOffset * 24 * 60 * 60_000 },
        });
      }
      const config = {
        id: "household",
        activityCatalog: [{ id: "cur-1", label: "Video game", category: "creative", saveRelevant: true }],
        defaultDurationMinutes: 30,
        warningThresholdMinutes: 2,
        extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
        tone: "calm",
        approvedAlternatives: [{ id: "alt-1", label: "Lego time", category: "creative", saveRelevant: false }],
        cloudFallbackConsent: false,
        cloudAnalysisConsent: true, // separate consent for analysis (FR-029)
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("switchsteps", 1);
        open.onupgradeneeded = () => {
          const db = open.result;
          const sessionsStore = db.createObjectStore("sessions", { keyPath: "sessionId" });
          sessionsStore.createIndex("state", "state");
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
          for (const s of sessions) tx.objectStore("sessions").put(s);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      });
    },
    [completions, distinctDays] as unknown as number[],
  );
}

test("below the minimum-data gate: no model call, counts shown honestly (EC-35, SC-005)", async ({ page }) => {
  let cloudRequests = 0;
  page.on("request", (req) => {
    if (/generativelanguage|aiplatform|firebaseio/i.test(req.url())) cloudRequests++;
  });

  await seedHistory(page, 5, 2); // 5 completions / 2 days — below gate on both axes
  await page.goto("/review");

  await expect(page.getByText(/Not enough observations yet/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/5 eligible completed transitions across 2 day/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Request cloud review/ })).toHaveCount(0);
  expect(cloudRequests).toBe(0);
});

test("above the gate in an unconfigured environment: honest failure keeps local summary + retry (FR-034, EC-38)", async ({ page }) => {
  await seedHistory(page, 10, 4); // above gate
  await page.goto("/review");

  await expect(page.getByText(/Local descriptive summary/)).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: /Request cloud review \(7-day window\)/ }).click();

  // Unconfigured Firebase environment → the request cannot complete; the app
  // must keep the local summary, offer retry, and never fabricate a report.
  await expect(page.getByText(/Cloud review unavailable right now/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.getByText(/Local descriptive summary/)).toBeVisible();
  await expect(page.getByText(/AI REPORT/)).toHaveCount(0);
});

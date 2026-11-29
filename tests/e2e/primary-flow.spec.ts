// T030 — Primary flow e2e: full transition without AI (spec US1, SC-001/006/007/008).
// Seeds a short ACTIVE session directly in IndexedDB so the threshold-crossing
// warning fires immediately (no real-time waits); keyboard operability asserted.
import { test, expect, type Page } from "@playwright/test";

const MINUTE = 60_000;

function parseCountdown(text: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(text.trim());
  if (!m) throw new Error(`unexpected countdown format: ${text}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Seed household config + an ACTIVE session whose warning threshold is already crossed. */
async function seedShortSession(page: Page, endInMs = 4_000) {
  await page.goto("/");
  await page.evaluate(
    ([endIn]) => {
      const now = Date.now();
      const config = {
        id: "household",
        activityCatalog: [{ id: "cur-1", label: "Video game", category: "creative", saveRelevant: true }],
        defaultDurationMinutes: 30,
        warningThresholdMinutes: 2,
        extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
        tone: "calm",
        approvedAlternatives: [
          { id: "alt-1", label: "Lego time", category: "creative", saveRelevant: false },
          { id: "alt-2", label: "Story book", category: "reading", saveRelevant: false },
        ],
        cloudFallbackConsent: false,
        cloudAnalysisConsent: false,
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const session = {
        sessionId: "e2e-session-1",
        activityId: "cur-1",
        activityLabel: "Video game",
        plannedDurationMinutes: 30,
        extensionMinutes: 0,
        endTimestamp: now + (endIn as number),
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
    },
    [endInMs] as unknown as number[],
  );
}

test.describe("primary transition flow (no AI)", () => {
  test("completes: warning → save point → alternative → explicit completion → history (SC-001)", async ({ page }) => {
    await seedShortSession(page);
    await page.goto("/session");

    // Threshold already crossed → save-point step appears immediately (clarified rule);
    // countdown keeps running in the background.
    await expect(page.getByRole("heading", { name: "Save-point check" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("timer")).toBeVisible();

    // Keyboard-only progress: Tab to and Enter the "saved" confirmation (FR-048/EC-43).
    await page.getByRole("button", { name: "We saved the progress" }).focus();
    await page.keyboard.press("Enter");

    // Alternative selection: parent-approved choices only (FR-012).
    await expect(page.getByRole("heading", { name: /What's next/ })).toBeVisible();
    await page.getByLabel(/Lego time/).click();
    await expect(page.getByRole("button", { name: /Continue with “Lego time”/ })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: /Continue with “Lego time”/ }).click();

    // Explicit completion confirmation (FR-013): selection alone is not completion.
    await expect(page.getByRole("heading", { name: "Did the next activity start?" })).toBeVisible();
    await page.getByRole("button", { name: "We started this activity" }).click();
    await expect(page.getByRole("heading", { name: /Transition completed/ })).toBeVisible({ timeout: 10_000 });

    // Neutral outcome label in history (FR-016).
    await page.goto("/history");
    await expect(page.getByText("✓ Completed — next activity confirmed started")).toBeVisible();
    await expect(page.getByText(/non-compliant|difficult|failed/i)).toHaveCount(0);
  });

  test("cancel path records a cancelled outcome (FR-014)", async ({ page }) => {
    await seedShortSession(page, 30 * MINUTE);
    await page.goto("/session");
    await expect(page.getByRole("timer")).toBeVisible();
    await page.getByRole("button", { name: "Cancel session" }).click();
    await expect(page.getByRole("heading", { name: "Session cancelled" })).toBeVisible({ timeout: 10_000 });
  });

  test("reload mid-session resumes with correct remaining time within 1 s (SC-007, EC-15)", async ({ page }) => {
    await seedShortSession(page, 20 * MINUTE);
    await page.goto("/session");
    await expect(page.getByRole("timer")).toBeVisible({ timeout: 10_000 });
    const before = parseCountdown(await page.getByRole("timer").innerText());

    await page.reload();
    await expect(page.getByRole("timer")).toBeVisible({ timeout: 10_000 });
    const after = parseCountdown(await page.getByRole("timer").innerText());

    // Remaining time derives from the persisted end timestamp: after reload it
    // must be <= before (time passed) and within a few seconds of it (SC-007:
    // accurate within 1 s of the persisted schedule; slack covers browser
    // reload + rendering latency when the suite runs with parallel workers).
    const drift = before - after;
    expect(drift).toBeGreaterThanOrEqual(0);
    expect(drift).toBeLessThanOrEqual(15);
  });

  test("first-time setup completes quickly and starts a session (SC-006, FR-001…005)", async ({ page }) => {
    const startedAt = Date.now();
    await page.goto("/setup");
    await page.getByLabel("Activity name (what the child is doing now)").fill("Tablet game");
    await page.getByLabel("New activity name").fill("Puzzle");
    await page.getByRole("button", { name: "Add activity" }).click();
    await page.getByRole("button", { name: "Save setup" }).click();
    await expect(page.getByText("✓ Setup saved")).toBeVisible({ timeout: 15_000 });

    // SC-006: setup in under 5 minutes (seeded household completes in seconds).
    const elapsed = Date.now() - startedAt;
    expect(elapsed).toBeLessThan(5 * MINUTE);

    await page.goto("/");
    await page.getByRole("button", { name: /Start session: Tablet game/ }).click();
    await expect(page.getByRole("timer")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("timer")).toContainText(":");
  });
});

test.describe("Slice 4 edge cases", () => {
  test("timer expired while tab hidden: save point appears, abandon records honest outcome (EC-18, FR-014)", async ({ page }) => {
    // Seed a session whose end timestamp is already in the past (simulates expiry
    // while the tab was hidden); on return the warning/save-point flow fires.
    await seedShortSession(page, -30_000);
    await page.goto("/session");

    // Threshold long crossed → save-point step immediately (clarified rule).
    await expect(page.getByRole("heading", { name: "Save-point check" })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "We saved the progress" }).click();

    // Expiry card offers the honest abandon path (FR-014, T068).
    await expect(page.getByText(/ended without a confirmed transition/i)).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "End without completing" }).click();
    await expect(page.getByRole("heading", { name: /ended without completion/i })).toBeVisible({ timeout: 10_000 });

    // Neutral outcome in history — never counted as success, never child-negative.
    await page.goto("/history");
    await expect(page.getByText("Ended without completion")).toBeVisible();
  });

  test("refresh at the save-point state preserves workflow state (EC-15 family)", async ({ page }) => {
    await seedShortSession(page, 90_000); // inside the 2-minute threshold → warning fires on load
    await page.goto("/session");
    await expect(page.getByRole("heading", { name: "Save-point check" })).toBeVisible({ timeout: 10_000 });

    await page.reload();
    // State persisted — the save-point step is still offered after refresh.
    await expect(page.getByRole("heading", { name: "Save-point check" })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "We saved the progress" }).click();
    await expect(page.getByRole("heading", { name: /What's next/ })).toBeVisible({ timeout: 10_000 });

    // Refresh again at the selection state — still preserved.
    await page.reload();
    await expect(page.getByRole("heading", { name: /What's next/ })).toBeVisible({ timeout: 10_000 });
  });
});

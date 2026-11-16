// Slice 10 — design quality, accessibility & reliability acceptance.
//  * keyboard-only completion with dialog focus move/restore;
//  * narrow-viewport cloud-only disclosure with a working template flow.
import { test, expect, type Page } from "@playwright/test";

/** Seed household config + an ACTIVE session whose warning threshold is already crossed. */
async function seedSession(page: Page, opts: { endInMs?: number; alternatives: Array<{ id: string; label: string; category: string }> }) {
  const endIn = opts.endInMs ?? 4_000;
  await page.goto("/");
  await page.evaluate(
    ([endInMs, alternatives]) => {
      const now = Date.now();
      const config = {
        id: "household",
        activityCatalog: [{ id: "cur-1", label: "Video game", category: "creative", saveRelevant: true }],
        defaultDurationMinutes: 30,
        warningThresholdMinutes: 2,
        extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
        tone: "calm",
        approvedAlternatives: alternatives,
        cloudFallbackConsent: false,
        cloudAnalysisConsent: false,
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const session = {
        sessionId: "e2e-a11y-1",
        activityId: "cur-1",
        activityLabel: "Video game",
        plannedDurationMinutes: 30,
        extensionMinutes: 0,
        endTimestamp: now + endInMs,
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
    [endIn, opts.alternatives] as unknown as number[],
  );
}

const TWO_ALTS = [
  { id: "alt-1", label: "Lego time", category: "creative" },
  { id: "alt-2", label: "Story book", category: "reading" },
];

const ONE_ALT = [{ id: "alt-1", label: "Lego time", category: "creative" }];

test.describe("Slice 10 — keyboard & focus", () => {
  test("save-not-possible dialog moves focus in and restores it to the trigger", async ({ page }) => {
    await seedSession(page, { endInMs: 90_000, alternatives: TWO_ALTS });
    await page.goto("/session");
    await expect(page.getByRole("heading", { name: "Save-point check" })).toBeVisible({ timeout: 10_000 });

    const trigger = page.getByRole("button", { name: "We can't save right now" });
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("alertdialog", { name: "Proceed without saving" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeFocused(); // focus moved into the dialog

    // Tab to "Go back" and activate — focus returns to the trigger.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.getByRole("button", { name: "Go back" }).focus();
    await page.keyboard.press("Enter");

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused(); // focus restored
  });

  test("complete primary flow using only the keyboard (FR-048, EC-43)", async ({ page }) => {
    await seedSession(page, { endInMs: 90_000, alternatives: TWO_ALTS });
    await page.goto("/session");

    // Save point: keyboard-activate the primary action.
    const save = page.getByRole("button", { name: "We saved the progress" });
    await expect(save).toBeVisible({ timeout: 10_000 });
    await save.focus();
    await page.keyboard.press("Enter");

    // Alternative selection: keyboard-select a radio, then Continue.
    await expect(page.getByRole("heading", { name: /What's next/ })).toBeVisible();
    const radio = page.getByLabel(/Lego time/);
    await radio.focus();
    await page.keyboard.press("Space");
    await expect(radio).toBeChecked();

    const cont = page.getByRole("button", { name: /Continue with “Lego time”/ });
    await cont.focus();
    await page.keyboard.press("Enter");

    // Completion confirmation is a dialog: focus moves to it.
    const confirm = page.getByRole("alertdialog", { name: "Confirm transition" });
    await expect(confirm).toBeVisible();
    await expect(confirm).toBeFocused();

    const done = page.getByRole("button", { name: "We started this activity" });
    await done.focus();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { name: /Transition completed/ })).toBeVisible({ timeout: 10_000 });
  });
});

test.describe("Slice 10 — narrow viewport cloud-only disclosure", () => {
  test.use({ viewport: { width: 390, height: 780 } });

  test("shows an honest cloud-only notice and still completes via templates (no local-execution claim)", async ({ page }) => {
    await seedSession(page, { endInMs: 90_000, alternatives: ONE_ALT });
    await page.goto("/session");

    const notice = page.getByRole("note");
    await expect(notice).toBeVisible({ timeout: 10_000 });
    await expect(notice).toContainText(/cloud-only fallback layout/i);
    await expect(notice).toContainText(/not claimed/i);
    // Never claims local execution on this layout.
    await expect(page.getByText(/Generated on this device/)).toHaveCount(0);

    // Template flow still works end-to-end on a narrow screen.
    await page.getByRole("button", { name: "We saved the progress" }).click();
    await expect(page.getByRole("heading", { name: /What's next/ })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "Use template instead" }).click();
    await expect(page.getByText(/TEMPLATE · Deterministic fallback/)).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Continue with “Lego time”/ }).click();
    await page.getByRole("button", { name: "We started this activity" }).click();
    await expect(page.getByRole("heading", { name: /Transition completed/ })).toBeVisible({ timeout: 10_000 });
  });
});


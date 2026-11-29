// T120 (EC-27 / FR-007 / SC-009): editing the parent-approved alternatives
// allowlist while a session is parked at ALTERNATIVE_SELECTION must not mutate
// the choice set already on screen. The new list is picked up only on the NEXT
// selection step (a reload here stands in for the next step).
//
// Config is re-read by ActiveSessionScreen.refresh() on window focus (and on
// visibility change). EC-27 requires the CURRENT step's choice set to stay
// frozen even when that refresh sees an edited allowlist; a reload (i.e. a
// later selection step) must then use the new list.
import { test, expect, type Page } from "@playwright/test";

const FIVE_MINUTES = 5 * 60_000;

type Alternative = { id: string; label: string; category: string; saveRelevant: boolean };

const ORIGINAL: Alternative[] = [
  { id: "alt-1", label: "Lego time", category: "creative", saveRelevant: false },
  { id: "alt-2", label: "Story book", category: "reading", saveRelevant: false },
];
const EDITED: Alternative[] = [{ id: "alt-3", label: "Puzzle", category: "creative", saveRelevant: false }];

/** Seed a household config and a session already at ALTERNATIVE_SELECTION. */
async function seedAtAlternativeSelection(page: Page) {
  await page.goto("/");
  await page.evaluate<void, [number, Alternative[]]>(
    ([endTimestamp, alternatives]) => {
      const nowIso = new Date().toISOString();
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
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const session = {
        sessionId: "e2e-allowlist-edit-1",
        activityId: "cur-1",
        activityLabel: "Video game",
        plannedDurationMinutes: 30,
        extensionMinutes: 0,
        endTimestamp,
        state: "ALTERNATIVE_SELECTION",
        extensionCount: 0,
        difficulty: "unknown",
        saveState: "saved",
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
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      });
    },
    [Date.now() + FIVE_MINUTES, ORIGINAL],
  );
}

/** Replace the stored allowlist in IndexedDB while the page stays mounted. */
async function editStoredAllowlist(page: Page, alternatives: Alternative[]) {
  await page.evaluate<void, Alternative[]>((next) => {
    return new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("switchsteps", 1);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("config", "readwrite");
        const store = tx.objectStore("config");
        const get = store.get("household");
        get.onsuccess = () => {
          const config = get.result as { approvedAlternatives?: unknown; updatedAt?: string } | undefined;
          if (!config) {
            tx.abort();
            reject(new Error("household config missing"));
            return;
          }
          config.approvedAlternatives = next;
          config.updatedAt = new Date().toISOString();
          store.put(config);
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      open.onerror = () => reject(open.error);
    });
  }, alternatives);
}

/** Count config-store reads so the test proves refresh() actually re-read config. */
async function watchConfigReads(page: Page) {
  await page.evaluate(() => {
    const w = window as Window & { __configReads?: number };
    w.__configReads = 0;
    const original = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore["get"]>) {
      if (this.name === "config") w.__configReads = (w.__configReads ?? 0) + 1;
      return original.apply(this, args);
    };
  });
}

function configReads(page: Page) {
  return page.evaluate(() => (window as Window & { __configReads?: number }).__configReads ?? 0);
}

/** Fire the app's real config-refresh trigger (window focus). */
async function triggerConfigRefresh(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}

test.describe("allowlist edit during an active selection step (EC-27)", () => {
  test("in-flight choices are stable; only the next selection step sees the edited allowlist", async ({ page }) => {
    await seedAtAlternativeSelection(page);
    await page.goto("/session");

    // Original choice set is displayed.
    await expect(page.getByRole("heading", { name: /What's next/ })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("radio", { name: /Lego time/ })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("radio", { name: /Story book/ })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Puzzle")).toHaveCount(0);

    // Edit the allowlist directly in IndexedDB while this page remains open.
    await editStoredAllowlist(page, EDITED);

    // Exercise the real refresh trigger: ActiveSessionScreen.refresh() re-reads
    // config from IndexedDB on window focus. Wait for the re-read to complete so
    // the assertions below cannot pass before the refresh has actually run.
    await watchConfigReads(page);
    await triggerConfigRefresh(page);
    await expect.poll(() => configReads(page), { timeout: 10_000 }).toBeGreaterThan(0);

    // The already-displayed, in-flight choice set is untouched by that refresh.
    await expect(page.getByRole("radio", { name: /Lego time/ })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("radio", { name: /Story book/ })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Puzzle", { exact: true })).toHaveCount(0);

    // A later selection step (reload) re-reads config and uses the new allowlist.
    await page.reload();
    await expect(page.getByText("Puzzle", { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Lego time")).toHaveCount(0);
    await expect(page.getByText("Story book")).toHaveCount(0);
  });
});

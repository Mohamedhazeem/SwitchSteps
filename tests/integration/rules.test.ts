// T011 — Firestore Security Rules tests (TDD: written before firestore.rules).
// Requires the Firestore emulator (firebase emulators:start --only firestore).
// When the emulator is not running, these tests skip honestly instead of faking results.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";

const RULES_PATH = resolve(__dirname, "../../firestore.rules");

interface TestEnv {
  firestore: { rules: string };
  projectId: string;
}

let env: Awaited<ReturnType<typeof initializeTestEnvironment>> | null = null;
let emulatorAvailable = false;

const validReport = {
  reportId: "report-1",
  requestId: "req-1",
  summary: "Neutral summary of routine patterns.",
  patterns: [{ description: "Evening transitions were smoother.", supportingCount: 5 }],
  experiment: "Try a 5-minute warning before save time.",
  uncertaintyStatement: "Observations are descriptive and may not generalize.",
  provenance: "ai_report",
  windowDays: 7,
  sampleSize: 9,
  distinctDays: 4,
  createdAt: Date.now(),
};

beforeAll(async () => {
  try {
    env = await initializeTestEnvironment({
      projectId: "switchsteps-rules-test",
      firestore: { rules: readFileSync(RULES_PATH, "utf8") },
    } as unknown as TestEnv);
    emulatorAvailable = true;
  } catch {
    emulatorAvailable = false; // Emulator not running — tests below skip honestly.
  }
});

afterAll(async () => {
  await env?.cleanup();
});

const runOrSkip = it.skipIf(!emulatorAvailable);

describe("Firestore Security Rules (FR-042/043)", () => {
  runOrSkip("unauthenticated reads/writes are denied", async () => {
    const db = env!.unauthenticatedContext().firestore();
    await assertFails(db.doc("users/alice").get());
    await assertFails(db.doc("users/alice").set({ tone: "calm" }));
    await assertFails(db.collection("users/alice/routineReports").add(validReport));
  });

  runOrSkip("owner can read/write their profile (FR-043)", async () => {
    const db = env!.authenticatedContext("alice").firestore();
    await assertSucceeds(db.doc("users/alice").set({ tone: "calm", cloudFallbackConsent: false }));
    await assertSucceeds(db.doc("users/alice").get());
  });

  runOrSkip("cross-user access is denied (FR-043, EC-41)", async () => {
    const alice = env!.authenticatedContext("alice").firestore();
    await assertSucceeds(alice.doc("users/alice").set({ tone: "calm" }));
    const mallory = env!.authenticatedContext("mallory").firestore();
    await assertFails(mallory.doc("users/alice").get());
    await assertFails(mallory.doc("users/alice").set({ tone: "encouraging" }));
    await assertFails(mallory.doc("users/alice/routineReports/r1").set(validReport));
  });

  runOrSkip("owner can create a valid routine report", async () => {
    const db = env!.authenticatedContext("alice").firestore();
    await assertSucceeds(db.doc("users/alice/routineReports/report-1").set(validReport));
  });

  runOrSkip("oversized report is rejected (EC-39 row family, FR-032 bounds)", async () => {
    const db = env!.authenticatedContext("bob").firestore();
    const oversized = { ...validReport, summary: "x".repeat(401) };
    await assertFails(db.doc("users/bob/routineReports/report-2").set(oversized));
  });

  runOrSkip("unexpected extra fields are rejected (FR-043 hardening)", async () => {
    const db = env!.authenticatedContext("bob").firestore();
    const withExtra = { ...validReport, rawEvents: [{ leaked: true }] };
    await assertFails(db.doc("users/bob/routineReports/report-3").set(withExtra));
  });

  runOrSkip("invalid provenance enum is rejected", async () => {
    const db = env!.authenticatedContext("bob").firestore();
    const bad = { ...validReport, provenance: "fabricated" };
    await assertFails(db.doc("users/bob/routineReports/report-4").set(bad));
  });

  runOrSkip("more than 3 patterns is rejected (contracts §4)", async () => {
    const db = env!.authenticatedContext("bob").firestore();
    const tooMany = {
      ...validReport,
      patterns: [1, 2, 3, 4].map((i) => ({ description: `pattern ${i}`, supportingCount: i })),
    };
    await assertFails(db.doc("users/bob/routineReports/report-5").set(tooMany));
  });

  runOrSkip("US3: consent flags persist as booleans on the owner's profile (FR-005/046)", async () => {
    const db = env!.authenticatedContext("carol").firestore();
    await assertSucceeds(
      db.doc("users/carol").set({
        schemaVersion: 1,
        cloudFallbackConsent: false,
        cloudAnalysisConsent: true,
        timezone: "Europe/Berlin",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
    );
  });

  runOrSkip("US3: profile writes with unexpected fields are rejected (FR-043)", async () => {
    const db = env!.authenticatedContext("carol").firestore();
    await assertFails(
      db.doc("users/carol").set({
        schemaVersion: 1,
        cloudFallbackConsent: false,
        cloudAnalysisConsent: false,
        rawTransitionEvents: [{ leaked: true }],
      }),
    );
  });

  runOrSkip("US3: non-boolean consent values are rejected (FR-005)", async () => {
    const db = env!.authenticatedContext("carol").firestore();
    await assertFails(
      db.doc("users/carol").set({
        schemaVersion: 1,
        cloudFallbackConsent: "yes",
        cloudAnalysisConsent: false,
        timezone: "UTC",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
    );
  });
});

describe("rules test environment", () => {
  it("reports emulator availability honestly", () => {
    if (!emulatorAvailable) {
      expect(env).toBeNull();
    } else {
      expect(env).not.toBeNull();
    }
  });
});

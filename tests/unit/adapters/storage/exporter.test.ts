// T044 — Export serializer (TDD, before src/adapters/storage/exporter.ts):
// versioned, re-importable JSON only (clarified 2026-11-15); delete removes
// exactly the requested stores (FR-040).
import { describe, expect, it } from "vitest";
import { serializeExport } from "@/adapters/storage/exporter";
import type { ExportFile, Session, TransitionEvent } from "@/domain/types";

const config = {
  id: "household" as const,
  activityCatalog: [{ id: "cur-1", label: "Video game", category: "creative" as const, saveRelevant: true }],
  defaultDurationMinutes: 30,
  warningThresholdMinutes: 2,
  extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
  tone: "calm" as const,
  approvedAlternatives: [{ id: "alt-1", label: "Lego", category: "creative" as const, saveRelevant: false }],
  cloudFallbackConsent: false,
  cloudAnalysisConsent: false,
  schemaVersion: 1,
  createdAt: "2026-11-15T10:00:00.000+01:00",
  updatedAt: "2026-11-15T10:00:00.000+01:00",
};

const session: Session = {
  sessionId: "s1",
  activityId: "cur-1",
  activityLabel: "Video game",
  plannedDurationMinutes: 30,
  extensionMinutes: 0,
  endTimestamp: 1,
  state: "COMPLETED",
  extensionCount: 0,
  difficulty: "unknown",
  saveState: "saved",
  outcome: { outcome: "completed", endedAt: 2 },
};

const event: TransitionEvent = {
  eventId: "e1",
  sessionId: "s1",
  idempotencyKey: "k1",
  at: 1,
  schemaVersion: 1,
  type: "SESSION_STARTED",
};

describe("serializeExport (FR-040)", () => {
  it("produces the versioned switchsteps-export document", () => {
    const file = serializeExport({ config, sessions: [session], events: [event], exportedAt: "2026-11-15T12:00:00.000+01:00", timezone: "Europe/Berlin" });
    expect(file.format).toBe("switchsteps-export");
    expect(file.version).toBe(1);
    expect(file.timezone).toBe("Europe/Berlin");
    expect(file.household?.id).toBe("household");
    expect(file.sessions).toHaveLength(1);
    expect(file.events).toHaveLength(1);
  });

  it("is re-importable: survives JSON round-trip into typed shapes", () => {
    const file = serializeExport({ config, sessions: [session], events: [event], exportedAt: "x", timezone: "UTC" });
    const roundTrip = JSON.parse(JSON.stringify(file)) as ExportFile;
    expect(roundTrip.sessions[0]?.sessionId).toBe("s1");
    expect(roundTrip.events[0]?.idempotencyKey).toBe("k1");
    expect(roundTrip.household?.cloudFallbackConsent).toBe(false);
  });

  it("allows a null household (fresh profile export)", () => {
    const file = serializeExport({ config: null, sessions: [], events: [], exportedAt: "x", timezone: "UTC" });
    expect(file.household).toBeNull();
  });
});

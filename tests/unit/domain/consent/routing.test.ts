// T032 — Consent-gated inference routing (TDD, before src/domain/consent/routing.ts).
// FR-021: cloud fallback consented → PREFER_ON_DEVICE; not consented → ONLY_ON_DEVICE.
// A strict local-only preference must NEVER become a cloud request (EC-10).
import { describe, expect, it } from "vitest";
import { routingModeFor } from "@/domain/consent/routing";

describe("routingModeFor (FR-021)", () => {
  it("returns PREFER_ON_DEVICE when cloud fallback is consented", () => {
    expect(routingModeFor({ cloudFallbackConsent: true })).toBe("PREFER_ON_DEVICE");
  });

  it("returns ONLY_ON_DEVICE when cloud fallback is not consented", () => {
    expect(routingModeFor({ cloudFallbackConsent: false })).toBe("ONLY_ON_DEVICE");
    expect(routingModeFor({})).toBe("ONLY_ON_DEVICE");
  });

  it("never produces a cloud-requesting mode from an unset consent (fail-closed)", () => {
    for (const consent of [undefined, false]) {
      const mode = routingModeFor({ cloudFallbackConsent: consent });
      expect(mode).not.toBe("PREFER_IN_CLOUD");
      expect(mode).not.toBe("ONLY_IN_CLOUD");
    }
  });
});

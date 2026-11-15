// T071 — Availability probe tests (T039 follow-through; research D5/D8 honesty).
// API missing → "unavailable" (EC-01); the four documented states map verbatim;
// unrecognised or thrown values → "unknown"; availability NEVER implies a version.
import { afterEach, describe, expect, it } from "vitest";
import { probeLocalModelAvailability } from "@/adapters/platform/availability";

function setLanguageModel(v: unknown) {
  (globalThis as { LanguageModel?: unknown }).LanguageModel = v;
}

afterEach(() => {
  delete (globalThis as { LanguageModel?: unknown }).LanguageModel;
});

describe("probeLocalModelAvailability (EC-01…08)", () => {
  it("returns unavailable when the API is missing entirely (EC-01)", async () => {
    setLanguageModel(undefined);
    expect(await probeLocalModelAvailability()).toBe("unavailable");
  });

  it("returns unavailable when availability() is not a function", async () => {
    setLanguageModel({ availability: "not-a-function" });
    expect(await probeLocalModelAvailability()).toBe("unavailable");
  });

  it.each(["available", "downloadable", "downloading", "unavailable"] as const)(
    "maps documented state %s verbatim",
    async (state) => {
      setLanguageModel({ availability: () => Promise.resolve(state) });
      expect(await probeLocalModelAvailability()).toBe(state);
    },
  );

  it("maps an unrecognised state to unknown — never a version string (research D5)", async () => {
    setLanguageModel({ availability: () => Promise.resolve("gemini-nano-42") });
    expect(await probeLocalModelAvailability()).toBe("unknown");
  });

  it("maps a thrown availability() to unknown (EC-02 family)", async () => {
    setLanguageModel({
      availability: () => Promise.reject(new Error("boom")),
    });
    expect(await probeLocalModelAvailability()).toBe("unknown");
  });
});

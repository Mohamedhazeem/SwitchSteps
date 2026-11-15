// Slice 6 — readiness → user-facing action mapping (TDD, before src/ui/readiness.ts):
// available / downloadable / downloading / unavailable / unsupported API map to
// honest, actionable states; availability NEVER implies a model version.
import { describe, expect, it } from "vitest";
import { readinessActionFor } from "@/ui/readiness";

describe("readinessActionFor (Slice 6)", () => {
  it("available → ready (generation allowed)", () => {
    expect(readinessActionFor("available")).toBe("ready");
  });

  it("downloadable → offer the Prepare local AI action", () => {
    expect(readinessActionFor("downloadable")).toBe("prepare");
  });

  it("downloading → show progress state", () => {
    expect(readinessActionFor("downloading")).toBe("downloading");
  });

  it("unavailable → template mode immediately (no multi-minute wait, FR-025)", () => {
    expect(readinessActionFor("unavailable")).toBe("template");
  });

  it("unknown (thrown/unrecognised) → template mode, honestly worded", () => {
    expect(readinessActionFor("unknown")).toBe("template");
  });
});

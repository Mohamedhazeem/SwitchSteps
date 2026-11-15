// Slice 5 — provenance label mapping: ON_DEVICE and IN_CLOUD render different
// truthful labels; source unknown is NEVER mislabeled (FR-024).
import { describe, expect, it } from "vitest";
import { provenanceLabel } from "@/ui/provenance";

describe("provenanceLabel (Slice 5 acceptance)", () => {
  it("renders the exact hybrid labels", () => {
    expect(provenanceLabel("on_device")).toBe("ON DEVICE · Generated on this device");
    expect(provenanceLabel("in_cloud")).toBe("IN CLOUD · Used cloud fallback");
  });

  it("renders distinct strict-mode labels", () => {
    expect(provenanceLabel("local_only")).toBe("LOCAL-ONLY MODE");
    expect(provenanceLabel("cloud_only")).toBe("CLOUD REVIEW");
  });

  it("renders the template fallback label", () => {
    expect(provenanceLabel("template")).toBe("TEMPLATE · Deterministic fallback");
  });

  it("never mislabels unknown provenance as local or cloud", () => {
    const label = provenanceLabel("not_confirmed");
    expect(label).toBe("Source not confirmed");
    expect(label).not.toMatch(/on device|in cloud/i);
  });

  it("treats any unrecognised value as not confirmed (defensive default)", () => {
    expect(provenanceLabel("gemini-nano-42" as never)).toBe("Source not confirmed");
  });
});

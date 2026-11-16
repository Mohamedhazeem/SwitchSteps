// Slice 5 — provenance label mapping: ON_DEVICE and IN_CLOUD render different
// truthful labels; source unknown is NEVER mislabeled (FR-024).
import { describe, expect, it } from "vitest";
import { provenanceLabel, provenancePresentation } from "@/ui/provenance";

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

describe("provenancePresentation (Slice 10 visual source indicator)", () => {
  it("maps each source family to a distinct tone and glyph while keeping the full label", () => {
    const device = provenancePresentation("on_device");
    expect(device.tone).toBe("device");
    expect(device.label).toBe("ON DEVICE · Generated on this device");

    const cloud = provenancePresentation("in_cloud");
    expect(cloud.tone).toBe("cloud");
    expect(cloud.label).toBe("IN CLOUD · Used cloud fallback");

    const template = provenancePresentation("template");
    expect(template.tone).toBe("template");
    expect(template.label).toBe("TEMPLATE · Deterministic fallback");
  });

  it("gives distinct glyphs per family (never colour-only)", () => {
    const icons = new Set([
      provenancePresentation("on_device").icon,
      provenancePresentation("in_cloud").icon,
      provenancePresentation("template").icon,
      provenancePresentation("not_confirmed").icon,
    ]);
    expect(icons.size).toBe(4);
  });

  it("treats strict-mode sources as their honest family, never as cloud fallback", () => {
    expect(provenancePresentation("local_only").tone).toBe("device");
    expect(provenancePresentation("cloud_only").tone).toBe("cloud");
  });

  it("maps unknown provenance to the unknown tone with 'Source not confirmed'", () => {
    const p = provenancePresentation("not_confirmed");
    expect(p.tone).toBe("unknown");
    expect(p.label).toBe("Source not confirmed");
    expect(p.label).not.toMatch(/on device|in cloud/i);
  });
});

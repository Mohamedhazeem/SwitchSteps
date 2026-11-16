// Provenance label mapping (Slice 5) — exact wording per AGENTS.md §4 Provenance.
// Pure function so tests pin the labels; the source chip renders this verbatim.

import type { PlanProvenance } from "@/domain/types";

export function provenanceLabel(p: PlanProvenance): string {
  switch (p) {
    case "on_device":
      return "ON DEVICE · Generated on this device";
    case "in_cloud":
      return "IN CLOUD · Used cloud fallback";
    case "local_only":
      return "LOCAL-ONLY MODE";
    case "cloud_only":
      return "CLOUD REVIEW";
    case "template":
      return "TEMPLATE · Deterministic fallback";
    case "not_confirmed":
    default:
      // Absent/unrecognised — never mislabeled as local or cloud (FR-024).
      return "Source not confirmed";
  }
}

export type ProvenanceTone = "device" | "cloud" | "template" | "unknown";

export interface ProvenancePresentation {
  /** Colour tone only — never the sole indicator (icon + full label accompany it). */
  tone: ProvenanceTone;
  /** Decorative glyph (aria-hidden in the DOM); distinct per source family. */
  icon: string;
  /** Verbatim, fully-worded label (provenanceLabel). */
  label: string;
}

/**
 * Slice 10 visual source indicator. Colour tone is decorative: the full
 * `provenanceLabel` wording and a distinct glyph always accompany it, so state
 * and source are never communicated by colour alone (FR-049, EC-43).
 */
export function provenancePresentation(p: PlanProvenance): ProvenancePresentation {
  const label = provenanceLabel(p);
  switch (p) {
    case "on_device":
    case "local_only":
      return { tone: "device", icon: "◆", label };
    case "in_cloud":
    case "cloud_only":
      return { tone: "cloud", icon: "▲", label };
    case "template":
      return { tone: "template", icon: "■", label };
    case "not_confirmed":
    default:
      return { tone: "unknown", icon: "?", label };
  }
}

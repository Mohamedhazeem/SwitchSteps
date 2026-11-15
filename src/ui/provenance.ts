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

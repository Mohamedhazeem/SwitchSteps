// Readiness → user-facing action mapping (Slice 6). Pure; availability states
// never imply a model version (research D5). "unknown" is honestly worded and
// treated like unavailable: templates immediately, no multi-minute wait (FR-025).

import type { ReadinessState } from "@/domain/types";

export type ReadinessAction = "ready" | "prepare" | "downloading" | "template";

export function readinessActionFor(state: ReadinessState): ReadinessAction {
  switch (state) {
    case "available":
      return "ready";
    case "downloadable":
      return "prepare";
    case "downloading":
      return "downloading";
    case "unavailable":
    case "unknown":
    default:
      return "template";
  }
}

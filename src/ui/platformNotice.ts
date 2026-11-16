// Platform disclosure (Slice 10) — honest, non-provenance messaging about where
// inference can run. This is NOT provenance: provenance always comes from the
// actual response's `inferenceSource` (AGENTS.md §4 Provenance). This module only
// tells the user what the current screen can and cannot claim about local
// execution, so a narrow/mobile layout never implies on-device inference.

export type PlatformLayout = "narrow" | "desktop";

export interface PlatformNotice {
  tone: "info" | "warn";
  message: string;
}

export const NARROW_LAYOUT_MESSAGE =
  "Cloud-only fallback layout: on-device inference is designed for Chrome on desktop and is not claimed on a narrow screen. Suggestions use the deterministic template, or the cloud if you enabled cloud fallback.";

export const NO_LOCAL_API_MESSAGE =
  "This browser does not expose the local model API, so suggestions use the deterministic template (or cloud fallback if you enabled it). Local execution is not claimed here.";

/**
 * Decide which (if any) honest platform disclosure to show.
 * - narrow viewport  → warn: cloud-only fallback, local execution not claimed;
 * - desktop w/o API  → info: template/cloud fallback, local execution not claimed;
 * - capable desktop  → null (no disclosure needed).
 */
export function localExecutionNotice(input: {
  layout: PlatformLayout;
  hasLocalModelApi: boolean;
}): PlatformNotice | null {
  if (input.layout === "narrow") {
    return { tone: "warn", message: NARROW_LAYOUT_MESSAGE };
  }
  if (!input.hasLocalModelApi) {
    return { tone: "info", message: NO_LOCAL_API_MESSAGE };
  }
  return null;
}
// Consent-gated inference routing (T035) — FR-021. Fail-closed: an unset or
// false consent NEVER produces a cloud-requesting mode (EC-10); a strict
// local-only preference is never silently converted (constitution II).

export type InferenceModeName = "PREFER_ON_DEVICE" | "ONLY_ON_DEVICE" | "PREFER_IN_CLOUD" | "ONLY_IN_CLOUD";

export function routingModeFor(input: { cloudFallbackConsent?: boolean }): "PREFER_ON_DEVICE" | "ONLY_ON_DEVICE" {
  return input.cloudFallbackConsent === true ? "PREFER_ON_DEVICE" : "ONLY_ON_DEVICE";
}

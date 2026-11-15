// Availability probe (T039) — Chrome LanguageModel.availability() (research D8).
// Values: available | downloadable | downloading | unavailable. Any unrecognised
// value is reported as "unknown" — availability never implies a model version
// (constitution II / research D5). API missing → "unavailable".

import type { ReadinessState } from "@/domain/types";

interface LanguageModelGlobal {
  availability?: (options?: unknown) => Promise<string>;
}

export async function probeLocalModelAvailability(options?: unknown): Promise<ReadinessState> {
  const lm = (globalThis as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
  if (!lm || typeof lm.availability !== "function") {
    return "unavailable"; // API missing (EC-01)
  }
  try {
    const v = await lm.availability(options);
    if (v === "available" || v === "downloadable" || v === "downloading" || v === "unavailable") {
      return v;
    }
    return "unknown"; // e.g. an unrecognised state — never a version string (research D5)
  } catch {
    return "unknown"; // availability() threw (EC-02 family)
  }
}

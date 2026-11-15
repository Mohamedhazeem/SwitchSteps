// Data management use cases (T047) — FR-040/046/047: export, confirmed
// deletions of the correct store, consent revocation semantics (effective for
// subsequent requests immediately; never retroactive), sign-out isolation.

import type { Clock } from "@/domain/ports";
import type { ExportFile } from "@/domain/types";
import type { Repositories } from "@/domain/ports";

export interface DataManagementDeps {
  repos: Repositories;
  clock: Clock;
}

/** Export local history as a versioned JSON document (FR-040). */
export async function exportLocalHistory(deps: DataManagementDeps): Promise<ExportFile> {
  return deps.repos.sessions.export();
}

/** Delete ALL local records after explicit confirmation (FR-040, EC-42). */
export async function deleteLocalHistory(deps: DataManagementDeps, confirmed: boolean): Promise<void> {
  if (!confirmed) throw new Error("confirmation_required");
  await deps.repos.sessions.deleteAll();
}

/**
 * Consent update (FR-005/046): persists locally (source of routing truth) and
 * takes effect for all SUBSEQUENT requests immediately; an in-flight request is
 * not retroactively retracted. Cloud sync is the caller's optional next step.
 */
export async function setCloudConsent(
  deps: DataManagementDeps,
  input: { which: "cloudFallbackConsent" | "cloudAnalysisConsent"; value: boolean },
): Promise<void> {
  const existing = await deps.repos.config.load();
  const now = new Date().toISOString();
  // Consents are usable before setup completes (fresh profile, EC-40/US3): a
  // minimal stub is persisted so routing (FR-021) has a source of truth.
  const config = existing ?? {
    id: "household" as const,
    activityCatalog: [],
    defaultDurationMinutes: 30,
    warningThresholdMinutes: 2,
    extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
    tone: "calm" as const,
    approvedAlternatives: [],
    cloudFallbackConsent: false,
    cloudAnalysisConsent: false,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
  };
  const history = config.consentHistory ?? [];
  const record = {
    changedAt: now,
    from: config[input.which],
    to: input.value,
    which: input.which,
  };
  await deps.repos.config.save({
    ...config,
    [input.which]: input.value,
    consentHistory: [...history.slice(-19), record], // bounded additive audit trail (FR-046)
    updatedAt: now,
  });
}

/**
 * In-flight honesty helper (EC-40): a revoked consent cannot retract a request
 * already sent. Returns the exact wording the UI must show.
 */
export function revocationNotice(): string {
  return "Consent revoked. Future requests will not use the cloud. A request already in flight could not be retracted.";
}

// Export serializer (T046) — FR-040: versioned, human-readable, re-importable
// JSON only (clarified 2026-11-15). Pure; the download helper is browser-only.

import type { ExportFile, ParentConfiguration, Session, TransitionEvent } from "@/domain/types";

export function serializeExport(input: {
  config: ParentConfiguration | null;
  sessions: Session[];
  events: TransitionEvent[];
  exportedAt: string;
  timezone: string;
}): ExportFile {
  return {
    format: "switchsteps-export",
    version: 1,
    exportedAt: input.exportedAt,
    timezone: input.timezone,
    household: input.config,
    sessions: input.sessions,
    events: input.events,
  };
}

/** Trigger a browser download of the export (FR-040). No-ops outside a browser. */
export function downloadExport(file: ExportFile): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `switchsteps-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

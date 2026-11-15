"use client";

// Transition history (T029) — FR-014…016: neutral outcome labels only, never
// child-negative language; correction evidence is surfaced, history is not
// silently rewritten (FR-015).

import { useEffect, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import type { Session } from "@/domain/types";

const OUTCOME_TEXT: Record<string, string> = {
  completed: "✓ Completed — next activity confirmed started",
  extended_completed: "✓ Completed — next activity confirmed started (after extension)",
  cancelled: "Cancelled by parent",
  abandoned: "Ended without completion",
};

const STATE_TEXT: Record<string, string> = {
  ACTIVE: "Active",
  WARNING_DUE: "Warning period",
  SAVE_POINT_PENDING: "Waiting for save-point confirmation",
  SAVE_NOT_POSSIBLE: "Continued without saving (acknowledged)",
  PROGRESS_CONFIRMED: "Save state confirmed",
  ALTERNATIVE_SELECTION: "Choosing next activity",
};

export function HistoryScreen() {
  const { repos } = useServices();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    repos.sessions.history().then((s: Session[]) => {
      setSessions(s);
      setLoaded(true);
    });
  }, [repos]);

  return (
    <main className="page">
      <h1>Transition history</h1>
      {!loaded && <p className="muted">Loading…</p>}
      {loaded && sessions.length === 0 && <p className="muted">No transitions recorded yet.</p>}
      {sessions.map((s) => (
        <section className="card" key={s.sessionId} aria-label={`Session for ${s.activityLabel}`}>
          <p>
            <strong>{s.activityLabel}</strong> —{" "}
            {s.outcome ? OUTCOME_TEXT[s.outcome.outcome] : STATE_TEXT[s.state] ?? s.state}
          </p>
          <p className="muted">
            {new Date(s.endTimestamp).toLocaleString()}
            {s.extensionCount > 0 && ` · ${s.extensionCount} extension(s)`}
            {s.saveState === "not_possible" && " · proceeded without save (acknowledged)"}
            {s.saveState === "saved" && " · save confirmed"}
          </p>
        </section>
      ))}
      <nav aria-label="Back">
        <Link href="/" className="chip">
          Home
        </Link>
      </nav>
    </main>
  );
}

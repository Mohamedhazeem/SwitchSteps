"use client";

// Transition history (T029) — FR-014…016: neutral outcome labels only, never
// child-negative language; correction evidence is surfaced, history is not
// silently rewritten (FR-015).
//
// Slice 10: the local read is bounded — a rejected load surfaces an explicit
// error with a Retry action instead of an indefinite "Loading…".

import { useEffect, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import type { Session } from "@/domain/types";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { SkeletonCard } from "@/ui/components/ui/Skeleton";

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
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    setError(null);
    repos.sessions
      .history()
      .then((s: Session[]) => {
        if (cancelled) return;
        setSessions(s);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoaded(true); // never leave a permanent spinner
      });
    return () => {
      cancelled = true;
    };
  }, [repos, attempt]);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Transition history</PageHeader>

      <div aria-busy={!loaded} className="mt-5">
        {!loaded && (
          <p className="sr-only" role="status">
            Loading…
          </p>
        )}
        {!loaded && (
          <div className="space-y-4">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
        )}

        {loaded && error && (
          <div role="alert" className="rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5 text-sm">
            <p>Could not load transition history: {error}</p>
            <Button variant="secondary" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
              Retry
            </Button>
          </div>
        )}

        {loaded && !error && sessions.length === 0 && <p className="text-muted">No transitions recorded yet.</p>}

        {loaded &&
          !error &&
          sessions.map((s) => (
            <Card key={s.sessionId} aria-label={`Session for ${s.activityLabel}`} className="mt-4 first:mt-0">
              <p>
                <strong>{s.activityLabel}</strong> —{" "}
                {s.outcome ? OUTCOME_TEXT[s.outcome.outcome] : STATE_TEXT[s.state] ?? s.state}
              </p>
              <p className="mt-1 text-sm text-muted">
                {new Date(s.endTimestamp).toLocaleString()}
                {s.extensionCount > 0 && ` · ${s.extensionCount} extension(s)`}
                {s.saveState === "not_possible" && " · proceeded without save (acknowledged)"}
                {s.saveState === "saved" && " · save confirmed"}
              </p>
            </Card>
          ))}
      </div>

      <nav aria-label="Back" className="mt-6 flex justify-center">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold transition hover:border-primary/60"
        >
          Home
        </Link>
      </nav>
    </main>
  );
}

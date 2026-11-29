"use client";

// Transition history (T029) — FR-014…016: neutral outcome labels only, never
// child-negative language; correction evidence is surfaced, history is not
// silently rewritten (FR-015).
//
// Slice 10+: the local read is bounded — a rejected load surfaces an explicit
// error with a Retry action instead of an indefinite "Loading…". The whole
// screen is icon-led and uses one friendly surface (StateView) for every
// empty/error state.

import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  CircleSlash2,
  Clock3,
  History as HistoryIcon,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useServices } from "@/ui/AppProviders";
import type { Session } from "@/domain/types";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { SkeletonCard } from "@/ui/components/ui/Skeleton";
import { StateView } from "@/ui/components/ui/StateView";

// Exact, neutral outcome wording — pinned by the family-workflow e2e tests.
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

/** Relative, friendly phrasing instead of a raw ISO timestamp. */
function friendlyWhen(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Time not recorded";

  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const today = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  if (sameDay(date, today)) return `Today at ${time}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, yesterday)) return `Yesterday at ${time}`;
  return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })} at ${time}`;
}

/** A distinct, non-judgemental icon and soft surface per outcome family. */
function outcomePresentation(outcome?: string): { icon: ReactNode; surface: string } {
  if (outcome === "completed" || outcome === "extended_completed") {
    return { icon: <CheckCircle2 size={20} aria-hidden="true" />, surface: "bg-primary-soft text-primary-strong" };
  }
  if (outcome === "cancelled") {
    return { icon: <CircleSlash2 size={20} aria-hidden="true" />, surface: "bg-surface-soft text-muted" };
  }
  return { icon: <Clock3 size={20} aria-hidden="true" />, surface: "bg-warn-bg text-warn" };
}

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
      .catch(() => {
        if (cancelled) return;
        // Friendly copy only — raw storage errors are diagnostics, not family copy.
        setError("load_error");
        setLoaded(true); // never leave a permanent spinner
      });
    return () => {
      cancelled = true;
    };
  }, [repos, attempt]);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Transition history</PageHeader>
      <p className="mt-2 flex items-center gap-2 text-sm text-muted">
        <HistoryIcon size={16} aria-hidden="true" className="shrink-0 text-primary" />
        A quiet record of how each transition ended. Only you can see it, and it stays on this device.
      </p>

      <div aria-busy={!loaded} className="mt-5">
        {!loaded && (
          <>
            <p className="sr-only" role="status">
              Loading…
            </p>
            <div className="space-y-4">
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </div>
          </>
        )}

        {loaded && error && (
          <div role="alert" className="animate-fade-in">
            <StateView
              icon={<TriangleAlert size={22} aria-hidden="true" />}
              title="We couldn't load your history"
              description="Your records are safe on this device. Please try again."
              tone="warn"
              action={
                <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                  <RotateCcw size={16} aria-hidden="true" />
                  Retry
                </Button>
              }
            />
          </div>
        )}

        {loaded && !error && sessions.length === 0 && (
          <StateView
            icon={<HistoryIcon size={22} aria-hidden="true" />}
            title="No transitions yet"
            description="Once you finish a transition, you'll see it here. Nothing is shared or counted until then."
          />
        )}

        {loaded &&
          !error &&
          sessions.map((s) => {
            const outcome = s.outcome?.outcome;
            const presentation = outcomePresentation(outcome);
            return (
              <Card key={s.sessionId} aria-label={`Session for ${s.activityLabel}`} className="mt-4 first:mt-0">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`grid size-10 shrink-0 place-items-center rounded-xl ${presentation.surface}`}
                  >
                    {presentation.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold text-fg">{s.activityLabel}</p>
                    <p className="mt-0.5 break-words text-sm text-muted">
                      {outcome ? OUTCOME_TEXT[outcome] : STATE_TEXT[s.state] ?? s.state}
                    </p>
                  </div>
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
                  <li className="inline-flex items-center gap-1.5">
                    <CalendarDays size={14} aria-hidden="true" className="shrink-0 text-primary" />
                    {friendlyWhen(s.endTimestamp)}
                  </li>
                  {s.extensionCount > 0 && (
                    <li className="inline-flex items-center gap-1.5">
                      <Clock3 size={14} aria-hidden="true" className="shrink-0 text-primary" />
                      {s.extensionCount} extension{s.extensionCount === 1 ? "" : "s"}
                    </li>
                  )}
                  {s.saveState === "saved" && (
                    <li className="inline-flex items-center gap-1.5">
                      <ShieldCheck size={14} aria-hidden="true" className="shrink-0 text-primary" />
                      Save confirmed
                    </li>
                  )}
                  {s.saveState === "not_possible" && (
                    <li className="inline-flex items-center gap-1.5">
                      <ShieldCheck size={14} aria-hidden="true" className="shrink-0 text-primary" />
                      Continued without saving (acknowledged)
                    </li>
                  )}
                </ul>
              </Card>
            );
          })}
      </div>

      <nav aria-label="Back" className="mt-6 flex justify-center">
        <LinkButton href="/">
          <ArrowLeft size={16} aria-hidden="true" />
          Home
        </LinkButton>
      </nav>
    </main>
  );
}

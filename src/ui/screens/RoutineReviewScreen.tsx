"use client";

// Weekly routine review (T057) — FR-029…035: separate consent + explicit parent
// action + minimum-data gate (current counts shown below the gate); window
// selector 7/14/30 (default 7, clarified); AI report vs local descriptive
// summary always distinguished; failure keeps local summary + retry (EC-38).

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { computeLocalSummary, requestRoutineReview } from "@/application/requestRoutineReview";
import { DEFAULTS } from "@/config/models";
import { passesMinimumDataGate } from "@/domain/aggregation/aggregate";
import { FirebaseCloudAnalyst } from "@/adapters/ai/cloudAnalyst";
import { tryFirebaseReportRepository } from "@/adapters/cloud/reports";
import type { AggregatedSummary, RoutineReport } from "@/domain/types";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { Chip } from "@/ui/components/ui/Chip";
import { Skeleton, SkeletonCard } from "@/ui/components/ui/Skeleton";

/** Big-number stat tile for the local summary. */
function StatTile({ glyph, value, label }: { glyph: string; value: number; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface-soft/60 p-4 text-center">
      <span aria-hidden="true" className="text-xl">
        {glyph}
      </span>
      <p className="mt-1 text-3xl font-extrabold tracking-tight text-primary-strong">{value}</p>
      <p className="mt-0.5 text-xs font-semibold text-muted">{label}</p>
    </div>
  );
}

/** Icon tile for section headings. */
function SectionIcon({ glyph, gradient = false }: { glyph: string; gradient?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        gradient
          ? "grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-primary to-primary-strong text-white"
          : "grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft"
      }
    >
      {glyph}
    </span>
  );
}

/** Chevron disclosure for fine-print payload copy. */
function WhatGetsSent({ children }: { children: React.ReactNode }) {
  return (
    <details className="group mt-3 text-sm text-muted">
      <summary className="flex cursor-pointer select-none list-none items-center gap-1 font-semibold text-primary-strong [&::-webkit-details-marker]:hidden">
        What gets sent?
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="size-4 transition-transform duration-200 group-open:rotate-180"
        >
          <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <p className="mt-1 leading-relaxed">{children}</p>
    </details>
  );
}

export function RoutineReviewScreen() {
  const { repos, clock, newId } = useServices();
  const cloudReports = tryFirebaseReportRepository();
  const [windowDays, setWindowDays] = useState<(typeof DEFAULTS.reportingWindowOptions)[number]>(DEFAULTS.defaultReportingWindowDays);
  const [summary, setSummary] = useState<AggregatedSummary | null>(null);
  const [report, setReport] = useState<RoutineReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cloudNote, setCloudNote] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(async () => {
    setLoadError(null);
    try {
      setSummary(await computeLocalSummary({ repos, clock, newId, analyst: new FirebaseCloudAnalyst() }, windowDays as 7 | 14 | 30));
    } catch (err) {
      // Bounded failure: keep the screen usable, never a permanent loader.
      setSummary(null);
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, [repos, clock, newId, windowDays, reloadKey]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function request() {
    setBusy(true);
    setError(null);
    const result = await requestRoutineReview(
      { repos, clock, newId, analyst: new FirebaseCloudAnalyst(), cloudReports },
      { windowDays: windowDays as 7 | 14 | 30 },
    );
    setBusy(false);
    if (result.ok) {
      setReport(result.report);
      setCloudNote(result.cloudPersisted ? null : "The report could not be saved to your cloud account right now — it is kept locally and shown above. Retry the review to attempt cloud persistence again.");
      setSummary(await computeLocalSummary({ repos, clock, newId, analyst: new FirebaseCloudAnalyst() }, windowDays as 7 | 14 | 30));
    } else {
      setError(result.reason);
      setReport(null);
      if (result.localSummary) setSummary(result.localSummary);
    }
  }

  const consented = summary !== null; // summary load implies screen ready
  const gatePassed = summary ? passesMinimumDataGate(summary) : false;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Weekly routine review</PageHeader>

      <Card className="mt-5" aria-labelledby="window">
        <h2 id="window" className="flex items-center gap-2 text-lg font-bold">
          <SectionIcon glyph="🗓️" />
          Reporting window
        </h2>
        <label htmlFor="window-days" className="mt-3 block text-sm font-semibold">
          Look back over
        </label>
        <select
          id="window-days"
          className="field mt-1"
          value={windowDays}
          onChange={(e) => {
            setReport(null);
            setError(null);
            setWindowDays(Number(e.target.value) as 7 | 14 | 30);
          }}
        >
          {DEFAULTS.reportingWindowOptions.map((d) => (
            <option key={d} value={d}>
              Last {d} days
            </option>
          ))}
        </select>
      </Card>

      <Card className="mt-5" aria-labelledby="local-summary">
        <h2 id="local-summary" className="flex items-center gap-2 text-lg font-bold">
          <SectionIcon glyph="📊" />
          Local descriptive summary
        </h2>
        {loadError && (
          <div role="alert" className="mt-3 rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5 text-sm">
            <p>Could not calculate the local summary: {loadError}</p>
            <Button variant="secondary" className="mt-3" onClick={() => setReloadKey((n) => n + 1)}>
              Retry
            </Button>
          </div>
        )}
        {!summary && !loadError && (
          <div aria-busy="true" className="mt-3">
            <span className="sr-only" role="status">
              Loading…
            </span>
            <SkeletonCard lines={3} />
          </div>
        )}
        {summary && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <StatTile glyph="✅" value={summary.eligibleCompletedCount} label="Eligible completions" />
              <StatTile glyph="📅" value={summary.distinctActiveDays} label="Distinct days" />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {Object.entries(summary.countsByOutcome).length === 0 ? (
                <span className="text-sm text-muted">No transitions yet.</span>
              ) : (
                Object.entries(summary.countsByOutcome).map(([k, v]) => (
                  <Chip key={k}>
                    {k} · {v}
                  </Chip>
                ))
              )}
            </div>
            <p className="mt-3 text-sm text-muted">
              🗓 {summary.windowStart} → {summary.windowEnd} · {summary.timezone}
            </p>
            <p className="mt-2 text-sm text-muted">
              Calculated on this device, shown regardless of any cloud request — descriptive, not proof of cause.
            </p>
          </>
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="cloud-review">
        <h2 id="cloud-review" className="flex items-center gap-2 text-lg font-bold">
          <SectionIcon glyph="☁️" gradient />
          Cloud routine review
        </h2>
        <p className="mt-1 text-sm text-muted">Parent-triggered · aggregates only · requires cloud-analysis consent.</p>

        {!consented && !loadError && (
          <div aria-busy="true" className="mt-3">
            <span className="sr-only" role="status">
              Loading…
            </span>
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        )}
        {consented && !gatePassed && (
          <p className="mt-3 rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5 text-sm" role="status">
            Not enough observations yet for a meaningful review: {summary?.eligibleCompletedCount} eligible completed
            transitions across {summary?.distinctActiveDays} day(s). The review needs at least{" "}
            {DEFAULTS.minEligibleCompletions} completions across {DEFAULTS.minDistinctActiveDays} distinct days. This
            is a product minimum, not statistical proof — no cloud request is made below it.
          </p>
        )}
        {consented && gatePassed && (
          <div className="mt-3">
            <Button onClick={request} disabled={busy} className="w-full sm:w-auto">
              {busy ? "Analysing…" : `Request cloud review (${windowDays}-day window)`}
            </Button>
            <WhatGetsSent>
              Only aggregate counts, category summaries, the window, and sample size — never raw transition history.
            </WhatGetsSent>
          </div>
        )}

        {busy && (
          <div aria-busy="true" className="mt-4 rounded-xl border border-line bg-surface-soft p-4">
            <Skeleton className="h-5 w-48 rounded-full" />
            <div className="mt-3 space-y-2.5">
              <Skeleton className="h-4 w-full rounded-full" />
              <Skeleton className="h-4 w-5/6 rounded-full" />
              <Skeleton className="h-4 w-3/4 rounded-full" />
            </div>
          </div>
        )}

        {report && (
          <div className="animate-pop mt-4" role="status">
            <Chip>AI REPORT · Generated by the cloud model</Chip>
            {cloudNote && (
              <p className="mt-2 text-sm text-muted" role="status">
                {cloudNote}
              </p>
            )}
            <p className="mt-3">{report.summary}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {report.patterns.map((p, i) => (
                <li key={i}>
                  {p.description} <span className="text-muted">(supporting count: {p.supportingCount})</span>
                </li>
              ))}
            </ul>
            <p className="mt-2">
              <strong>Suggested experiment:</strong> {report.experiment}
            </p>
            <p className="mt-2">
              <strong>Limitations:</strong> {report.uncertaintyStatement}
            </p>
            <p className="mt-2 text-sm text-muted">
              Window: {report.windowDays} days · Sample: {report.sampleSize} eligible completions across{" "}
              {report.distinctDays} days.
            </p>
          </div>
        )}

        {error && (
          <div role="alert" className="animate-fade-up mt-4">
            <p className="rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5 text-sm">
              Cloud review unavailable right now ({error === "consent_required" ? "cloud-analysis consent is off in Settings" : "the request did not complete"}).
              The local descriptive summary above stays available — nothing is fabricated.
            </p>
            <Button variant="secondary" className="mt-3" onClick={request} disabled={busy}>
              Retry
            </Button>
          </div>
        )}
      </Card>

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

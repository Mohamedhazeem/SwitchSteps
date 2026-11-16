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
    <main className="page">
      <h1>Weekly routine review</h1>

      <section className="card" aria-labelledby="window">
        <h2 id="window">Reporting window</h2>
        <label htmlFor="window-days">Look back over</label>
        <select
          id="window-days"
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
      </section>

      <section className="card" aria-labelledby="local-summary">
        <h2 id="local-summary">Local descriptive summary (calculated on this device)</h2>
        {loadError && (
          <div role="alert" className="warning-banner">
            <p>Could not calculate the local summary: {loadError}</p>
            <button className="secondary" onClick={() => setReloadKey((n) => n + 1)}>
              Retry
            </button>
          </div>
        )}
        {summary && (
          <ul>
            <li>
              Eligible completed transitions: <strong>{summary.eligibleCompletedCount}</strong>
            </li>
            <li>
              Distinct days represented: <strong>{summary.distinctActiveDays}</strong>
            </li>
            <li>
              Outcomes:{" "}
              {Object.entries(summary.countsByOutcome)
                .map(([k, v]) => `${k}: ${v}`)
                .join(", ") || "none yet"}
            </li>
            <li>
              Window: {summary.windowStart} → {summary.windowEnd} ({summary.timezone})
            </li>
          </ul>
        )}
        <p className="muted">
          This summary is calculated locally and is shown regardless of any cloud request. It is descriptive, not
          proof of cause.
        </p>
      </section>

      <section className="card" aria-labelledby="cloud-review">
        <h2 id="cloud-review">Cloud routine review (parent-triggered, aggregates only)</h2>
        {!consented && !loadError && <p className="muted">Loading…</p>}
        {consented && !gatePassed && (
          <p className="warning-banner" role="status">
            Not enough observations yet for a meaningful review: {summary?.eligibleCompletedCount} eligible completed
            transitions across {summary?.distinctActiveDays} day(s). The review needs at least{" "}
            {DEFAULTS.minEligibleCompletions} completions across {DEFAULTS.minDistinctActiveDays} distinct days. This
            is a product minimum, not statistical proof — no cloud request is made below it.
          </p>
        )}
        {consented && gatePassed && (
          <div>
            <button onClick={request} disabled={busy}>
              {busy ? "Analysing…" : `Request cloud review (${windowDays}-day window)`}
            </button>
            <p className="muted">
              Sends only aggregate counts, category summaries, the window, and sample size — never raw transition
              history. Requires cloud-analysis consent (Settings).
            </p>
          </div>
        )}

        {report && (
          <div style={{ marginTop: "0.75rem" }} role="status">
            <span className="chip">AI REPORT · Generated by the cloud model</span>
            {cloudNote && <p className="muted" role="status">{cloudNote}</p>}
            <p>{report.summary}</p>
            <ul>
              {report.patterns.map((p, i) => (
                <li key={i}>
                  {p.description} <span className="muted">(supporting count: {p.supportingCount})</span>
                </li>
              ))}
            </ul>
            <p>
              <strong>Suggested experiment:</strong> {report.experiment}
            </p>
            <p>
              <strong>Limitations:</strong> {report.uncertaintyStatement}
            </p>
            <p className="muted">
              Window: {report.windowDays} days · Sample: {report.sampleSize} eligible completions across{" "}
              {report.distinctDays} days.
            </p>
          </div>
        )}

        {error && (
          <div role="alert" style={{ marginTop: "0.5rem" }}>
            <p className="warning-banner">
              Cloud review unavailable right now ({error === "consent_required" ? "cloud-analysis consent is off in Settings" : "the request did not complete"}).
              The local descriptive summary above stays available — nothing is fabricated.
            </p>
            <button className="secondary" onClick={request} disabled={busy}>
              Retry
            </button>
          </div>
        )}
      </section>

      <nav aria-label="Back">
        <Link href="/" className="chip">
          Home
        </Link>
      </nav>
    </main>
  );
}

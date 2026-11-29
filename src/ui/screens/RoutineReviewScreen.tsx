"use client";

// Weekly routine review (T057) — FR-029…035: separate consent + explicit parent
// action + minimum-data gate (current counts shown below the gate); window
// selector 7/14/30 (default 7, clarified); AI report vs local descriptive
// summary always distinguished; failure keeps local summary + retry (EC-38).
//
// The consent flag is read up front so the request button is only offered when
// it can actually work — no more "button appears, then fails" confusion.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCircle2,
  Cloud,
  CloudOff,
  History,
  Info,
  ListChecks,
  RotateCcw,
  Settings,
  Sparkles,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import { useServices } from "@/ui/AppProviders";
import { computeLocalSummary, requestRoutineReview } from "@/application/requestRoutineReview";
import { DEFAULTS } from "@/config/models";
import { passesMinimumDataGate } from "@/domain/aggregation/aggregate";
import { FirebaseCloudAnalyst } from "@/adapters/ai/cloudAnalyst";
import { tryFirebaseReportRepository } from "@/adapters/cloud/reports";
import type { AggregatedSummary, RoutineReport } from "@/domain/types";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { Disclosure } from "@/ui/components/ui/Disclosure";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { Chip } from "@/ui/components/ui/Chip";
import { Skeleton, SkeletonCard } from "@/ui/components/ui/Skeleton";
import { StateView } from "@/ui/components/ui/StateView";

/** Plain-language names for the stored outcome keys (never child-negative). */
const OUTCOME_LABELS: Record<string, string> = {
  completed: "Completed",
  extended_completed: "Completed after an extension",
  cancelled: "Cancelled",
  abandoned: "Ended without completion",
};

/** Big-number stat tile for the local summary. */
function StatTile({ icon, value, label }: { icon: ReactNode; value: number; label: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface-soft/60 p-4 text-center">
      <span className="mx-auto grid size-9 place-items-center rounded-xl bg-card text-primary shadow-sm" aria-hidden="true">
        {icon}
      </span>
      <p className="mt-2 text-3xl font-extrabold tracking-tight text-primary-strong">{value}</p>
      <p className="mt-0.5 text-xs font-semibold text-muted">{label}</p>
    </div>
  );
}

/** Icon tile for section headings — colour is decorative, label carries meaning. */
function SectionIcon({ icon, gradient = false }: { icon: ReactNode; gradient?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        gradient
          ? "grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-primary to-primary-strong text-white"
          : "grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong"
      }
    >
      {icon}
    </span>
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
  /** null = still loading, false = off (also the fail-closed value). */
  const [consentOn, setConsentOn] = useState<boolean | null>(null);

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

  useEffect(() => {
    let cancelled = false;
    repos.config
      .load()
      .then((config) => {
        if (!cancelled) setConsentOn(config?.cloudAnalysisConsent === true);
      })
      .catch(() => {
        if (!cancelled) setConsentOn(false); // fail closed: never offer a request we cannot honour
      });
    return () => {
      cancelled = true;
    };
  }, [repos, reloadKey]);

  async function request() {
    setBusy(true);
    setError(null);
    const result = await requestRoutineReview(
      { repos, clock, newId, analyst: new FirebaseCloudAnalyst(), cloudReports },
      { windowDays: windowDays as 7 | 14 | 30 },
    );
    setBusy(false);
    // Consent can change mid-flight — reflect the authoritative value immediately.
    try {
      const config = await repos.config.load();
      setConsentOn(config?.cloudAnalysisConsent === true);
    } catch {
      setConsentOn(false);
    }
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

  const ready = summary !== null && consentOn !== null;
  const gatePassed = summary ? passesMinimumDataGate(summary) : false;
  const counts = summary ? Object.entries(summary.countsByOutcome) : [];
  const countSentence = `You have ${summary?.eligibleCompletedCount ?? 0} eligible completed transitions across ${summary?.distinctActiveDays ?? 0} ${summary?.distinctActiveDays === 1 ? "day" : "days"}.`;
  const thresholdSentence = `A review needs at least ${DEFAULTS.minEligibleCompletions} completions across ${DEFAULTS.minDistinctActiveDays} days. This is a product minimum, not a judgement.`;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Weekly routine review</PageHeader>
      <p className="mt-2 flex items-center gap-2 text-sm text-muted">
        <ChartNoAxesCombined size={16} aria-hidden="true" className="shrink-0 text-primary" />
        A gentle look at how transitions have gone. This summary is always calculated here, on your device.
      </p>

      <Card className="mt-5" aria-labelledby="window">
        <h2 id="window" className="flex items-center gap-2 text-lg font-bold">
          <SectionIcon icon={<CalendarDays size={18} aria-hidden="true" />} />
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
          <SectionIcon icon={<ChartNoAxesCombined size={18} aria-hidden="true" />} gradient />
          Local descriptive summary
        </h2>

        {loadError && (
          <div role="alert" className="animate-fade-in mt-3">
            <StateView
              icon={<TriangleAlert size={22} aria-hidden="true" />}
              title="We couldn't calculate your summary"
              description="Nothing was lost — your local records are still here. Please try again."
              tone="warn"
              action={
                <Button variant="secondary" onClick={() => setReloadKey((n) => n + 1)}>
                  <RotateCcw size={16} aria-hidden="true" />
                  Retry
                </Button>
              }
            />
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
              <StatTile
                icon={<CheckCircle2 size={18} aria-hidden="true" />}
                value={summary.eligibleCompletedCount}
                label="Completed transitions"
              />
              <StatTile
                icon={<CalendarCheck2 size={18} aria-hidden="true" />}
                value={summary.distinctActiveDays}
                label="Days with activity"
              />
            </div>
            {counts.length === 0 ? (
              <StateView
                className="mt-4"
                icon={<History size={22} aria-hidden="true" />}
                title="No transitions yet"
                description="Finish a transition and its outcome will appear here. Nothing leaves this device."
              />
            ) : (
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Outcomes seen">
                {counts.map(([key, value]) => (
                  <li key={key}>
                    <Chip>
                      {OUTCOME_LABELS[key] ?? key} · {value}
                    </Chip>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
              <CalendarDays size={15} aria-hidden="true" className="shrink-0 text-primary" />
              Covering the last {summary.windowDays} days, in your local time.
            </p>
            <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
              <Info size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              Counted on this device and shown whether or not you ask for a cloud review. Counts are descriptive, not proof
              of cause.
            </p>
          </>
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="cloud-review">
        <h2 id="cloud-review" className="flex items-center gap-2 text-lg font-bold">
          <SectionIcon icon={<Cloud size={18} aria-hidden="true" />} gradient />
          Cloud routine review
        </h2>
        <p className="mt-1 text-sm text-muted">
          An optional, parent-only review. It uses counts and summaries — never your raw transition history.
        </p>

        {!ready && !loadError && (
          <div aria-busy="true" className="mt-3">
            <span className="sr-only" role="status">
              Loading…
            </span>
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
          </div>
        )}

        {/* Consent off: explain it up front instead of offering a request that
            would be rejected. No cloud request is made from this state. */}
        {consentOn === false && (
          <StateView
            className="mt-3"
            icon={<CloudOff size={22} aria-hidden="true" />}
            title="Cloud review is off"
            description={`Nothing about your routine has left this device. You can switch it on in Settings whenever you like — it's a separate choice from other cloud features.${ready && !gatePassed ? ` ${countSentence}` : ""}`}
            action={
              <LinkButton href="/settings">
                <Settings size={16} aria-hidden="true" />
                Turn on in Settings
              </LinkButton>
            }
          />
        )}

        {/* Below the gate: honest counts, no request button, no model call. */}
        {consentOn === true && ready && !gatePassed && (
          <div role="status" className="animate-fade-in mt-3">
            <StateView
              icon={<ChartNoAxesCombined size={22} aria-hidden="true" />}
              title="Not enough observations yet"
              description={`${countSentence} ${thresholdSentence} No cloud request is made below this minimum.`}
            />
          </div>
        )}

        {consentOn === true && ready && gatePassed && !report && !error && (
          <div className="mt-3">
            <Button onClick={request} disabled={busy} className="w-full sm:w-auto">
              <Sparkles size={16} aria-hidden="true" />
              {busy ? "Analysing…" : `Request cloud review (${windowDays}-day window)`}
            </Button>
            <Disclosure title="What gets sent?" className="mt-3">
              Only aggregate counts, category summaries, the window, and sample size — never raw transition history.
            </Disclosure>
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
          <div className="animate-pop mt-4 space-y-3" role="status">
            <div className="flex flex-wrap items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-cloud-bg text-cloud" aria-hidden="true">
                <Sparkles size={16} aria-hidden="true" />
              </span>
              <Chip>AI REPORT · Generated by the cloud model</Chip>
            </div>
            {cloudNote && (
              <p className="flex items-start gap-1.5 text-sm text-muted" role="status">
                <Info size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                {cloudNote}
              </p>
            )}
            <p className="leading-relaxed">{report.summary}</p>
            {report.patterns.length > 0 && (
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold text-primary-strong">
                  <ListChecks size={16} aria-hidden="true" />
                  What stood out
                </p>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {report.patterns.map((pattern, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                      <span className="min-w-0">
                        {pattern.description}{" "}
                        <span className="text-muted">(supporting count: {pattern.supportingCount})</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="rounded-xl border border-line bg-surface-soft p-3">
              <p className="flex items-center gap-2 font-semibold">
                <TrendingUp size={16} aria-hidden="true" className="shrink-0 text-primary" />
                Suggested experiment:
              </p>
              <p className="mt-1 text-sm">{report.experiment}</p>
            </div>
            <p className="text-sm">
              <strong>Limitations:</strong> {report.uncertaintyStatement}
            </p>
            <p className="flex items-start gap-1.5 text-sm text-muted">
              <CalendarDays size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              Window: {report.windowDays} days · Sample: {report.sampleSize} eligible completions across{" "}
              {report.distinctDays} days.
            </p>
          </div>
        )}

        {error && consentOn === true && (
          <div role="alert" className="animate-fade-up mt-4">
            <StateView
              icon={<TriangleAlert size={22} aria-hidden="true" />}
              tone="warn"
              title="Cloud review unavailable right now"
              description="The request did not complete. Your local summary above is still here — nothing was invented. You can try again."
              action={
                <Button variant="secondary" onClick={request} disabled={busy}>
                  <RotateCcw size={16} aria-hidden="true" />
                  Retry
                </Button>
              }
            />
          </div>
        )}
      </Card>

      <nav aria-label="Back" className="mt-6 flex justify-center">
        <LinkButton href="/">
          <ArrowLeft size={16} aria-hidden="true" />
          Home
        </LinkButton>
      </nav>
    </main>
  );
}

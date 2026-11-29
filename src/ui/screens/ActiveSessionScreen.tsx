"use client";

// Active session screen (T027) — countdown from the persisted end timestamp
// recomputed on visibility/focus/reload (FR-008); warning state at threshold
// opens the save-point step immediately while the countdown continues (clarified
// 2026-11-15); bounded extension (FR-010); cancel (FR-014); works with
// notifications denied (FR-017); clock anomalies ask the parent (FR-018, EC-17).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Ban,
  CircleAlert,
  CircleCheck,
  Clock3,
  History,
  Home,
  Lightbulb,
  ListChecks,
  Sparkles,
  Timer,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import { useServices } from "@/ui/AppProviders";
import { generateTransitionPlan } from "@/application/generateTransitionPlan";
import { dispatchTransition, shouldTransitionToWarning, type WorkflowEventWithoutAt } from "@/application/sessionLifecycle";
import { detectClockAnomaly } from "@/domain/time/countdown";
import { formatCountdown, computeRemainingMs } from "@/domain/time/countdown";
import type { Activity, Difficulty, Session, TransitionPlanResult } from "@/domain/types";
import { readinessActionFor } from "@/ui/readiness";
import { PlatformNotice } from "@/ui/components/PlatformNotice";
import { TransitionSuggestion } from "@/ui/components/TransitionSuggestion";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { Skeleton } from "@/ui/components/ui/Skeleton";
import { StateView } from "@/ui/components/ui/StateView";
import { probeLocalModelAvailability } from "@/adapters/platform/availability";
import { SavePointScreen } from "./SavePointScreen";
import { AlternativeSelectionScreen } from "./AlternativeSelectionScreen";

// FR-020: one-tap difficulty is a generation-time input only — never workflow
// state, never a cloud request in itself. Labels are text (not colour-only).
const DIFFICULTY_OPTIONS: ReadonlyArray<{ value: Difficulty; label: string }> = [
  { value: "smooth", label: "Smooth" },
  { value: "bumpy", label: "Bumpy" },
  { value: "unknown", label: "Unknown" },
];

const STEP_LABELS = ["Countdown", "Save check", "What's next", "Done"] as const;

/** A calm, non-interactive "where are we" line — derived from workflow state only. */
function stepFor(session: Session | null): number {
  if (!session) return 1;
  if (session.outcome) return 4;
  if (session.state === "SAVE_POINT_PENDING") return 2;
  if (session.state === "ALTERNATIVE_SELECTION") return 3;
  return 1;
}

export function ActiveSessionScreen() {
  const { repos, clock, plannerFor, templatePlanner, newId } = useServices();
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [config, setConfig] = useState<Awaited<ReturnType<typeof repos.config.load>>>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clockAnomaly, setClockAnomaly] = useState(false);
  const [planResult, setPlanResult] = useState<TransitionPlanResult | null>(null);
  const [generating, setGenerating] = useState(false);
  // FR-020: the parent/child picks difficulty at generation time; default unknown.
  // session.difficulty is retained for compatibility with persisted sessions;
  // the value actually sent to generation is selected here, not read from it.
  const [difficulty, setDifficulty] = useState<Difficulty>("unknown");
  // FR-007: the approved choice set is frozen on entry to a selection step so a
  // config refresh (visibility/focus) cannot invalidate a displayed choice mid-step.
  const [frozenApproved, setFrozenApproved] = useState<Activity[] | null>(null);
  // Slice 6: readiness states for the session flow (non-blocking; dismissable).
  const [readiness, setReadiness] = useState<import("@/domain/types").ReadinessState | null>(null);
  const [preparing, setPreparing] = useState<number | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const tickRef = useRef<number | null>(null);
  const prevStateRef = useRef<string | null>(null);
  const selectionStepRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const active = await repos.sessions.active();
      setSession(active);
      setConfig(await repos.config.load());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoaded(true);
    }
  }, [repos]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Countdown tick: pure recompute from persisted end timestamp (FR-008).
  useEffect(() => {
    if (!session) return;
    const update = () => setRemainingMs(computeRemainingMs(session.endTimestamp, clock.now()));
    update();
    tickRef.current = window.setInterval(update, 1000);
    return () => {
      if (tickRef.current !== null) window.clearInterval(tickRef.current);
    };
  }, [session, clock]);

  // Recompute on visibility/focus (FR-008) and detect clock anomalies (FR-018).
  useEffect(() => {
    const onReturn = () => {
      setRemainingMs((prev) => prev); // tick effect recomputes on session change; trigger a refresh
      refresh();
    };
    const onVis = () => document.visibilityState === "visible" && onReturn();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onReturn);
    };
  }, [refresh]);

  useEffect(() => {
    if (session && config) {
      setClockAnomaly(
        detectClockAnomaly({ now: clock.now(), endTimestamp: session.endTimestamp, plannedDurationMinutes: session.plannedDurationMinutes }),
      );
    }
  }, [session, config, clock, remainingMs]);

  // T073 (FR-048): after each state advance, move focus to the next actionable control.
  useEffect(() => {
    const key = session ? `${session.state}:${session.saveState}` : null;
    if (key && prevStateRef.current !== null && key !== prevStateRef.current) {
      const el = document.querySelector<HTMLElement>("[data-primary-action]");
      el?.focus();
    }
    prevStateRef.current = key;
  }, [session?.state, session?.saveState, session]);

  // FR-007: capture the approved alternatives once per selection step. A config
  // refresh while the step is displayed must not change the visible choices;
  // leaving the step resets the guard so the next step sees the updated list.
  useEffect(() => {
    if (session?.state !== "ALTERNATIVE_SELECTION") {
      selectionStepRef.current = null;
      return;
    }
    if (!config || selectionStepRef.current === session.sessionId) return;
    selectionStepRef.current = session.sessionId;
    setFrozenApproved(config.approvedAlternatives);
  }, [session?.state, session?.sessionId, config]);

  // Threshold-crossing trigger (FR-009 + clarified rule): fire WARNING_DUE once.
  useEffect(() => {
    if (!session || !config || busy) return;
    if (shouldTransitionToWarning(session, config.warningThresholdMinutes, clock.now())) {
      setBusy(true);
      dispatchTransition(deps(), { sessionId: session.sessionId, action: { type: "WARNING_DUE" }, idempotencyKey: `warning:${session.sessionId}` })
        .then((r) => {
          if (r.ok) setSession(r.session);
          else if (!r.duplicate) setError(r.reason);
        })
        .finally(() => setBusy(false));
    }
    function deps() {
      return { repos, clock, newId };
    }
  }, [session, config, clock, busy, repos, newId]);

  const act = useCallback(
    async (action: WorkflowEventWithoutAt) => {
      if (!session) return;
      setBusy(true);
      setError(null);
      const r = await dispatchTransition({ repos, clock, newId }, {
        sessionId: session.sessionId,
        action,
        idempotencyKey: `${action.type}:${newId()}`,
      });
      setBusy(false);
      if (r.ok) {
        setSession(r.session);
        // Slice 10: a generated suggestion belongs to the selection step. Only
        // discard it when the session actually leaves ALTERNATIVE_SELECTION;
        // otherwise a concurrent ALTERNATIVE_SELECTED dispatch (e.g. the
        // single-alternative auto-select) could wipe a just-generated template
        // after the user clicked "Use template instead".
        if (r.session.state !== "ALTERNATIVE_SELECTION") setPlanResult(null);
      } else if (!r.duplicate) {
        setError(r.reason);
      } else {
        setSession((prev) => prev);
      }
    },
    [session, repos, clock, newId],
  );

  // Probe readiness when the transition step is reached (same options as generation).
  useEffect(() => {
    if (session?.state !== "ALTERNATIVE_SELECTION") return;
    probeLocalModelAvailability().then(setReadiness);
  }, [session?.state]);

  async function prepareLocalModel() {
    setPreparing(0);
    try {
      const planner = plannerFor(consentMode());
      await planner.prepare((p) => setPreparing(Math.round(p * 100)));
      setPreparing(100);
      setReadiness("available");
    } catch {
      // Download interrupted/failed — honest error; templates remain available (EC-06).
      setReadiness("unknown");
    } finally {
      window.setTimeout(() => setPreparing(null), 1500);
    }
  }

  function consentMode(): "PREFER_ON_DEVICE" | "ONLY_ON_DEVICE" {
    return config?.cloudFallbackConsent === true ? "PREFER_ON_DEVICE" : "ONLY_ON_DEVICE";
  }

  async function generatePlan(useTemplateInstead = false) {
    if (!session || !config) return;
    setGenerating(true);
    setPlanResult(null);
    if (useTemplateInstead) {
      // FR-025: the deterministic template is available immediately.
      const result = await templatePlanner.generatePlan({
        difficulty,
        progressState: session.saveState === "saved" ? "saved" : session.saveState === "not_applicable" ? "not_applicable" : "needs_save_point",
        minutesRemaining: Math.max(0, Math.ceil(remainingMs / 60000)),
        currentActivity: { id: session.activityId, label: session.activityLabel },
        allowedNextActivities: config.approvedAlternatives,
        tone: config.tone,
      });
      setPlanResult(result);
      setGenerating(false);
      return;
    }
    try {
      const stateAtRequest = `${session.state}:${session.selectedAlternativeId ?? ""}`;
      const result = await generateTransitionPlan(
        {
          plannerFor,
          templatePlanner,
          isStale: () => `${session.state}:${session.selectedAlternativeId ?? ""}` !== stateAtRequest,
        },
        {
          request: {
            ageBand: config.optionalAgeBand,
            difficulty,
            progressState: session.saveState === "saved" ? "saved" : session.saveState === "not_applicable" ? "not_applicable" : "needs_save_point",
            minutesRemaining: Math.max(0, Math.ceil(remainingMs / 60000)),
            currentActivity: {
              id: session.activityId,
              label: session.activityLabel,
              category:
                [...config.activityCatalog, ...config.approvedAlternatives].find((a) => a.id === session.activityId)
                  ?.category ?? undefined,
            },
            allowedNextActivities: config.approvedAlternatives,
            tone: config.tone,
          },
          cloudFallbackConsent: config.cloudFallbackConsent,
        },
      );
      setPlanResult(result);
    } finally {
      setGenerating(false);
    }
  }

  const extensionRemaining = useMemo(() => {
    if (!config) return 0;
    return config.extensionPolicy.maxCount - (session?.extensionCount ?? 0);
  }, [config, session]);

  // Icon-led loading state — never a permanent blank screen, never a fake session.
  if (!loaded) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
        <PageHeader>Session</PageHeader>
        <div className="animate-fade-up mt-5" aria-busy="true">
          <span role="status" className="sr-only">
            Loading your session…
          </span>
          <div className="rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-6">
            <Skeleton className="h-5 w-1/3 rounded-full" />
            <Skeleton className="mt-5 h-16 w-full rounded-xl" />
            <Skeleton className="mt-3 h-4 w-2/3 rounded-full" />
          </div>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
        <PageHeader>Session</PageHeader>
        <PlatformNotice />
        <StateView
          className="mt-6"
          icon={<Timer size={26} aria-hidden="true" />}
          title="No active session"
          description="Start one from home whenever your family is ready."
          action={
            <LinkButton href="/">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to home
            </LinkButton>
          }
        />
      </main>
    );
  }

  const terminal = session.outcome;
  const overtime = remainingMs <= 0;
  const step = stepFor(session);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader className="break-words">Session — {session.activityLabel}</PageHeader>
      <PlatformNotice />

      {/* Plain progress line: families always know which step they are on. */}
      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ListChecks size={15} aria-hidden="true" className="text-primary" />
            {step} of {STEP_LABELS.length}
          </span>
          <span>{STEP_LABELS[step - 1]}</span>
        </div>
        <div className="mt-1.5 flex gap-1.5" aria-hidden="true">
          {STEP_LABELS.map((label, i) => (
            <span
              key={label}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < step ? "bg-primary" : "bg-line"}`}
            />
          ))}
        </div>
      </div>

      {clockAnomaly && (
        <div role="alert" className="animate-fade-up mt-4 rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5">
          <p className="flex items-start gap-2 text-sm font-semibold">
            <CircleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
            This session&apos;s timing looks unusual (clock change or long pause). How should it be recorded?
          </p>
          <div className="btn-row mt-3">
            <Button onClick={() => setClockAnomaly(false)}>Continue as-is</Button>
            <Button variant="secondary" onClick={() => act({ type: "SESSION_CANCELLED" })}>
              <XCircle size={16} aria-hidden="true" />
              Cancel session
            </Button>
          </div>
        </div>
      )}

      {!terminal && (
        <Card
          aria-label="Countdown"
          className={`mt-5 text-center ${overtime ? "border-warn bg-warn-bg/50" : "bg-linear-to-br from-card to-primary-soft/25"}`}
        >
          <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted uppercase">
            <Timer size={15} aria-hidden="true" className="text-primary" />
            Countdown
          </p>
          <p
            className={`countdown-digits mt-2 text-6xl font-extrabold tracking-tight sm:text-7xl ${overtime ? "text-warn animate-pulse-soft" : "text-primary-strong"}`}
            role="timer"
            aria-live="off"
          >
            {formatCountdown(remainingMs)}
          </p>
          <p className="mt-1 text-sm text-muted">
            {overtime
              ? "Time is up — this is a reminder, not a device limit."
              : `About ${Math.max(0, Math.ceil(remainingMs / 60000))} min remaining`}
          </p>
          {overtime && (
            <div
              role="alertdialog"
              aria-label="Session ended without completion"
              className="mt-4 rounded-xl border border-warn/40 bg-card/70 p-4 text-left"
            >
              <p className="flex items-start gap-2 text-sm">
                <CircleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
                <span>
                  This session ended without a confirmed transition. We&apos;ll record it as “ended without completion” —
                  never as a success, and never as a failure of the child.
                </span>
              </p>
              <div className="btn-row mt-3">
                <Button variant="secondary" data-primary-action onClick={() => act({ type: "SESSION_ABANDONED" })} disabled={busy}>
                  <Ban size={16} aria-hidden="true" />
                  End without completing
                </Button>
                <Button variant="secondary" onClick={() => act({ type: "SESSION_CANCELLED" })} disabled={busy}>
                  <XCircle size={16} aria-hidden="true" />
                  Cancel session
                </Button>
              </div>
            </div>
          )}
          {session.state === "ACTIVE" && config && remainingMs <= config.warningThresholdMinutes * 60000 && (
            <p
              className="animate-fade-in mt-4 flex items-center justify-center gap-2 rounded-xl bg-warn-bg px-3 py-2 text-sm font-semibold text-warn"
              role="status"
            >
              <TriangleAlert size={17} aria-hidden="true" className="shrink-0" />
              Almost time — let&apos;s check whether anything needs saving.
            </p>
          )}
        </Card>
      )}

      {session.state === "ACTIVE" && !terminal && (
        <Card aria-label="Session controls" className="mt-5">
          <p className="flex items-center gap-2 text-sm text-muted">
            <Clock3 size={16} aria-hidden="true" className="text-primary" />
            Extra time used: {session.extensionCount} of {config?.extensionPolicy.maxCount ?? 2}
          </p>
          <div className="btn-row mt-3">
            <Button
              variant="secondary"
              onClick={() => config && act({ type: "EXTENSION_REQUESTED", minutes: config.extensionPolicy.maxMinutesEach })}
              disabled={busy || extensionRemaining <= 0}
            >
              <Clock3 size={16} aria-hidden="true" />
              {extensionRemaining > 0 ? `Extend +${config?.extensionPolicy.maxMinutesEach} min` : "Extension limit reached"}
            </Button>
            <Button variant="secondary" onClick={() => act({ type: "SESSION_CANCELLED" })} disabled={busy}>
              <XCircle size={16} aria-hidden="true" />
              Cancel session
            </Button>
          </div>
        </Card>
      )}

      {(session.state === "SAVE_POINT_PENDING" || (session.state === "ACTIVE" && clockAnomaly)) && !terminal && (
        <SavePointScreen
          activityLabel={session.activityLabel}
          onConfirm={(state) => act({ type: "SAVE_CONFIRMED", state })}
          onAcknowledgeNotPossible={() => act({ type: "SAVE_NOT_POSSIBLE_ACK" })}
        />
      )}

      {session.state === "ALTERNATIVE_SELECTION" && !terminal && (
        <>
          <AlternativeSelectionScreen
            approved={frozenApproved ?? []}
            selectedId={session.selectedAlternativeId}
            onSelect={(activityId) => act({ type: "ALTERNATIVE_SELECTED", activityId })}
            onComplete={() => act({ type: "TRANSITION_COMPLETED" })}
            completing={busy}
          />
          <Card className="mt-5" aria-labelledby="transition-card">
            <h2 id="transition-card" className="flex items-center gap-2 text-lg font-bold">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary" aria-hidden="true">
                <Sparkles size={17} />
              </span>
              Transition suggestion
            </h2>
            {readiness && readinessActionFor(readiness) !== "ready" && !bannerDismissed && (
              <div className="mt-3 rounded-xl border border-line bg-surface-soft p-4" role="status" aria-label="Local AI readiness">
                {readinessActionFor(readiness) === "prepare" && (
                  <>
                    <p className="text-sm text-muted">
                      A local helper can be downloaded so suggestions stay on this device.
                    </p>
                    <div className="btn-row mt-3">
                      <Button variant="secondary" data-primary-action2 onClick={prepareLocalModel} disabled={preparing !== null}>
                        {preparing === null ? "Prepare local AI" : `Preparing… ${preparing}%`}
                      </Button>
                      <Button variant="secondary" onClick={() => setBannerDismissed(true)}>
                        Dismiss (use templates)
                      </Button>
                    </div>
                  </>
                )}
                {readinessActionFor(readiness) === "downloading" && (
                  <p className="text-sm text-muted">
                    Local AI is downloading ({preparing ?? 0}%). You can dismiss this and use a template right away —
                    the transition never waits on the download.
                  </p>
                )}
                {readinessActionFor(readiness) === "template" && (
                  <p className="text-sm text-muted">
                    Local AI is unavailable on this device, so suggestions use the deterministic template. Nothing is
                    claimed about local execution.
                  </p>
                )}
                {preparing !== null && readinessActionFor(readiness) === "prepare" && (
                  <p className="mt-2 text-sm text-muted" role="status" aria-live="polite">
                    Download progress: {preparing}% — abandoning this never affects the session.
                  </p>
                )}
              </div>
            )}
            <div role="group" aria-label="Transition difficulty" className="mt-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Lightbulb size={16} aria-hidden="true" className="text-primary" />
                How did this transition feel?
              </p>
              <p className="mt-1 text-xs text-muted">
                Optional — this only changes the wording of the suggestion.
              </p>
              <div className="btn-row mt-2">
                {DIFFICULTY_OPTIONS.map((option) => (
                  <Button
                    key={option.value}
                    variant={difficulty === option.value ? "primary" : "secondary"}
                    aria-pressed={difficulty === option.value}
                    onClick={() => {
                      setDifficulty(option.value);
                      // A plan generated for a different difficulty must not be shown as current.
                      setPlanResult(null);
                    }}
                    disabled={generating}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="btn-row mt-3">
              <Button variant="secondary" onClick={() => generatePlan()} disabled={generating}>
                <Sparkles size={16} aria-hidden="true" />
                {generating ? "Generating…" : "Show transition suggestion"}
              </Button>
              <Button variant="secondary" onClick={() => generatePlan(true)} disabled={generating}>
                <ListChecks size={16} aria-hidden="true" />
                Use template instead
              </Button>
            </div>
            {generating && (
              <div className="animate-fade-in mt-4 rounded-xl border border-line bg-surface-soft p-4" aria-busy="true">
                <p role="status" className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted">
                  <Sparkles size={15} aria-hidden="true" className="animate-pulse-soft" />
                  Writing a suggestion…
                </p>
                <Skeleton className="h-5 w-40 rounded-full" />
                <div className="mt-3 space-y-2.5">
                  <Skeleton className="h-4 w-full rounded-full" />
                  <Skeleton className="h-4 w-5/6 rounded-full" />
                  <Skeleton className="h-4 w-2/3 rounded-full" />
                </div>
              </div>
            )}
            {planResult && <TransitionSuggestion result={planResult} />}
          </Card>
        </>
      )}

      {terminal && (
        <Card aria-label="Outcome" role="status" className="animate-pop mt-5 text-center sm:text-left">
          <span
            aria-hidden="true"
            className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary sm:mx-0"
          >
            {terminal.outcome === "completed" || terminal.outcome === "extended_completed" ? (
              <CircleCheck size={26} />
            ) : (
              <Ban size={26} />
            )}
          </span>
          <h2 className="text-lg font-bold">
            {terminal.outcome === "completed" && "✓ Transition completed"}
            {terminal.outcome === "extended_completed" && "✓ Transition completed (after extension)"}
            {terminal.outcome === "cancelled" && "Session cancelled"}
            {terminal.outcome === "abandoned" && "Session ended without completion"}
          </h2>
          <p className="mt-2 text-sm text-muted">Saved on this device. You can see it in your history.</p>
          <div className="btn-row mt-4">
            <LinkButton href="/history">
              <History size={16} aria-hidden="true" />
              View transition history
            </LinkButton>
            <LinkButton href="/">
              <Home size={16} aria-hidden="true" />
              Home
            </LinkButton>
          </div>
        </Card>
      )}

      {error && (
        <div role="alert" className="animate-fade-up mt-4">
          <StateView
            tone="danger"
            icon={<CircleAlert size={24} aria-hidden="true" />}
            title="That didn't go through"
            description={error}
          />
        </div>
      )}
    </main>
  );
}

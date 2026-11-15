"use client";

// Active session screen (T027) — countdown from the persisted end timestamp
// recomputed on visibility/focus/reload (FR-008); warning state at threshold
// opens the save-point step immediately while the countdown continues (clarified
// 2026-11-15); bounded extension (FR-010); cancel (FR-014); works with
// notifications denied (FR-017); clock anomalies ask the parent (FR-018, EC-17).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { generateTransitionPlan } from "@/application/generateTransitionPlan";
import { dispatchTransition, shouldTransitionToWarning, type WorkflowEventWithoutAt } from "@/application/sessionLifecycle";
import { detectClockAnomaly } from "@/domain/time/countdown";
import { formatCountdown, computeRemainingMs } from "@/domain/time/countdown";
import type { Session, TransitionPlanResult } from "@/domain/types";
import { provenanceLabel } from "@/ui/provenance";
import { readinessActionFor } from "@/ui/readiness";
import { probeLocalModelAvailability } from "@/adapters/platform/availability";
import { SavePointScreen } from "./SavePointScreen";
import { AlternativeSelectionScreen } from "./AlternativeSelectionScreen";

export function ActiveSessionScreen() {
  const { repos, clock, plannerFor, templatePlanner, newId } = useServices();
  const [session, setSession] = useState<Session | null>(null);
  const [config, setConfig] = useState<Awaited<ReturnType<typeof repos.config.load>>>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clockAnomaly, setClockAnomaly] = useState(false);
  const [planResult, setPlanResult] = useState<TransitionPlanResult | null>(null);
  const [generating, setGenerating] = useState(false);
  // Slice 6: readiness states for the session flow (non-blocking; dismissable).
  const [readiness, setReadiness] = useState<import("@/domain/types").ReadinessState | null>(null);
  const [preparing, setPreparing] = useState<number | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const tickRef = useRef<number | null>(null);
  const prevStateRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    const active = await repos.sessions.active();
    setSession(active);
    setConfig(await repos.config.load());
  }, [repos]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Countdown tick: pure recompute from persisted endTimestamp (FR-008).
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
        setPlanResult(null);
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
        difficulty: session.difficulty,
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
            difficulty: session.difficulty,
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

  if (!session) {
    return (
      <main className="page">
        <h1>Session</h1>
        <p className="muted">No active session.</p>
        <Link href="/" className="chip">
          Back to home
        </Link>
      </main>
    );
  }

  const terminal = session.outcome;
  const configApproved = config?.approvedAlternatives ?? [];

  return (
    <main className="page">
      <h1>Session — {session.activityLabel}</h1>

      {clockAnomaly && (
        <section className="warning-banner" role="alert">
          <p>
            ⚠ This session&apos;s timing looks unusual (clock change or long pause). How should it be recorded?
          </p>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button onClick={() => setClockAnomaly(false)}>Continue as-is</button>
            <button className="secondary" onClick={() => act({ type: "SESSION_CANCELLED" })}>
              Cancel session
            </button>
          </div>
        </section>
      )}

      {!terminal && (
        <section className="card" aria-label="Countdown">
          <p className="countdown" role="timer" aria-live="off">
            {formatCountdown(remainingMs)}
          </p>
          <p className="muted">
            {remainingMs <= 0
              ? "Time is up — the countdown continues below; reminders are not device enforcement."
              : `About ${Math.max(0, Math.ceil(remainingMs / 60000))} min remaining`}
          </p>
          {remainingMs <= 0 && (
            <div role="alertdialog" aria-label="Session ended without completion" style={{ marginTop: "0.5rem" }}>
              <p>
                This session ended without a confirmed transition. Record it honestly: it will be shown as
                “ended without completion”, never counted as a success and never as a failure of the child.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                <button className="secondary" data-primary-action onClick={() => act({ type: "SESSION_ABANDONED" })} disabled={busy}>
                  End without completing
                </button>
                <button className="secondary" onClick={() => act({ type: "SESSION_CANCELLED" })} disabled={busy}>
                  Cancel session
                </button>
              </div>
            </div>
          )}
          {session.state === "ACTIVE" && config && remainingMs <= config.warningThresholdMinutes * 60000 && (
            <p className="warning-banner status" role="status">
              ⚠ WARNING PERIOD — save-point step is starting (text + icon, never colour-only)
            </p>
          )}
        </section>
      )}

      {session.state === "ACTIVE" && !terminal && (
        <section className="card" aria-label="Session controls">
          <p className="muted">Extensions used: {session.extensionCount}/{config?.extensionPolicy.maxCount ?? 2}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button
              className="secondary"
              onClick={() => config && act({ type: "EXTENSION_REQUESTED", minutes: config.extensionPolicy.maxMinutesEach })}
              disabled={busy || extensionRemaining <= 0}
            >
              {extensionRemaining > 0 ? `Extend +${config?.extensionPolicy.maxMinutesEach} min` : "Extension limit reached"}
            </button>
            <button className="secondary" onClick={() => act({ type: "SESSION_CANCELLED" })} disabled={busy}>
              Cancel session
            </button>
          </div>
        </section>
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
            approved={configApproved}
            selectedId={session.selectedAlternativeId}
            onSelect={(activityId) => act({ type: "ALTERNATIVE_SELECTED", activityId })}
            onComplete={() => act({ type: "TRANSITION_COMPLETED" })}
            completing={busy}
          />
          <section className="card" aria-labelledby="transition-card">
            <h2 id="transition-card">Transition suggestion</h2>
            {readiness && readinessActionFor(readiness) !== "ready" && !bannerDismissed && (
              <div className="card" role="status" aria-label="Local AI readiness" style={{ background: "var(--surface)" }}>
                {readinessActionFor(readiness) === "prepare" && (
                  <>
                    <p className="muted">The local AI can be downloaded to answer on this device.</p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                      <button className="secondary" data-primary-action2 onClick={prepareLocalModel} disabled={preparing !== null}>
                        {preparing === null ? "Prepare local AI" : `Preparing… ${preparing}%`}
                      </button>
                      <button className="secondary" onClick={() => setBannerDismissed(true)}>
                        Dismiss (use templates)
                      </button>
                    </div>
                  </>
                )}
                {readinessActionFor(readiness) === "downloading" && (
                  <p className="muted">
                    Local AI is downloading ({preparing ?? 0}%). You can dismiss this and use a template right away —
                    the transition never waits on the download.
                  </p>
                )}
                {readinessActionFor(readiness) === "template" && (
                  <p className="muted">
                    Local AI is unavailable on this device, so suggestions use the deterministic template. Nothing is
                    claimed about local execution.
                  </p>
                )}
                {preparing !== null && readinessActionFor(readiness) === "prepare" && (
                  <p className="muted" role="status" aria-live="polite">
                    Download progress: {preparing}% — abandoning this never affects the session.
                  </p>
                )}
              </div>
            )}
            <button className="secondary" onClick={() => generatePlan()} disabled={generating}>
              {generating ? "Generating…" : "Show transition suggestion"}
            </button>
            <button className="secondary" onClick={() => generatePlan(true)} disabled={generating}>
              Use template instead
            </button>
            {planResult && (
              <div style={{ marginTop: "0.5rem" }}>
                <span className="chip">{provenanceLabel(planResult.provenance)}</span>
                <p>
                  <strong>For the child:</strong> {planResult.plan.childLine}
                </p>
                <p>
                  <strong>For the parent:</strong> {planResult.plan.parentLine}
                </p>
                <p>
                  <strong>Save cue:</strong> {planResult.plan.saveCue}
                </p>
                <p className="muted">Suggestions never change the session — you stay in control of every step.</p>
              </div>
            )}
          </section>
        </>
      )}

      {terminal && (
        <section className="card" aria-label="Outcome" role="status">
          <h2>
            {terminal.outcome === "completed" && "✓ Transition completed"}
            {terminal.outcome === "extended_completed" && "✓ Transition completed (after extension)"}
            {terminal.outcome === "cancelled" && "Session cancelled"}
            {terminal.outcome === "abandoned" && "Session ended without completion"}
          </h2>
          <p className="muted">Outcome recorded on this device. Corrections create a new audit entry; history is never silently rewritten.</p>
          <Link href="/history" className="chip">
            View transition history
          </Link>{" "}
          <Link href="/" className="chip">
            Home
          </Link>
        </section>
      )}

      {error && (
        <p role="alert" className="muted">
          Action not completed: {error}
        </p>
      )}
    </main>
  );
}


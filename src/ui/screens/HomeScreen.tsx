"use client";

// Welcome / privacy explanation + home / session setup (T026) — screens 1 and 3.
// Honest timer wording (FR-019); starts a session from saved configuration.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { startSession } from "@/application/startSession";
import { shouldTransitionToWarning } from "@/application/sessionLifecycle";
import { PlatformNotice } from "@/ui/components/PlatformNotice";
import type { Session } from "@/domain/types";

export function HomeScreen() {
  const { repos, clock, newId } = useServices();
  const [config, setConfig] = useState<Awaited<ReturnType<typeof repos.config.load>>>(null);
  const [active, setActive] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    Promise.all([repos.config.load(), repos.sessions.active()])
      .then(([cfg, act]) => {
        if (cancelled) return;
        setConfig(cfg);
        setActive(act);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [repos, attempt]);

  async function handleStart() {
    if (!config) return;
    setStarting(true);
    setError(null);
    const result = await startSession({ repos, clock, newId }, config, {
      activityId: config.activityCatalog[0]!.id,
    });
    setStarting(false);
    if (result.ok) {
      window.location.href = "/session";
    } else {
      setError(result.reason);
    }
  }

  // If an active session exists, this screen keeps it visible (EC-26: no second session).
  const activeSession = active;
  const warningDue = activeSession && config ? shouldTransitionToWarning(activeSession, config.warningThresholdMinutes, clock.now()) : false;

  return (
    <main className="page">
      <h1>Welcome to SwitchSteps</h1>
      <PlatformNotice />

      {loadError && (
        <div role="alert" className="warning-banner">
          <p>Could not load your setup: {loadError}</p>
          <button className="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}

      <section className="card" aria-labelledby="privacy">
        <h2 id="privacy">What this app does — and what it doesn&apos;t</h2>
        <p>
          SwitchSteps helps your family move from a screen activity to an agreed next activity: a countdown, a warning,
          a save-point reminder, then a choice from activities <strong>you</strong> approve.
        </p>
        <ul>
          <li>Your transition history stays on this device. You can export or delete it anytime.</li>
          <li>Cloud features are separate opt-ins, both off by default. When you use them, the app always shows exactly what was sent and where a result came from.</li>
          <li>SwitchSteps never controls other apps, cannot verify game saves, and does not enforce device limits.</li>
          <li>In-app timers may not fire while the browser is closed — they are reminders, not device enforcement.</li>
        </ul>
      </section>

      {error === "active_session_exists" && (
        <p role="alert" className="warning-banner">
          A session is already running. Continue it below — only one session can be active (EC-26).
        </p>
      )}

      <section className="card" aria-labelledby="start">
        <h2 id="start">Session</h2>
        {!config && (
          <p className="muted">
            No setup yet.{" "}
            <Link href="/setup" className="chip">
              Open parent setup
            </Link>
          </p>
        )}
        {config && !activeSession && (
          <button onClick={handleStart} disabled={starting}>
            {starting ? "Starting…" : `Start session: ${config.activityCatalog[0]?.label ?? "screen time"} (${config.defaultDurationMinutes} min)`}
          </button>
        )}
        {activeSession && (
          <div>
            <p>
              Session in progress: <strong>{activeSession.activityLabel}</strong>{" "}
              {warningDue && <span className="chip">⚠ WARNING PERIOD ACTIVE</span>}
            </p>
            <Link href="/session" className="chip">
              Continue session
            </Link>
          </div>
        )}
        {error && error !== "active_session_exists" && (
          <p role="alert" className="muted">
            Could not start: {error}
          </p>
        )}
      </section>

      <nav aria-label="App sections">
        <Link href="/setup" className="chip">
          Parent setup
        </Link>{" "}
        <Link href="/history" className="chip">
          Transition history
        </Link>{" "}
        <Link href="/review" className="chip">
          Weekly routine review
        </Link>{" "}
        <Link href="/settings" className="chip">
          Settings &amp; privacy
        </Link>{" "}
        <Link href="/spike" className="chip">
          Feasibility spike (dev)
        </Link>
      </nav>
    </main>
  );
}

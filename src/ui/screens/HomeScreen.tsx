"use client";

// Welcome / privacy explanation + home / session setup (T026) — screens 1 and 3.
// Honest timer wording (FR-019); starts a session from saved configuration.
// Privacy details are collapsed behind "Read more" so the home page stays calm;
// the full honest copy stays reachable in one tap.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { startSession } from "@/application/startSession";
import { shouldTransitionToWarning } from "@/application/sessionLifecycle";
import { PlatformNotice } from "@/ui/components/PlatformNotice";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { SkeletonCard } from "@/ui/components/ui/Skeleton";
import type { Session } from "@/domain/types";

const NAV_ITEMS = [
  { href: "/setup", label: "Parent setup", glyph: "🛠️", desc: "Activities, timing, consent" },
  { href: "/history", label: "Transition history", glyph: "📖", desc: "Neutral, local records" },
  { href: "/review", label: "Weekly routine review", glyph: "📊", desc: "Aggregates, opt-in only" },
  { href: "/settings", label: "Settings & privacy", glyph: "🔒", desc: "Data controls" },
] as const;

const HERO_STEPS = [
  { glyph: "⏰", label: "Countdown" },
  { glyph: "💾", label: "Save point" },
  { glyph: "✨", label: "Next activity" },
] as const;

export function HomeScreen() {
  const { repos, clock, newId } = useServices();
  const [config, setConfig] = useState<Awaited<ReturnType<typeof repos.config.load>>>(null);
  const [active, setActive] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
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
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : String(err));
          setLoaded(true); // never leave a permanent skeleton
        }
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
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      {/* Hero */}
      <header className="animate-fade-up text-center">
        <PageHeader>Welcome to SwitchSteps</PageHeader>
        <p className="mx-auto mt-2 max-w-md text-balance text-muted">
          A calm way for your family to move from screen time to what&apos;s next.
        </p>
        <div aria-hidden="true" className="mt-6 flex items-center justify-center gap-3">
          {HERO_STEPS.map((step, i) => (
            <div key={step.label} className="flex items-center gap-3">
              {i > 0 && <span className="h-px w-4 bg-line sm:w-8" />}
              <div className="flex flex-col items-center gap-1.5">
                <span className="grid size-14 place-items-center rounded-2xl border border-line bg-card text-2xl shadow-sm">
                  {step.glyph}
                </span>
                <span className="text-xs font-semibold text-muted">{step.label}</span>
              </div>
            </div>
          ))}
        </div>
      </header>
      <div className="mt-5">
        <PlatformNotice />
      </div>

      {loadError && (
        <div role="alert" className="animate-fade-up mt-4 rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5 text-sm">
          <p>Could not load your setup: {loadError}</p>
          <Button variant="secondary" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </Button>
        </div>
      )}

      {!loaded && !loadError && (
        <div className="mt-6 space-y-4" aria-busy="true">
          <SkeletonCard lines={3} />
        </div>
      )}

      {error === "active_session_exists" && (
        <p role="alert" className="mt-6 rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5 text-sm">
          A session is already running. Continue it below — only one session can be active (EC-26).
        </p>
      )}

      {/* Session — the focal action */}
      {loaded && !loadError && (
        <Card className="mt-6 bg-linear-to-br from-card to-primary-soft/40 p-6 sm:p-7">
          <h2 className="text-lg font-bold">Session</h2>
          {!config && (
            <p className="mt-2 text-muted">
              No setup yet.{" "}
              <Link href="/setup" className="font-semibold text-primary-strong underline underline-offset-4">
                Open parent setup
              </Link>
            </p>
          )}
          {config && !activeSession && (
            <div className="mt-4">
              <Button onClick={handleStart} disabled={starting} className="w-full sm:w-auto">
                {starting ? "Starting…" : `Start session: ${config.activityCatalog[0]?.label ?? "screen time"} (${config.defaultDurationMinutes} min)`}
              </Button>
            </div>
          )}
          {activeSession && (
            <div className="mt-3">
              <p>
                Session in progress: <strong>{activeSession.activityLabel}</strong>{" "}
                {warningDue && (
                  <span className="ml-1 inline-flex items-center rounded-full bg-warn-bg px-3 py-0.5 text-sm font-semibold text-warn">
                    ⚠ WARNING PERIOD ACTIVE
                  </span>
                )}
              </p>
              <Link
                href="/session"
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-4 font-semibold text-white shadow-sm transition hover:bg-primary-strong active:scale-[0.98] sm:w-auto"
              >
                Continue session
              </Link>
            </div>
          )}
          {error && error !== "active_session_exists" && (
            <p role="alert" className="mt-3 text-sm text-muted">
              Could not start: {error}
            </p>
          )}
        </Card>
      )}

      {/* Privacy — one calm line, full honest details on demand */}
      <Card className="mt-6">
        <h2 className="text-lg font-bold">What this app does — and what it doesn&apos;t</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          SwitchSteps guides your family from screen time to an agreed next activity — privately, on this device, with
          choices <strong className="text-fg">you</strong> approve.
        </p>
        <details className="group mt-3">
          <summary className="flex cursor-pointer select-none list-none items-center gap-1 text-sm font-semibold text-primary-strong [&::-webkit-details-marker]:hidden">
            Read more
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
          <div className="mt-3 border-t border-line pt-3">
            <ul className="space-y-2.5 text-sm leading-relaxed text-muted">
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-0.5 text-primary">✓</span>
                Your transition history stays on this device. You can export or delete it anytime.
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-0.5 text-primary">✓</span>
                Cloud features are separate opt-ins, both off by default. When you use them, the app always shows exactly
                what was sent and where a result came from.
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-0.5 text-primary">✓</span>
                SwitchSteps never controls other apps, cannot verify game saves, and does not enforce device limits.
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true" className="mt-0.5 text-primary">✓</span>
                In-app timers may not fire while the browser is closed — they are reminders, not device enforcement.
              </li>
            </ul>
          </div>
        </details>
      </Card>

      <nav aria-label="App sections" className="mt-8">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="group flex min-h-11 animate-fade-up items-center gap-3 rounded-2xl border border-line bg-card p-4 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md"
              >
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-lg">
                  {item.glyph}
                </span>
                <span>
                  <span className="block font-bold text-fg group-hover:text-primary-strong">{item.label}</span>
                  <span className="block text-xs text-muted">{item.desc}</span>
                </span>
              </Link>
            </li>
          ))}
          <li className="sm:col-span-2">
            <Link
              href="/spike"
              className="flex min-h-11 animate-fade-up items-center rounded-2xl border border-dashed border-line bg-card p-4 text-sm text-muted transition hover:border-primary/60 hover:text-fg"
            >
              Feasibility spike (dev)
            </Link>
          </li>
        </ul>
      </nav>
    </main>
  );
}

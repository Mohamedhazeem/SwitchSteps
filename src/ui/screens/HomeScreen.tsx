"use client";

// Welcome / privacy explanation + home / session setup (T026) — screens 1 and 3.
// Honest timer wording (FR-019); starts a session from saved configuration.
// Privacy details are collapsed behind "Read more" so the home page stays calm;
// the full honest copy stays reachable in one tap.

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesCombined,
  CircleAlert,
  CircleCheck,
  FlaskConical,
  Info,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  Play,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Timer,
  TriangleAlert,
  WandSparkles,
} from "lucide-react";
import { useServices } from "@/ui/AppProviders";
import { startSession } from "@/application/startSession";
import { shouldTransitionToWarning } from "@/application/sessionLifecycle";
import { PlatformNotice } from "@/ui/components/PlatformNotice";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { Disclosure } from "@/ui/components/ui/Disclosure";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { StateView } from "@/ui/components/ui/StateView";
import type { Session } from "@/domain/types";

const SECTIONS = [
  { href: "/setup", label: "Parent setup", desc: "Activities, timing, consent", icon: SlidersHorizontal },
  { href: "/history", label: "Transition history", desc: "Neutral, local records", icon: BookOpen },
  { href: "/review", label: "Weekly routine review", desc: "Aggregates, opt-in only", icon: ChartNoAxesCombined },
  { href: "/settings", label: "Settings & privacy", desc: "Data controls", icon: LockKeyhole },
] as const;

const HERO_STEPS = [
  { icon: Timer, label: "Countdown" },
  { icon: Save, label: "Save point" },
  { icon: WandSparkles, label: "Next activity" },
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
          setLoaded(true); // never leave a permanent loading state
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

  // If an active session exists, this screen keeps it visible — only one
  // session can run at a time.
  const activeSession = active;
  const warningDue = activeSession && config
    ? shouldTransitionToWarning(activeSession, config.warningThresholdMinutes, clock.now())
    : false;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
      {/* Hero */}
      <header className="animate-fade-up text-center">
        <span aria-hidden="true" className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-primary text-white shadow-sm">
          <Sparkles size={22} />
        </span>
        <PageHeader>Welcome to SwitchSteps</PageHeader>
        <p className="mx-auto mt-2 max-w-md text-balance text-muted">
          A calm way for your family to move from screen time to what&apos;s next.
        </p>
        <div aria-hidden="true" className="mt-7 flex flex-wrap items-center justify-center gap-x-2 gap-y-4 sm:gap-x-4">
          {HERO_STEPS.map(({ icon: Icon, label }, i) => (
            <div key={label} className="flex items-center gap-2 sm:gap-4">
              {i > 0 && <span className="hidden h-px w-5 bg-line sm:block" />}
              <div className="flex flex-col items-center gap-2">
                <span className="grid size-14 place-items-center rounded-2xl border border-line bg-card text-primary shadow-sm">
                  <Icon size={26} strokeWidth={1.8} />
                </span>
                <span className="text-xs font-semibold text-muted">{label}</span>
              </div>
            </div>
          ))}
        </div>
      </header>
      <div className="mt-5">
        <PlatformNotice />
      </div>

      {loadError && (
        <div role="alert" className="animate-fade-up mt-6">
          <StateView
            tone="danger"
            icon={<CircleAlert size={24} />}
            title="Couldn't load your setup"
            description={`Something went wrong while reading your saved settings: ${loadError}. Your data is still on this device.`}
            action={
              <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            }
          />
        </div>
      )}

      {!loaded && !loadError && (
        <div aria-busy="true" className="mt-6">
          <StateView
            icon={<LoaderCircle size={24} className="animate-pulse-soft" />}
            title="Getting everything ready…"
            description="Reading your setup from this device."
          />
        </div>
      )}

      {error === "active_session_exists" && (
        <div role="alert" className="mt-6">
          <StateView
            tone="warn"
            icon={<Info size={24} />}
            title="A session is already running"
            description="Continue it below — only one session can run at a time."
          />
        </div>
      )}

      {/* Session — the focal action */}
      {loaded && !loadError && (
        <Card className="mt-6 bg-linear-to-br from-card to-primary-soft/40 p-6 sm:p-7">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-strong">
              <Timer size={20} />
            </span>
            <h2 className="text-lg font-bold">Session</h2>
          </div>

          {!config && (
            <div className="mt-4">
              <StateView
                icon={<ListChecks size={24} />}
                title="No setup yet"
                description="Choose an activity and a few approved next steps. It only takes a minute."
                action={
                  <LinkButton href="/setup">
                    <SlidersHorizontal size={16} aria-hidden="true" />
                    Open parent setup
                  </LinkButton>
                }
              />
            </div>
          )}

          {config && !activeSession && (
            <div className="mt-5">
              <Button onClick={handleStart} disabled={starting} className="w-full sm:w-auto">
                <Play size={18} aria-hidden="true" />
                {starting ? "Starting…" : `Start session: ${config.activityCatalog[0]?.label ?? "screen time"} (${config.defaultDurationMinutes} min)`}
              </Button>
              <p className="mt-2 text-sm text-muted">
                You&apos;ll get a heads-up before the time is up, then a chance to save your progress.
              </p>
            </div>
          )}

          {activeSession && (
            <div className="mt-5">
              <p className="flex flex-wrap items-center gap-2">
                <span>Session in progress: <strong>{activeSession.activityLabel}</strong></span>
                {warningDue && (
                  <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-warn-bg px-3 text-xs font-semibold text-warn">
                    <TriangleAlert size={14} aria-hidden="true" />
                    Warning period active
                  </span>
                )}
              </p>
              <LinkButton href="/session" className="mt-4 w-full sm:w-auto">
                Continue session
                <ArrowRight size={16} aria-hidden="true" />
              </LinkButton>
            </div>
          )}

          {error && error !== "active_session_exists" && (
            <div role="alert" className="mt-4">
              <StateView
                tone="warn"
                icon={<CircleAlert size={24} />}
                title="Couldn't start the session"
                description={`Could not start: ${error}`}
                action={
                  <Button variant="secondary" onClick={handleStart}>
                    Try again
                  </Button>
                }
              />
            </div>
          )}
        </Card>
      )}

      {/* Privacy — one calm line, full honest details on demand */}
      <Card className="mt-6">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-strong">
            <ShieldCheck size={20} />
          </span>
          <h2 className="text-lg font-bold">What this app does — and what it doesn&apos;t</h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          SwitchSteps guides your family from screen time to an agreed next activity — privately, on this device, with
          choices <strong className="text-fg">you</strong> approve.
        </p>
        <Disclosure title="Read more" className="mt-4">
          <ul className="space-y-2.5">
            <li className="flex gap-2">
              <CircleCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span>Your transition history stays on this device. You can export or delete it anytime.</span>
            </li>
            <li className="flex gap-2">
              <CircleCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span>
                Cloud features are separate opt-ins, both off by default. When you use them, the app always shows exactly
                what was sent and where a result came from.
              </span>
            </li>
            <li className="flex gap-2">
              <CircleCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span>SwitchSteps never controls other apps, cannot verify game saves, and does not enforce device limits.</span>
            </li>
            <li className="flex gap-2">
              <CircleCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span>In-app timers may not fire while the browser is closed — they are reminders, not device enforcement.</span>
            </li>
          </ul>
        </Disclosure>
      </Card>

      <nav aria-label="App sections" className="mt-8">
        <h2 className="mb-3 text-sm font-bold text-muted">Where to next</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SECTIONS.map(({ href, label, desc, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex min-h-16 animate-fade-up items-center gap-3 rounded-2xl border border-line bg-card p-4 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md no-underline"
              >
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong">
                  <Icon size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-fg group-hover:text-primary-strong">{label}</span>
                  <span className="block text-xs text-muted">{desc}</span>
                </span>
              </Link>
            </li>
          ))}
          <li className="sm:col-span-2">
            <LinkButton href="/spike" className="w-full">
              <FlaskConical size={16} aria-hidden="true" />
              Feasibility check (dev)
            </LinkButton>
          </li>
        </ul>
      </nav>
    </main>
  );
}

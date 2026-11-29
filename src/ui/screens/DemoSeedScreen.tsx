"use client";

// DemoSeedScreen (T112) — dev/demo-only page that loads the preconfigured demo
// household into THIS browser's local storage so the 30-second demo needs no
// live typing. It explicitly replaces local data and never touches any cloud
// account. Reach it at /demo (documented in README and manual/demo-script.md);
// it is intentionally not linked from the main navigation.

import { useState } from "react";
import {
  BookOpen,
  ChartNoAxesCombined,
  CircleAlert,
  CircleCheck,
  House,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Timer,
  TriangleAlert,
} from "lucide-react";
import { useServices } from "@/ui/AppProviders";
import { seedDemoHousehold } from "@/application/seedDemo";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { StateView } from "@/ui/components/ui/StateView";

export function DemoSeedScreen() {
  const { repos, clock, newId } = useServices();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setBusy(true);
    setError(null);
    try {
      const r = await seedDemoHousehold({ repos, clock, newId });
      setResult(
        `Demo household loaded: one active session (about 2 minutes left) and ${r.historyCount} completed transitions across 5 days.`,
      );
      setConfirming(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-white shadow-sm">
          <Sparkles size={22} />
        </span>
        <div className="min-w-0">
          <PageHeader>Load demo data (dev)</PageHeader>
          <p className="mt-1 animate-fade-up text-sm text-muted">
            A ready-made family for trying the full journey without typing anything.
          </p>
        </div>
      </div>

      <Card className="mt-5" aria-labelledby="demo-warning">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-warn-bg text-warn">
            <TriangleAlert size={20} />
          </span>
          <h2 id="demo-warning" className="text-lg font-bold">
            Demo / development tool
          </h2>
        </div>
        <p className="mt-3 leading-relaxed">
          This replaces <strong>this browser&apos;s local SwitchSteps data</strong> with a preconfigured demo
          household: an activity, one active session with about two minutes left, and ten completed transitions
          across five days.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          It does not touch any cloud account or Firestore data. Use a fresh or test browser profile when recording
          the demo.
        </p>

        {busy && (
          <div aria-busy="true" className="mt-5">
            <StateView
              icon={<LoaderCircle size={24} className="animate-pulse-soft" />}
              title="Loading demo household…"
              description="Replacing local data in this browser."
            />
          </div>
        )}

        {!confirming && !result && !busy && !error && (
          <Button variant="danger" className="mt-5" onClick={() => { setError(null); setConfirming(true); }}>
            <RefreshCw size={17} aria-hidden="true" />
            Replace local data with demo household
          </Button>
        )}

        {confirming && !busy && (
          <StateView
            tone="warn"
            icon={<TriangleAlert size={24} />}
            title="Replace all local data?"
            description="Replace all local SwitchSteps data in this browser with the demo household?"
            action={
              <div className="flex w-full flex-wrap justify-center gap-3">
                <Button variant="danger" onClick={load} disabled={busy}>
                  <Sparkles size={17} aria-hidden="true" />
                  Yes, load demo data
                </Button>
                <Button variant="secondary" onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </div>
            }
            className="mt-5"
          />
        )}

        {error && !result && (
          <div role="alert" className="mt-5">
            <StateView
              tone="danger"
              icon={<CircleAlert size={24} />}
              title="Couldn't load demo data"
              description={`Could not load demo data: ${error}`}
              action={
                <Button variant="secondary" onClick={() => { setError(null); setConfirming(true); }}>
                  Try again
                </Button>
              }
            />
          </div>
        )}

        {result && (
          <StateView
            tone="success"
            icon={<CircleCheck size={24} />}
            title={`✓ ${result}`}
            description="Only this browser's local data was replaced. No cloud account was touched."
            className="mt-5"
          />
        )}
      </Card>

      <nav aria-label="Demo links" className="mt-6 flex flex-wrap justify-center gap-2">
        {result && (
          <>
            <LinkButton href="/session">
              <Timer size={16} aria-hidden="true" />
              Open active session
            </LinkButton>
            <LinkButton href="/review">
              <ChartNoAxesCombined size={16} aria-hidden="true" />
              Weekly routine review
            </LinkButton>
            <LinkButton href="/history">
              <BookOpen size={16} aria-hidden="true" />
              Transition history
            </LinkButton>
          </>
        )}
        <LinkButton href="/">
          <House size={16} aria-hidden="true" />
          Home
        </LinkButton>
      </nav>
    </main>
  );
}

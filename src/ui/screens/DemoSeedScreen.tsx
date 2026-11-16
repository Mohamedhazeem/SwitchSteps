"use client";

// DemoSeedScreen (T112) — dev/demo-only page that loads the preconfigured demo
// household into THIS browser's local storage so the 30-second demo needs no
// live typing. It explicitly replaces local data and never touches any cloud
// account. Reach it at /demo (documented in README and manual/demo-script.md);
// it is intentionally not linked from the main navigation.

import { useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { seedDemoHousehold } from "@/application/seedDemo";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { PageHeader } from "@/ui/components/ui/PageHeader";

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
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Load demo data (dev)</PageHeader>

      <Card className="mt-5" aria-labelledby="demo-warning">
        <h2 id="demo-warning" className="text-lg font-bold">
          Demo / development tool
        </h2>
        <p className="mt-2">
          This replaces <strong>this browser&apos;s local SwitchSteps data</strong> with a preconfigured demo
          household: an activity, one active session with about two minutes left, and ten completed transitions
          across five days.
        </p>
        <p className="mt-2 text-sm text-muted">
          It does not touch any cloud account or Firestore data. Use a fresh or test browser profile when recording
          the demo.
        </p>

        {!confirming && !result && (
          <Button variant="danger" className="mt-4" onClick={() => setConfirming(true)}>
            Replace local data with demo household
          </Button>
        )}

        {confirming && (
          <div className="animate-fade-in mt-4 rounded-xl border-2 border-fg bg-card p-4">
            <p>Replace all local SwitchSteps data in this browser with the demo household?</p>
            <div className="btn-row mt-3">
              <Button variant="danger" onClick={load} disabled={busy}>
                {busy ? "Loading…" : "Yes, load demo data"}
              </Button>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {result && (
          <p role="status" className="mt-4 font-semibold">
            ✓ {result}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-xl border-2 border-fg/70 bg-warn-bg p-3.5 text-sm">
            Could not load demo data: {error}
          </p>
        )}
      </Card>

      <nav aria-label="Demo links" className="mt-6 flex flex-wrap justify-center gap-2">
        {result && (
          <>
            <Link
              href="/session"
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold transition hover:border-primary/60"
            >
              Open active session
            </Link>
            <Link
              href="/review"
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold transition hover:border-primary/60"
            >
              Weekly routine review
            </Link>
            <Link
              href="/history"
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold transition hover:border-primary/60"
            >
              Transition history
            </Link>
          </>
        )}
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

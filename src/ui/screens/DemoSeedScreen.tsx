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
    <main className="page">
      <h1>Load demo data (dev)</h1>

      <section className="card" aria-labelledby="demo-warning">
        <h2 id="demo-warning">Demo / development tool</h2>
        <p>
          This replaces <strong>this browser&apos;s local SwitchSteps data</strong> with a preconfigured demo
          household: an activity, one active session with about two minutes left, and ten completed transitions
          across five days.
        </p>
        <p className="muted">
          It does not touch any cloud account or Firestore data. Use a fresh or test browser profile when recording
          the demo.
        </p>

        {!confirming && !result && (
          <button className="danger" onClick={() => setConfirming(true)}>
            Replace local data with demo household
          </button>
        )}

        {confirming && (
          <div className="confirm">
            <p>Replace all local SwitchSteps data in this browser with the demo household?</p>
            <div className="button-row">
              <button className="danger" onClick={load} disabled={busy}>
                {busy ? "Loading…" : "Yes, load demo data"}
              </button>
              <button className="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {result && (
          <p role="status" className="status">
            ✓ {result}
          </p>
        )}
        {error && (
          <p role="alert" className="warning-banner">
            Could not load demo data: {error}
          </p>
        )}
      </section>

      <nav aria-label="Demo links">
        {result && (
          <>
            <Link href="/session" className="chip">
              Open active session
            </Link>{" "}
            <Link href="/review" className="chip">
              Weekly routine review
            </Link>{" "}
            <Link href="/history" className="chip">
              Transition history
            </Link>{" "}
          </>
        )}
        <Link href="/" className="chip">
          Home
        </Link>
      </nav>
    </main>
  );
}
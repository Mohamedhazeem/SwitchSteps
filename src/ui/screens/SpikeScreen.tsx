"use client";

// Slice 0 — hybrid feasibility spike (minimal surface). One request per
// trigger. Displays the ACTUAL response inferenceSource and metadata-only
// smoke records (source, latency, category, SDK error code). Failure states
// are visible and never crash the page (Slice 0 acceptance).

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { probeLocalModelAvailability } from "@/adapters/platform/availability";
import { FirebaseHybridPlanner, templateFallback } from "@/adapters/ai/hybridPlanner";
import { FirebaseCloudAnalyst } from "@/adapters/ai/cloudAnalyst";
import { initFirebaseSafe } from "@/adapters/cloud/firebase";
import { runCloudSmoke, runHybridSmoke, type SmokeMetadata } from "@/application/feasibilitySmoke";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { PageHeader } from "@/ui/components/ui/PageHeader";

type InitState =
  | { kind: "idle" }
  | { kind: "ok"; detail: string }
  | { kind: "failed"; message: string };

export function SpikeScreen() {
  const { repos, clock } = useServices();
  const [init, setInit] = useState<InitState>({ kind: "idle" });
  const [prepared, setPrepared] = useState<number | null>(null);
  const [records, setRecords] = useState<SmokeMetadata[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => {
    repos.config.load().then((c) => setConsent(c?.cloudFallbackConsent ?? false));
  }, [repos]);

  const addRecord = useCallback((r: SmokeMetadata) => setRecords((prev) => [r, ...prev].slice(0, 20)), []);

  async function initialize() {
    setBusy("init");
    try {
      const ctx = initFirebaseSafe();
      if (!ctx) {
        setInit({ kind: "failed", message: "Firebase client config missing — set .env.local values (public app configuration, not secrets)." });
      } else {
        setInit({
          kind: "ok",
          detail: `Firebase app + Auth + Firestore ready${ctx.appCheck ? " · App Check initialized" : " · App Check NOT initialized (AI requests will fail honestly)"}`,
        });
      }
    } catch (err) {
      setInit({ kind: "failed", message: `Initialization failed: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setBusy(null);
    }
  }

  async function prepareLocalModel() {
    setBusy("prepare");
    setPrepared(null);
    try {
      const planner = new FirebaseHybridPlanner("PREFER_ON_DEVICE", async () => [], templateFallback);
      await planner.prepare((p) => setPrepared(Math.round(p * 100)));
      setPrepared(100);
    } catch (err) {
      setInit({ kind: "failed", message: `Preparation failed: ${err instanceof Error ? err.message : String(err)}`, detail: "" } as InitState);
    } finally {
      setBusy(null);
    }
  }

  async function runHybrid() {
    setBusy("hybrid");
    try {
      const readiness = await probeLocalModelAvailability();
      const planner = new FirebaseHybridPlanner("PREFER_ON_DEVICE", async () => [], templateFallback);
      const record = await runHybridSmoke(
        { planner, clock },
        {
          apiPresent: readiness !== "unavailable" || typeof navigator !== "undefined",
          userGestureSatisfied: true, // this click IS the user gesture (research D5)
          readinessOverride: readiness,
          cloudFallbackConsent: consent ?? false,
        },
      );
      addRecord(record);
    } finally {
      setBusy(null);
    }
  }

  async function runCloud() {
    setBusy("cloud");
    try {
      const record = await runCloudSmoke({ analyst: new FirebaseCloudAnalyst(), clock });
      addRecord(record);
    } finally {
      setBusy(null);
    }
  }


  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Slice 0 — hybrid feasibility spike</PageHeader>
      <p className="mt-1 text-sm text-muted">
        Minimal proof surface: one Firebase AI Logic request per trigger, actual provenance shown, metadata-only
        records. This is a development diagnostic, not product UI.
      </p>

      <Card className="mt-5" aria-labelledby="init">
        <h2 id="init" className="text-lg font-bold">
          1 · Firebase AI Logic + App Check
        </h2>
        <Button variant="secondary" className="mt-3" onClick={initialize} disabled={busy === "init"}>
          {busy === "init" ? "Initializing…" : "Initialize Firebase"}
        </Button>
        {init.kind === "ok" && (
          <p className="mt-2 font-semibold" role="status">
            ✓ {init.detail}
          </p>
        )}
        {init.kind === "failed" && (
          <p className="mt-2 rounded-xl border-2 border-fg/70 bg-warn-bg p-3 text-sm" role="alert">
            {init.message}
          </p>
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="prepare">
        <h2 id="prepare" className="text-lg font-bold">
          2 · Prepare local model (user-activation-gated)
        </h2>
        <Button variant="secondary" className="mt-3" onClick={prepareLocalModel} disabled={busy === "prepare"}>
          {busy === "prepare" ? "Preparing…" : "Prepare local AI"}
        </Button>
        {prepared !== null && (
          <p className="mt-2 font-semibold" role="status" aria-live="polite">
            Download/progress: {prepared}%
          </p>
        )}
        <p className="mt-2 text-sm text-muted">
          Readiness states are honest (available/downloadable/downloading/unavailable) — never a version string.
        </p>
      </Card>

      <Card className="mt-5" aria-labelledby="smokes">
        <h2 id="smokes" className="text-lg font-bold">
          3 · Smoke requests (one per click)
        </h2>
        <div className="btn-row mt-3">
          <Button variant="secondary" onClick={runHybrid} disabled={busy !== null}>
            {busy === "hybrid" ? "Running…" : "Run PREFER_ON_DEVICE smoke"}
          </Button>
          <Button variant="secondary" onClick={runCloud} disabled={busy !== null}>
            {busy === "cloud" ? "Running…" : "Run ONLY_IN_CLOUD smoke"}
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted">
          Cloud fallback consent is currently {consent === true ? "ON" : "OFF"} (consent-off smokes fail honestly with
          category consent_off — never a silent cloud call).
        </p>
      </Card>

      <Card className="mt-5" aria-labelledby="log">
        <h2 id="log" className="text-lg font-bold">
          Metadata log (no prompt/response content)
        </h2>
        {records.length === 0 && <p className="mt-2 text-sm text-muted">No smoke runs yet.</p>}
        <ul className="mt-2 space-y-1 text-sm text-muted">
          {records.map((r, i) => (
            <li key={i}>
              {r.at} · {r.kind} · {r.outcome} · source: {r.source ?? "—"} · {r.latencyMs} ms · category: {r.category}
              {r.sdkErrorCode ? ` · code: ${r.sdkErrorCode}` : ""}
            </li>
          ))}
        </ul>
      </Card>

      <nav aria-label="Back" className="mt-6 flex justify-center">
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

"use client";

// Slice 0 — hybrid feasibility spike (minimal surface, deliberately unstyled).
// One request per trigger. Displays the ACTUAL response inferenceSource and
// metadata-only smoke records (source, latency, category, SDK error code).
// Failure states are visible and never crash the page (Slice 0 acceptance).

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { probeLocalModelAvailability } from "@/adapters/platform/availability";
import { FirebaseHybridPlanner, templateFallback } from "@/adapters/ai/hybridPlanner";
import { FirebaseCloudAnalyst } from "@/adapters/ai/cloudAnalyst";
import { initFirebaseSafe } from "@/adapters/cloud/firebase";
import { runCloudSmoke, runHybridSmoke, type SmokeMetadata } from "@/application/feasibilitySmoke";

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
    <main className="page">
      <h1>Slice 0 — hybrid feasibility spike</h1>
      <p className="muted">
        Minimal proof surface: one Firebase AI Logic request per trigger, actual provenance shown, metadata-only
        records. This is a development diagnostic, not product UI.
      </p>

      <section className="card" aria-labelledby="init">
        <h2 id="init">1 · Firebase AI Logic + App Check</h2>
        <button className="secondary" onClick={initialize} disabled={busy === "init"}>
          {busy === "init" ? "Initializing…" : "Initialize Firebase"}
        </button>
        {init.kind === "ok" && (
          <p className="status" role="status">
            ✓ {init.detail}
          </p>
        )}
        {init.kind === "failed" && (
          <p className="warning-banner" role="alert">
            {init.message}
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="prepare">
        <h2 id="prepare">2 · Prepare local model (user-activation-gated)</h2>
        <button className="secondary" onClick={prepareLocalModel} disabled={busy === "prepare"}>
          {busy === "prepare" ? "Preparing…" : "Prepare local AI"}
        </button>
        {prepared !== null && (
          <p className="status" role="status" aria-live="polite">
            Download/progress: {prepared}%
          </p>
        )}
        <p className="muted">Readiness states are honest (available/downloadable/downloading/unavailable) — never a version string.</p>
      </section>

      <section className="card" aria-labelledby="smokes">
        <h2 id="smokes">3 · Smoke requests (one per click)</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <button className="secondary" onClick={runHybrid} disabled={busy !== null}>
            {busy === "hybrid" ? "Running…" : "Run PREFER_ON_DEVICE smoke"}
          </button>
          <button className="secondary" onClick={runCloud} disabled={busy !== null}>
            {busy === "cloud" ? "Running…" : "Run ONLY_IN_CLOUD smoke"}
          </button>
        </div>
        <p className="muted">
          Cloud fallback consent is currently {consent === true ? "ON" : "OFF"} (consent-off smokes fail honestly with
          category consent_off — never a silent cloud call).
        </p>
      </section>

      <section className="card" aria-labelledby="log">
        <h2 id="log">Metadata log (no prompt/response content)</h2>
        {records.length === 0 && <p className="muted">No smoke runs yet.</p>}
        <ul>
          {records.map((r, i) => (
            <li key={i} className="muted">
              {r.at} · {r.kind} · {r.outcome} · source: {r.source ?? "—"} · {r.latencyMs} ms · category: {r.category}
              {r.sdkErrorCode ? ` · code: ${r.sdkErrorCode}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <nav aria-label="Back">
        <Link href="/" className="chip">
          Home
        </Link>
      </nav>
    </main>
  );
}

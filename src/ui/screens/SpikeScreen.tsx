"use client";

// Slice 0 — hybrid feasibility spike (developer tool). One request per
// trigger. Displays the ACTUAL response inferenceSource and metadata-only
// smoke records (source, latency, category, SDK error code). Failure states
// are visible and never crash the page (Slice 0 acceptance).
//
// Slice 10 redesign: same surface and exact diagnostics, laid out with the
// shared Card / StateView / LinkButton language and grouped results. No prompt
// or response content ever reaches this screen.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useServices } from "@/ui/AppProviders";
import { probeLocalModelAvailability } from "@/adapters/platform/availability";
import { FirebaseHybridPlanner, templateFallback } from "@/adapters/ai/hybridPlanner";
import { FirebaseCloudAnalyst } from "@/adapters/ai/cloudAnalyst";
import { initFirebaseSafe } from "@/adapters/cloud/firebase";
import { runCloudSmoke, runHybridSmoke, type SmokeMetadata } from "@/application/feasibilitySmoke";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { StateView } from "@/ui/components/ui/StateView";
import {
  Activity,
  CircleAlert,
  CircleCheck,
  FlaskConical,
  Home,
  Info,
  List,
  Server,
  TriangleAlert,
  Wrench,
} from "lucide-react";

type InitState =
  | { kind: "idle" }
  | { kind: "ok"; detail: string }
  | { kind: "failed"; message: string };

type Busy = "init" | "prepare" | "hybrid" | "cloud" | null;

function SectionHeading({ id, icon, children }: { id: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-strong"
      >
        {icon}
      </span>
      <h2 id={id} className="text-lg font-bold">
        {children}
      </h2>
    </div>
  );
}

function RecordList({ label, icon, items }: { label: string; icon: ReactNode; items: SmokeMetadata[] }) {
  return (
    <div className="mt-4 first:mt-3">
      <h3 className="flex items-center gap-2 text-sm font-bold text-fg">
        <span aria-hidden="true" className="text-primary-strong">
          {icon}
        </span>
        {label}
      </h3>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-muted">No runs yet.</p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm text-muted">
          {items.map((r, i) => (
            <li key={`${r.at}-${i}`} className="rounded-xl border border-line bg-surface-soft px-3 py-2 leading-relaxed">
              {r.at} · {r.kind} · {r.outcome} · source: {r.source ?? "—"} · {r.latencyMs} ms · category: {r.category}
              {r.sdkErrorCode ? ` · code: ${r.sdkErrorCode}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SpikeScreen() {
  const { repos, clock } = useServices();
  const [init, setInit] = useState<InitState>({ kind: "idle" });
  const [prepared, setPrepared] = useState<number | null>(null);
  const [records, setRecords] = useState<SmokeMetadata[]>([]);
  const [busy, setBusy] = useState<Busy>(null);
  const [consent, setConsent] = useState<boolean | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  useEffect(() => {
    repos.config.load().then((c) => setConsent(c?.cloudFallbackConsent ?? false));
  }, [repos]);

  const addRecord = useCallback((r: SmokeMetadata) => setRecords((prev) => [r, ...prev].slice(0, 20)), []);

  async function initialize() {
    if (busy) return;
    setBusy("init");
    try {
      const ctx = initFirebaseSafe();
      if (!ctx) {
        setInit({
          kind: "failed",
          message: "Firebase client config missing — set .env.local values (public app configuration, not secrets).",
        });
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
    if (busy) return;
    setBusy("prepare");
    setPrepared(null);
    try {
      const planner = new FirebaseHybridPlanner("PREFER_ON_DEVICE", async () => [], templateFallback);
      await planner.prepare((p) => setPrepared(Math.round(p * 100)));
      setPrepared(100);
    } catch (err) {
      setPrepared(null);
      setInit({
        kind: "failed",
        message: `Preparation failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBusy(null);
    }
  }

  async function runHybrid() {
    if (busy) return;
    setRunError(null);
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
    } catch (err) {
      setRunError(`Suggestion smoke failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  }

  async function runCloud() {
    if (busy) return;
    setRunError(null);
    setBusy("cloud");
    try {
      const record = await runCloudSmoke({ analyst: new FirebaseCloudAnalyst(), clock });
      addRecord(record);
    } catch (err) {
      setRunError(`Routine-review smoke failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6" aria-busy={busy !== null}>
      <PageHeader>Slice 0 — hybrid feasibility spike</PageHeader>
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-soft px-3 py-1 text-xs font-bold tracking-wide text-muted uppercase">
        <Wrench size={14} aria-hidden="true" />
        Developer tool — not family UI
      </p>
      <p className="mt-3 text-sm text-muted">
        One request per click. Real provenance and metadata only — no prompt or response text. A development diagnostic,
        not a product screen.
      </p>

      <Card className="mt-5" aria-labelledby="init">
        <SectionHeading id="init" icon={<Server size={20} />}>
          1 · Firebase setup &amp; App Check
        </SectionHeading>
        <Button variant="secondary" className="mt-3" onClick={initialize} disabled={busy !== null} aria-busy={busy === "init"}>
          <Server size={16} aria-hidden="true" />
          Initialize Firebase
        </Button>
        {init.kind === "ok" && (
          <StateView className="mt-3" icon={<CircleCheck size={24} />} title={init.detail} tone="success" />
        )}
        {init.kind === "failed" && (
          <StateView className="mt-3" icon={<TriangleAlert size={24} />} title={init.message} tone="danger" />
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="prepare">
        <SectionHeading id="prepare" icon={<Activity size={20} />}>
          2 · Local model readiness
        </SectionHeading>
        <Button
          variant="secondary"
          className="mt-3"
          onClick={prepareLocalModel}
          disabled={busy !== null}
          aria-busy={busy === "prepare"}
        >
          <Activity size={16} aria-hidden="true" />
          Prepare local AI
        </Button>
        {prepared !== null && (
          <p className="mt-3 flex items-center gap-2 font-semibold" role="status" aria-live="polite">
            <Activity size={18} aria-hidden="true" className="text-primary-strong" />
            Download/progress: {prepared}%
          </p>
        )}
        <p className="mt-3 flex items-start gap-2 text-sm text-muted">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          Readiness states are honest (available/downloadable/downloading/unavailable) — never a version string.
        </p>
      </Card>

      <Card className="mt-5" aria-labelledby="smokes">
        <SectionHeading id="smokes" icon={<FlaskConical size={20} />}>
          3 · Smoke requests
        </SectionHeading>
        <div className="btn-row mt-3">
          <Button
            variant="secondary"
            onClick={runHybrid}
            disabled={busy !== null}
            aria-busy={busy === "hybrid"}
          >
            <FlaskConical size={16} aria-hidden="true" />
            Run PREFER_ON_DEVICE smoke
          </Button>
          <Button variant="secondary" onClick={runCloud} disabled={busy !== null} aria-busy={busy === "cloud"}>
            <FlaskConical size={16} aria-hidden="true" />
            Run ONLY_IN_CLOUD smoke
          </Button>
        </div>
        <p className="mt-3 flex items-start gap-2 text-sm text-muted">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          Cloud fallback consent is currently {consent === true ? "ON" : "OFF"} (consent-off smokes fail honestly with
          category consent_off — never a silent cloud call).
        </p>
        {runError && (
          <StateView className="mt-3" icon={<CircleAlert size={24} />} title={runError} tone="danger" />
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="log">
        <SectionHeading id="log" icon={<List size={20} />}>
          Metadata log
        </SectionHeading>
        <p className="mt-2 text-sm text-muted">Timings and outcomes only — never generated text.</p>
        {records.length === 0 ? (
          <StateView
            className="mt-3"
            icon={<List size={24} />}
            title="No smoke runs yet"
            description="Use the buttons above to record a diagnostic run."
          />
        ) : (
          <>
            <RecordList label="Transition suggestions · PREFER_ON_DEVICE" icon={<FlaskConical size={16} />} items={records.filter((r) => r.kind === "hybrid")} />
            <RecordList label="Routine review · ONLY_IN_CLOUD" icon={<Server size={16} />} items={records.filter((r) => r.kind === "cloud")} />
          </>
        )}
      </Card>

      <nav aria-label="Back" className="mt-6 flex justify-center">
        <LinkButton href="/">
          <Home size={16} aria-hidden="true" />
          Home
        </LinkButton>
      </nav>
    </main>
  );
}

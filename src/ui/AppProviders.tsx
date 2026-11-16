"use client";

// AppProviders (T013) — client-side composition root (constitution VII): wires
// real adapters behind ports once on the browser; screens consume ports only.

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { systemClock, type Clock } from "@/adapters/platform/clock";
import { defaultRepositories } from "@/adapters/storage/repositories";
import type { Repositories } from "@/domain/ports";
import type { TransitionPlanner } from "@/adapters/ai/planner";
import { TemplatePlanner } from "@/adapters/ai/templatePlanner";
import { FirebaseHybridPlanner, templateFallback } from "@/adapters/ai/hybridPlanner";
import { ErrorBoundary } from "@/ui/components/ui/ErrorBoundary";
import { SkeletonCard } from "@/ui/components/ui/Skeleton";

export interface AppServices {
  repos: Repositories;
  clock: Clock;
  /** Deterministic fallback planner — always available (FR-025). */
  templatePlanner: TransitionPlanner;
  /** Consent-routed planner factory (FR-021): PREFER_ON_DEVICE or ONLY_ON_DEVICE. */
  plannerFor: (mode: "PREFER_ON_DEVICE" | "ONLY_ON_DEVICE") => TransitionPlanner;
  newId: () => string;
}

const AppContext = createContext<AppServices | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const [repos, setRepos] = useState<Repositories | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const clockRef = useRef<Clock>(systemClock());

  useEffect(() => {
    let cancelled = false;
    defaultRepositories(clockRef.current)
      .then((r) => {
        if (!cancelled) setRepos(r);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setInitError(
            err instanceof Error
              ? `Local storage failed to open: ${err.message}. Recovery required — your data was not deleted.`
              : "Local storage failed to open.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const services = useMemo<AppServices | null>(() => {
    if (!repos) return null;
    const templatePlanner = new TemplatePlanner();
    const allowlistProvider = async () =>
      (await repos.config.load())?.approvedAlternatives.map((a) => a.id) ?? [];
    const plannerFor: AppServices["plannerFor"] = (mode) =>
      new FirebaseHybridPlanner(mode, allowlistProvider, templateFallback);
    return {
      repos,
      clock: clockRef.current,
      templatePlanner,
      plannerFor,
      newId: () =>
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    };
  }, [repos]);

  if (initError) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6" role="alert">
        <h1 className="text-2xl font-extrabold tracking-tight">Storage problem</h1>
        <div className="animate-fade-up mt-4 rounded-2xl border-2 border-fg/70 bg-warn-bg p-4 text-sm leading-relaxed sm:p-5">
          <p>{initError}</p>
          <p className="mt-2 text-muted">No data has been lost. Please reload to retry, or check browser storage settings.</p>
        </div>
      </main>
    );
  }

  if (!services) {
    return (
      <main className="mx-auto w-full max-w-2xl space-y-4 px-4 pb-16 pt-6 sm:px-6" aria-busy="true">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">SwitchSteps</h1>
        <p className="text-muted" role="status" aria-live="polite">
          Starting up…
        </p>
        <SkeletonCard lines={3} />
        <SkeletonCard lines={2} />
      </main>
    );
  }

  return (
    <AppContext.Provider value={services}>
      <ErrorBoundary>{children}</ErrorBoundary>
    </AppContext.Provider>
  );
}

export function useServices(): AppServices {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useServices must be used within AppProviders");
  return ctx;
}

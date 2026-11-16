"use client";

// Parent setup screen (T025) — FR-001…FR-005: activity, duration (5–120),
// optional age band, tone, 1–8 approved alternatives, two consent switches
// (default off). Validation is domain logic (src/domain/config/validate.ts).

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useServices } from "@/ui/AppProviders";
import { validateConfiguration } from "@/domain/config/validate";
import { ACTIVITY_CATEGORIES, AGE_BANDS, DEFAULTS, TONES } from "@/config/models";
import type { Activity, ParentConfiguration } from "@/domain/types";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { SkeletonCard } from "@/ui/components/ui/Skeleton";
import { Toggle } from "@/ui/components/ui/Toggle";

const CATEGORIES = ACTIVITY_CATEGORIES as unknown as string[];

function makeId(newId: () => string) {
  return newId();
}

export function SetupScreen() {
  const { repos, clock, newId } = useServices();

  const [catalogActivityLabel, setCatalogActivityLabel] = useState("");
  const [catalogCategory, setCatalogCategory] = useState<string>("screens");
  const [catalogSaveRelevant, setCatalogSaveRelevant] = useState(true);

  const [duration, setDuration] = useState<number>(DEFAULTS.defaultDurationMinutes);
  const [threshold, setThreshold] = useState<number>(DEFAULTS.defaultWarningThresholdMinutes);
  const [ageBand, setAgeBand] = useState<string>("");
  const [tone, setTone] = useState<"calm" | "encouraging">("calm");

  const [alternatives, setAlternatives] = useState<Activity[]>([]);
  const [altLabel, setAltLabel] = useState("");
  const [altCategory, setAltCategory] = useState<string>("creative");

  const [cloudFallbackConsent, setCloudFallbackConsent] = useState(false);
  const [cloudAnalysisConsent, setCloudAnalysisConsent] = useState(false);

  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    repos.config.load().then((existing: ParentConfiguration | null) => {
      if (existing) {
        setCatalogActivityLabel(existing.activityCatalog[0]?.label ?? "");
        setCatalogCategory(existing.activityCatalog[0]?.category ?? "screens");
        setCatalogSaveRelevant(existing.activityCatalog[0]?.saveRelevant ?? true);
        setDuration(existing.defaultDurationMinutes);
        setThreshold(existing.warningThresholdMinutes);
        setAgeBand(existing.optionalAgeBand ?? "");
        setTone(existing.tone);
        setAlternatives(existing.approvedAlternatives);
        setCloudFallbackConsent(existing.cloudFallbackConsent);
        setCloudAnalysisConsent(existing.cloudAnalysisConsent);
      }
      setLoaded(true);
    });
  }, [repos]);

  const draft = useMemo<ParentConfiguration | null>(() => {
    if (!loaded) return null;
    if (catalogActivityLabel.trim() === "" || alternatives.length === 0) return null;
    const current: Activity = {
      id: "current-activity", // stable singleton id for the MVP's single screen activity
      label: catalogActivityLabel.trim(),
      category: catalogCategory as never,
      saveRelevant: catalogSaveRelevant,
    };
    return {
      id: "household",
      activityCatalog: [current],
      defaultDurationMinutes: duration,
      warningThresholdMinutes: threshold,
      extensionPolicy: { maxCount: DEFAULTS.maxExtensions, maxMinutesEach: DEFAULTS.maxExtensionMinutes },
      optionalAgeBand: ageBand === "" ? undefined : (ageBand as never),
      tone,
      approvedAlternatives: alternatives,
      cloudFallbackConsent,
      cloudAnalysisConsent,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [loaded, catalogActivityLabel, catalogCategory, catalogSaveRelevant, duration, threshold, ageBand, tone, alternatives, cloudFallbackConsent, cloudAnalysisConsent]);

  const validation = useMemo(() => {
    if (!draft) return { ok: true as const };
    return validateConfiguration(draft, DEFAULTS);
  }, [draft]);

  const errors = validation.ok ? [] : validation.errors;
  const hasError = (code: string) => errors.some((e) => e.code === code);

  async function save() {
    if (!draft || !validation.ok) return;
    const existing = await repos.config.load();
    await repos.config.save({ ...draft, createdAt: existing?.createdAt ?? toLocalIso(clock), updatedAt: toLocalIso(clock) });
    setSaved(true);
  }

  function addAlternative() {
    if (!newId || altLabel.trim() === "" || alternatives.length >= DEFAULTS.maxAlternatives) return;
    setAlternatives((prev) => [...prev, { id: makeId(newId), label: altLabel.trim(), category: altCategory as never, saveRelevant: false }]);
    setAltLabel("");
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Parent setup</PageHeader>
      <p className="mt-1 animate-fade-up text-sm text-muted">
        Everything stays on this device. Cloud features are separate opt-ins, both off by default.
      </p>

      {!loaded && (
        <div className="mt-5 space-y-4" aria-busy="true">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      )}

      {loaded && (
        <>
          <Card className="mt-5">
            <h2 className="text-lg font-bold">Screen activity</h2>
            <label htmlFor="screen-label" className="mt-3 block text-sm font-semibold">
              Activity name (what the child is doing now)
            </label>
            <input
              id="screen-label"
              className="field mt-1"
              value={catalogActivityLabel}
              onChange={(e) => setCatalogActivityLabel(e.target.value)}
              placeholder="Video game"
              maxLength={40}
            />
            {hasError("invalid_label") && (
              <p role="alert" className="mt-1 text-sm text-muted">
                Activity name must be 1–40 characters.
              </p>
            )}
            <label htmlFor="screen-category" className="mt-3 block text-sm font-semibold">
              Category
            </label>
            <select id="screen-category" className="field mt-1" value={catalogCategory} onChange={(e) => setCatalogCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-card px-3 text-sm has-checked:border-primary has-checked:bg-primary-soft">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={catalogSaveRelevant}
                onChange={(e) => setCatalogSaveRelevant(e.target.checked)}
              />
              Ask for a save point before this activity ends
            </label>
          </Card>

          <Card className="mt-5">
            <h2 className="text-lg font-bold">Session timing</h2>
            <label htmlFor="duration" className="mt-3 block text-sm font-semibold">
              Session duration ({DEFAULTS.minDurationMinutes}–{DEFAULTS.maxDurationMinutes} minutes)
            </label>
            <input
              id="duration"
              type="number"
              className="field mt-1"
              min={DEFAULTS.minDurationMinutes}
              max={DEFAULTS.maxDurationMinutes}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
            />
            <label htmlFor="threshold" className="mt-3 block text-sm font-semibold">
              Warning starts ({DEFAULTS.minWarningThresholdMinutes}–{DEFAULTS.maxWarningThresholdMinutes} minutes before the end)
            </label>
            <input
              id="threshold"
              type="number"
              className="field mt-1"
              min={DEFAULTS.minWarningThresholdMinutes}
              max={DEFAULTS.maxWarningThresholdMinutes}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
            <p className="mt-2 text-sm text-muted">
              In-app timers are not device-level enforcement and may not fire while the browser is closed.
            </p>
          </Card>

          <Card className="mt-5">
            <h2 className="text-lg font-bold">Child &amp; tone</h2>
            <label htmlFor="age-band" className="mt-3 block text-sm font-semibold">
              Age band (optional)
            </label>
            <select id="age-band" className="field mt-1" value={ageBand} onChange={(e) => setAgeBand(e.target.value)}>
              <option value="">Not set</option>
              {AGE_BANDS.map((b) => (
                <option key={b} value={b}>
                  {b} years
                </option>
              ))}
            </select>
            <label htmlFor="tone" className="mt-3 block text-sm font-semibold">
              Tone of transition messages
            </label>
            <select id="tone" className="field mt-1" value={tone} onChange={(e) => setTone(e.target.value as "calm" | "encouraging")}>
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t === "calm" ? "Calm" : "Encouraging"}
                </option>
              ))}
            </select>
          </Card>

          <Card className="mt-5">
            <h2 className="text-lg font-bold">
              Approved next activities (1–{DEFAULTS.maxAlternatives})
            </h2>
            <ul className="mt-3 space-y-2">
              {alternatives.map((a) => (
                <li
                  key={a.id}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line bg-card px-3 py-2"
                >
                  <span>
                    {a.label} <span className="text-sm text-muted">({a.category})</span>
                  </span>
                  <Button
                    variant="secondary"
                    onClick={() => setAlternatives((prev) => prev.filter((x) => x.id !== a.id))}
                    aria-label={`Remove ${a.label}`}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
            {alternatives.length === 0 && <p className="mt-2 text-sm text-muted">Add at least one approved next activity.</p>}
            <label htmlFor="alt-label" className="mt-4 block text-sm font-semibold">
              New activity name
            </label>
            <input
              id="alt-label"
              className="field mt-1"
              value={altLabel}
              onChange={(e) => setAltLabel(e.target.value)}
              maxLength={40}
              placeholder="Lego time"
            />
            <label htmlFor="alt-category" className="mt-3 block text-sm font-semibold">
              Category
            </label>
            <select id="alt-category" className="field mt-1" value={altCategory} onChange={(e) => setAltCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Button onClick={addAlternative} disabled={alternatives.length >= DEFAULTS.maxAlternatives} className="mt-4">
              Add activity
            </Button>
            {hasError("duplicate_activity_id") && (
              <p role="alert" className="mt-2 text-sm text-muted">
                Duplicate activity IDs are not allowed.
              </p>
            )}
          </Card>

          <Card className="mt-5" aria-labelledby="consent">
            <h2 id="consent" className="text-lg font-bold">
              Cloud choices
            </h2>
            <p className="mt-1 text-sm text-muted">Optional — both are off by default.</p>

            <div className="mt-4 rounded-2xl border border-line bg-surface-soft/60 p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/50">
              <label className="flex cursor-pointer items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-lg text-white shadow-sm"
                >
                  ☁️
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">Cloud fallback for transition suggestions</span>
                  <span className="block text-sm text-muted">
                    Prefer this device; cloud only if the local AI can&apos;t answer. You always see the source.
                  </span>
                </span>
                <Toggle checked={cloudFallbackConsent} onChange={(e) => setCloudFallbackConsent(e.target.checked)} />
              </label>
              <details className="group mt-2 pl-14 text-sm text-muted">
                <summary className="flex cursor-pointer select-none list-none items-center gap-1 font-semibold text-primary-strong [&::-webkit-details-marker]:hidden">
                  What gets sent?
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
                <p className="mt-1 leading-relaxed">
                  Only the transition context: age band (optional), activity, difficulty, save state, minutes remaining,
                  approved choices, and tone — no names, history, or free text. The app always shows where a result came
                  from. Revoking applies to future requests.
                </p>
              </details>
            </div>

            <div className="mt-3 rounded-2xl border border-line bg-surface-soft/60 p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/50">
              <label className="flex cursor-pointer items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-lg text-white shadow-sm"
                >
                  📊
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">Cloud routine review (on request)</span>
                  <span className="block text-sm text-muted">Sends only counts and summaries — never raw history.</span>
                </span>
                <Toggle checked={cloudAnalysisConsent} onChange={(e) => setCloudAnalysisConsent(e.target.checked)} />
              </label>
              <details className="group mt-2 pl-14 text-sm text-muted">
                <summary className="flex cursor-pointer select-none list-none items-center gap-1 font-semibold text-primary-strong [&::-webkit-details-marker]:hidden">
                  What gets sent?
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
                <p className="mt-1 leading-relaxed">
                  Only aggregate counts, category summaries, the reporting window, and sample size — never raw transition
                  history. Review happens only when you request it. Revoking later applies to future requests only.
                </p>
              </details>
            </div>
          </Card>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button onClick={save} disabled={!draft || !validation.ok}>
              Save setup
            </Button>
            {saved && (
              <p role="status" className="font-semibold">
                ✓ Setup saved
              </p>
            )}
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold transition hover:border-primary/60"
            >
              Back to home
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

function toLocalIso(clock: { now(): number }): string {
  return new Date(clock.now()).toISOString();
}

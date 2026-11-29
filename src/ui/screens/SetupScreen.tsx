"use client";

// Parent setup screen (T025) — FR-001…FR-005: activity, duration (5–120),
// optional age band, tone, 1–8 approved alternatives, two consent switches
// (default off). Validation stays in the domain (src/domain/config/validate.ts);
// this screen only translates its issue codes into plain-language messages.

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  CircleAlert,
  CircleCheck,
  Cloud,
  ListChecks,
  LoaderCircle,
  Plus,
  Save,
  Settings2,
  Smile,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import { useServices } from "@/ui/AppProviders";
import { validateConfiguration } from "@/domain/config/validate";
import type { ConfigIssueCode } from "@/domain/config/validate";
import { ACTIVITY_CATEGORIES, AGE_BANDS, DEFAULTS, TONES } from "@/config/models";
import type { Activity, ParentConfiguration } from "@/domain/types";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { Disclosure } from "@/ui/components/ui/Disclosure";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { StateView } from "@/ui/components/ui/StateView";
import { Toggle } from "@/ui/components/ui/Toggle";

const CATEGORIES = ACTIVITY_CATEGORIES as unknown as string[];

// Friendly copy for every code the domain validator can return. The rules
// themselves are never repeated here — bounds come from the shared DEFAULTS.
const ISSUE_MESSAGES: Record<ConfigIssueCode, string> = {
  duplicate_activity_id: "Each activity needs its own name — one is listed twice.",
  invalid_label: `Give every activity a name between 1 and 40 characters.`,
  invalid_category: "Pick a category from the list for every activity.",
  invalid_duration: `Session length must be a whole number between ${DEFAULTS.minDurationMinutes} and ${DEFAULTS.maxDurationMinutes} minutes.`,
  invalid_threshold: `The warning must start a whole number of minutes between ${DEFAULTS.minWarningThresholdMinutes} and ${DEFAULTS.maxWarningThresholdMinutes} before the end.`,
  invalid_extension_policy: "The extra-time limits need to be within the allowed range.",
  invalid_alternatives_count: `Add between ${DEFAULTS.minAlternatives} and ${DEFAULTS.maxAlternatives} approved next activities.`,
  invalid_tone: "Choose one of the available message tones.",
  invalid_age_band: "Choose an age band from the list, or leave it unset.",
  empty_catalog: "Add the activity your child is doing right now.",
};

function makeId(newId: () => string) {
  return newId();
}

function FieldError({ children }: { children: string }) {
  return (
    <p role="alert" className="mt-1 flex items-start gap-1.5 text-sm text-muted">
      <CircleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
      <span>{children}</span>
    </p>
  );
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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    repos.config
      .load()
      .then((existing: ParentConfiguration | null) => {
        if (cancelled) return;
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

  // Built from the form even when incomplete, so the domain validator can
  // report empty names / missing alternatives instead of hiding the problem.
  const draft = useMemo<ParentConfiguration | null>(() => {
    if (!loaded) return null;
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
  const hasError = (code: ConfigIssueCode) => errors.some((e) => e.code === code);
  const hasFieldError = (code: ConfigIssueCode, fieldPrefix: string) =>
    errors.some((e) => e.code === code && e.field.startsWith(fieldPrefix));
  const issueMessages = validation.ok
    ? []
    : [...new Map(validation.errors.map((e) => [e.code, ISSUE_MESSAGES[e.code]])).values()];

  // Any edit makes the previous "saved" confirmation stale.
  function edited() {
    setSaved(false);
    setSaveError(null);
  }

  async function save() {
    if (!draft || !validation.ok || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const existing = await repos.config.load();
      await repos.config.save({
        ...draft,
        createdAt: existing?.createdAt ?? toLocalIso(clock),
        updatedAt: toLocalIso(clock),
      });
      setSaved(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  function addAlternative() {
    if (!newId || altLabel.trim() === "" || alternatives.length >= DEFAULTS.maxAlternatives) return;
    edited();
    setAlternatives((prev) => [
      ...prev,
      { id: makeId(newId), label: altLabel.trim(), category: altCategory as never, saveRelevant: false },
    ]);
    setAltLabel("");
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-white shadow-sm">
          <Settings2 size={22} />
        </span>
        <div className="min-w-0">
          <PageHeader>Parent setup</PageHeader>
          <p className="mt-1 animate-fade-up text-sm leading-relaxed text-muted">
            Everything stays on this device. Cloud features are separate opt-ins, both off by default.
          </p>
        </div>
      </div>

      {!loaded && !loadError && (
        <div aria-busy="true" className="mt-6">
          <StateView
            icon={<LoaderCircle size={24} className="animate-pulse-soft" />}
            title="Opening your setup…"
            description="Reading your saved choices from this device."
          />
        </div>
      )}

      {loadError && (
        <div role="alert" className="mt-6">
          <StateView
            tone="danger"
            icon={<CircleAlert size={24} />}
            title="Couldn't open your setup"
            description={`Something went wrong while reading your saved settings: ${loadError}`}
            action={
              <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            }
          />
        </div>
      )}

      {loaded && !loadError && (
        <>
          {issueMessages.length > 0 && (
            <div role="alert" className="mt-5">
              <StateView
                tone="warn"
                icon={<CircleAlert size={24} />}
                title="A few things need attention"
                description="Check these before saving — your changes are still here."
                action={
                  <ul className="w-full space-y-1 text-left text-sm text-muted">
                    {issueMessages.map((message) => (
                      <li key={message} className="flex gap-2">
                        <span aria-hidden="true" className="mt-0.5 text-warn">•</span>
                        <span>{message}</span>
                      </li>
                    ))}
                  </ul>
                }
              />
            </div>
          )}

          <Card className="mt-5">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-strong">
                <ListChecks size={20} />
              </span>
              <h2 className="text-lg font-bold">Screen activity</h2>
            </div>
            <label htmlFor="screen-label" className="mt-3 block text-sm font-semibold">
              Activity name (what the child is doing now)
            </label>
            <input
              id="screen-label"
              className="field mt-1"
              value={catalogActivityLabel}
              onChange={(e) => { edited(); setCatalogActivityLabel(e.target.value); }}
              placeholder="Video game"
              maxLength={40}
              aria-invalid={hasFieldError("invalid_label", "activityCatalog") || undefined}
            />
            {hasFieldError("invalid_label", "activityCatalog") && (
              <FieldError>{ISSUE_MESSAGES.invalid_label}</FieldError>
            )}

            <label htmlFor="screen-category" className="mt-3 block text-sm font-semibold">
              Category
            </label>
            <select
              id="screen-category"
              className="field mt-1"
              value={catalogCategory}
              onChange={(e) => { edited(); setCatalogCategory(e.target.value); }}
              aria-invalid={hasFieldError("invalid_category", "activityCatalog") || undefined}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {hasFieldError("invalid_category", "activityCatalog") && (
              <FieldError>{ISSUE_MESSAGES.invalid_category}</FieldError>
            )}

            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-soft px-3 text-sm transition-colors has-checked:border-primary has-checked:bg-primary-soft">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={catalogSaveRelevant}
                onChange={(e) => { edited(); setCatalogSaveRelevant(e.target.checked); }}
              />
              Ask for a save point before this activity ends
            </label>
          </Card>

          <Card className="mt-5">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-strong">
                <Timer size={20} />
              </span>
              <h2 className="text-lg font-bold">Session timing</h2>
            </div>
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
              onChange={(e) => { edited(); setDuration(Number(e.target.value)); }}
              aria-invalid={hasError("invalid_duration") || undefined}
            />
            {hasError("invalid_duration") && <FieldError>{ISSUE_MESSAGES.invalid_duration}</FieldError>}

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
              onChange={(e) => { edited(); setThreshold(Number(e.target.value)); }}
              aria-invalid={hasError("invalid_threshold") || undefined}
            />
            {hasError("invalid_threshold") && <FieldError>{ISSUE_MESSAGES.invalid_threshold}</FieldError>}
            {hasError("invalid_extension_policy") && (
              <FieldError>{ISSUE_MESSAGES.invalid_extension_policy}</FieldError>
            )}
            <p className="mt-2 text-sm leading-relaxed text-muted">
              These are friendly reminders in the app, not device limits. They may not fire while the browser is closed.
            </p>
          </Card>

          <Card className="mt-5">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-strong">
                <Smile size={20} />
              </span>
              <h2 className="text-lg font-bold">Child &amp; tone</h2>
            </div>
            <label htmlFor="age-band" className="mt-3 block text-sm font-semibold">
              Age band (optional)
            </label>
            <select
              id="age-band"
              className="field mt-1"
              value={ageBand}
              onChange={(e) => { edited(); setAgeBand(e.target.value); }}
              aria-invalid={hasError("invalid_age_band") || undefined}
            >
              <option value="">Not set</option>
              {AGE_BANDS.map((b) => (
                <option key={b} value={b}>
                  {b} years
                </option>
              ))}
            </select>
            {hasError("invalid_age_band") && <FieldError>{ISSUE_MESSAGES.invalid_age_band}</FieldError>}

            <label htmlFor="tone" className="mt-3 block text-sm font-semibold">
              Tone of transition messages
            </label>
            <select
              id="tone"
              className="field mt-1"
              value={tone}
              onChange={(e) => { edited(); setTone(e.target.value as "calm" | "encouraging"); }}
              aria-invalid={hasError("invalid_tone") || undefined}
            >
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t === "calm" ? "Calm" : "Encouraging"}
                </option>
              ))}
            </select>
            {hasError("invalid_tone") && <FieldError>{ISSUE_MESSAGES.invalid_tone}</FieldError>}
          </Card>

          <Card className="mt-5">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-strong">
                <Sparkles size={20} />
              </span>
              <h2 className="text-lg font-bold">
                Approved next activities (1–{DEFAULTS.maxAlternatives})
              </h2>
            </div>
            <p className="mt-2 text-sm text-muted">
              Only these choices can be suggested when it&apos;s time to switch. You approve them here.
            </p>
            <ul className="mt-3 space-y-2">
              {alternatives.map((a) => (
                <li
                  key={a.id}
                  className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-soft px-3 py-2"
                >
                  <span className="min-w-0 break-words">
                    {a.label} <span className="text-sm text-muted">({a.category})</span>
                  </span>
                  <Button
                    variant="secondary"
                    onClick={() => { edited(); setAlternatives((prev) => prev.filter((x) => x.id !== a.id)); }}
                    aria-label={`Remove ${a.label}`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
            {hasError("invalid_alternatives_count") && (
              <FieldError>{ISSUE_MESSAGES.invalid_alternatives_count}</FieldError>
            )}
            {hasError("duplicate_activity_id") && (
              <FieldError>{ISSUE_MESSAGES.duplicate_activity_id}</FieldError>
            )}
            {hasError("empty_catalog") && <FieldError>{ISSUE_MESSAGES.empty_catalog}</FieldError>}

            <label htmlFor="alt-label" className="mt-4 block text-sm font-semibold">
              New activity name
            </label>
            <input
              id="alt-label"
              className="field mt-1"
              value={altLabel}
              onChange={(e) => { edited(); setAltLabel(e.target.value); }}
              maxLength={40}
              placeholder="Lego time"
            />
            <label htmlFor="alt-category" className="mt-3 block text-sm font-semibold">
              Category
            </label>
            <select
              id="alt-category"
              className="field mt-1"
              value={altCategory}
              onChange={(e) => { edited(); setAltCategory(e.target.value); }}
              aria-invalid={hasFieldError("invalid_category", "approvedAlternatives") || undefined}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {hasFieldError("invalid_category", "approvedAlternatives") && (
              <FieldError>{ISSUE_MESSAGES.invalid_category}</FieldError>
            )}
            {hasFieldError("invalid_label", "approvedAlternatives") && (
              <FieldError>{ISSUE_MESSAGES.invalid_label}</FieldError>
            )}
            <Button onClick={addAlternative} disabled={alternatives.length >= DEFAULTS.maxAlternatives} className="mt-4">
              <Plus size={17} aria-hidden="true" />
              Add activity
            </Button>
          </Card>

          <Card className="mt-5" aria-labelledby="consent">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-strong">
                <Cloud size={20} />
              </span>
              <h2 id="consent" className="text-lg font-bold">
                Cloud choices
              </h2>
            </div>
            <p className="mt-1 text-sm text-muted">Optional — both are off by default. You can change either one later.</p>

            <div className="mt-4 rounded-2xl border border-line bg-surface-soft p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/40">
              <label className="flex cursor-pointer flex-wrap items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-white shadow-sm"
                >
                  <Cloud size={20} />
                </span>
                <span className="min-w-0 flex-1 basis-52">
                  <span className="block font-bold">Cloud fallback for transition suggestions</span>
                  <span className="block text-sm text-muted">
                    Prefer this device; cloud only if the local AI can&apos;t answer. You always see the source.
                  </span>
                </span>
                <Toggle
                  checked={cloudFallbackConsent}
                  onChange={(e) => { edited(); setCloudFallbackConsent(e.target.checked); }}
                />
              </label>
              <Disclosure title="What gets sent?" className="mt-3">
                Only the transition context: age band (optional), activity, difficulty, save state, minutes remaining,
                approved choices, and tone — no names, history, or free text. The app always shows where a result came
                from. Revoking applies to future requests.
              </Disclosure>
            </div>

            <div className="mt-3 rounded-2xl border border-line bg-surface-soft p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/40">
              <label className="flex cursor-pointer flex-wrap items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-white shadow-sm"
                >
                  <ChartNoAxesCombined size={20} />
                </span>
                <span className="min-w-0 flex-1 basis-52">
                  <span className="block font-bold">Cloud routine review (on request)</span>
                  <span className="block text-sm text-muted">Sends only counts and summaries — never raw history.</span>
                </span>
                <Toggle
                  checked={cloudAnalysisConsent}
                  onChange={(e) => { edited(); setCloudAnalysisConsent(e.target.checked); }}
                />
              </label>
              <Disclosure title="What gets sent?" className="mt-3">
                Only aggregate counts, category summaries, the reporting window, and sample size — never raw transition
                history. Review happens only when you request it. Revoking later applies to future requests only.
              </Disclosure>
            </div>
          </Card>

          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={save} disabled={!draft || !validation.ok || saving}>
                <Save size={17} aria-hidden="true" />
                {saving ? "Saving…" : "Save setup"}
              </Button>
              <LinkButton href="/">
                <ArrowLeft size={16} aria-hidden="true" />
                Back to home
              </LinkButton>
            </div>

            {saved && !saveError && (
              <StateView
                tone="success"
                icon={<CircleCheck size={24} />}
                title="✓ Setup saved"
                description="You're ready to start a session from the home page."
              />
            )}

            {saveError && (
              <div role="alert">
                <StateView
                  tone="danger"
                  icon={<CircleAlert size={24} />}
                  title="Couldn't save your setup"
                  description={`Your changes are still here. Try again: ${saveError}`}
                  action={
                    <Button variant="secondary" onClick={save}>
                      Try again
                    </Button>
                  }
                />
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}

function toLocalIso(clock: { now(): number }): string {
  return new Date(clock.now()).toISOString();
}

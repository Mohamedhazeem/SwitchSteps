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
    <main className="page">
      <h1>Parent setup</h1>
      <p className="muted">Everything stays on this device. Cloud features are separate opt-ins, both off by default.</p>

      <section className="card" aria-labelledby="screen-activity">
        <h2 id="screen-activity">Screen activity</h2>
        <label htmlFor="screen-label">Activity name (what the child is doing now)</label>
        <input
          id="screen-label"
          value={catalogActivityLabel}
          onChange={(e) => setCatalogActivityLabel(e.target.value)}
          placeholder="Video game"
          maxLength={40}
        />
        {hasError("invalid_label") && (
          <p role="alert" className="muted">
            Activity name must be 1–40 characters.
          </p>
        )}
        <label htmlFor="screen-category">Category</label>
        <select id="screen-category" value={catalogCategory} onChange={(e) => setCatalogCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={catalogSaveRelevant}
            onChange={(e) => setCatalogSaveRelevant(e.target.checked)}
            style={{ width: "auto" }}
          />{" "}
          Ask for a save point before this activity ends
        </label>
      </section>

      <section className="card" aria-labelledby="duration-threshold">
        <h2 id="duration-threshold">Session timing</h2>
        <label htmlFor="duration">Session duration ({DEFAULTS.minDurationMinutes}–{DEFAULTS.maxDurationMinutes} minutes)</label>
        <input
          id="duration"
          type="number"
          min={DEFAULTS.minDurationMinutes}
          max={DEFAULTS.maxDurationMinutes}
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
        />
        <label htmlFor="threshold">Warning starts ({DEFAULTS.minWarningThresholdMinutes}–{DEFAULTS.maxWarningThresholdMinutes} minutes before the end)</label>
        <input
          id="threshold"
          type="number"
          min={DEFAULTS.minWarningThresholdMinutes}
          max={DEFAULTS.maxWarningThresholdMinutes}
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
        />
        <p className="muted">In-app timers are not device-level enforcement and may not fire while the browser is closed.</p>
      </section>

      <section className="card" aria-labelledby="child-settings">
        <h2 id="child-settings">Child &amp; tone</h2>
        <label htmlFor="age-band">Age band (optional)</label>
        <select id="age-band" value={ageBand} onChange={(e) => setAgeBand(e.target.value)}>
          <option value="">Not set</option>
          {AGE_BANDS.map((b) => (
            <option key={b} value={b}>
              {b} years
            </option>
          ))}
        </select>
        <label htmlFor="tone">Tone of transition messages</label>
        <select id="tone" value={tone} onChange={(e) => setTone(e.target.value as "calm" | "encouraging")}>
          {TONES.map((t) => (
            <option key={t} value={t}>
              {t === "calm" ? "Calm" : "Encouraging"}
            </option>
          ))}
        </select>
      </section>

      <section className="card" aria-labelledby="alternatives">
        <h2 id="alternatives">Approved next activities (1–{DEFAULTS.maxAlternatives})</h2>
        <ul>
          {alternatives.map((a) => (
            <li key={a.id}>
              {a.label} ({a.category}){" "}
              <button
                className="secondary"
                onClick={() => setAlternatives((prev) => prev.filter((x) => x.id !== a.id))}
                aria-label={`Remove ${a.label}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        {alternatives.length === 0 && <p className="muted">Add at least one approved next activity.</p>}
        <label htmlFor="alt-label">New activity name</label>
        <input id="alt-label" value={altLabel} onChange={(e) => setAltLabel(e.target.value)} maxLength={40} placeholder="Lego time" />
        <label htmlFor="alt-category">Category</label>
        <select id="alt-category" value={altCategory} onChange={(e) => setAltCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button onClick={addAlternative} disabled={alternatives.length >= DEFAULTS.maxAlternatives}>
          Add activity
        </button>
        {hasError("duplicate_activity_id") && (
          <p role="alert" className="muted">
            Duplicate activity IDs are not allowed.
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="consent">
        <h2 id="consent">Cloud choices (both off by default)</h2>
        <label>
          <input
            type="checkbox"
            checked={cloudFallbackConsent}
            onChange={(e) => setCloudFallbackConsent(e.target.checked)}
            style={{ width: "auto" }}
          />{" "}
          Allow cloud fallback for transition suggestions. If enabled, requests prefer this device and may fall back to
          the cloud; the app always shows where a result came from. Sends only the transition context below — no names,
          history, or free text.
        </label>
        <label>
          <input
            type="checkbox"
            checked={cloudAnalysisConsent}
            onChange={(e) => setCloudAnalysisConsent(e.target.checked)}
            style={{ width: "auto" }}
          />{" "}
          Allow aggregate routine review on request. Sends only counts and category summaries for a window you choose —
          never raw transition history. Revoking later applies to future requests only.
        </label>
      </section>

      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button onClick={save} disabled={!draft || !validation.ok}>
          Save setup
        </button>
        {saved && (
          <p role="status" className="status">
            ✓ Setup saved
          </p>
        )}
        <Link href="/" className="chip">
          Back to home
        </Link>
      </div>
    </main>
  );
}

function toLocalIso(clock: { now(): number }): string {
  return new Date(clock.now()).toISOString();
}

# Contract: AI Input/Output Schemas (Transition Coach & Routine Analyst)

**Version**: 1 · **Date**: 2026-11-15 · Binding per spec §Binding Platform & AI Contracts. Schema shapes are data files under `src/prompts/`; property names for SDK configuration follow research.md D2/D6 (verified 2026-11-15).

## 1. Transition Coach — request (Job A)

Single-turn, controlled fields only (FR-020). Prompt builder emits exactly this shape (no names, no history, no free text, no media):

```jsonc
{
  "ageBand": "6-8",                      // optional; omitted when unset (FR-002)
  "currentActivity": { "id": "uuid", "label": "Video game", "category": "creative" },
  "transitionDifficulty": "unknown",     // smooth | bumpy | unknown (clarified 2026-11-15)
  "progressState": "needs_save_point",   // needs_save_point | saved | not_applicable
  "minutesRemaining": 2,                 // app-computed, integer ≥ 0
  "allowedNextActivities": [             // 1–8, from parent allowlist (FR-004)
    { "id": "uuid", "label": "Lego time" }
  ],
  "tone": "calm"                         // calm | encouraging (FR-003)
}
```

Routing (FR-021): `cloudFallbackConsent === true` → hybrid instance, `mode: PREFER_ON_DEVICE`, `inCloudParams.model` set explicitly; else local-only instance, `mode: ONLY_ON_DEVICE` (its thrown unavailability is a failure → template, never a cloud call).

Structured output configuration (verified D6):
- Cloud: `inCloudParams.generationConfig.responseMimeType = "application/json"` + `responseSchema` = §2 schema.
- On-device: `onDeviceParams.promptOptions.responseConstraint` = §2 schema.

## 2. TransitionPlan — response schema

```jsonc
{
  "type": "object",
  "required": ["childLine", "parentLine", "saveCue"],
  "properties": {
    "childLine":   { "type": "string" },   // 10–140 chars, child-facing
    "parentLine":  { "type": "string" },   // 10–160 chars, parent-facing
    "saveCue":     { "type": "string" },   // 10–120 chars; neutral no-save-needed instruction when not applicable
    "suggestedActivityId": { "type": "string" } // optional; MUST match allowedNextActivities[].id (FR-023)
  },
  "additionalProperties": false
}
```

**Runtime validation (FR-022, FR-026) — fail → template + `TEMPLATE` provenance:**
1. Safe parse; malformed/truncated = failure.
2. Required fields present; length bounds; no extra properties.
3. `suggestedActivityId`, if present, ∈ current allowlist; otherwise drop the suggestion (plan text may stand) — the ID never auto-selects.
4. Content safety: reject shaming, threats, guilt, punishment, diagnoses, clinically framed or coercive wording (validator heuristics + deterministic test fixtures); discard without asking a model to judge itself.
5. Plain-text rendering only (FR-027).

**Provenance (FR-024, research D3):** hybrid (`PREFER_*`) response → `result.response.inferenceSource` (`ON_DEVICE`/`IN_CLOUD`); strict local-only → `local_only`; cloud-only analyst → `cloud_only`; absent/unrecognised → `not_confirmed` → UI "Source not confirmed".

## 3. Routine Analyst — request payload (Job B, aggregate-only, FR-030)

Sent only when: separate consent on ∧ explicit parent action ∧ gate passed (FR-031). Instance: `mode: ONLY_IN_CLOUD`, explicit `inCloudParams.model`.

```jsonc
{
  "windowDays": 7,                       // 7 | 14 | 30 (clarified 2026-11-15)
  "window": { "startDate": "2026-11-09", "endDate": "2026-11-15", "timezone": "Europe/Berlin" },
  "eligibleCompletedCount": 12,
  "distinctActiveDays": 5,
  "countsByOutcome": { "completed": 12, "extended": 4, "cancelled": 1, "abandoned": 0 },
  "countsByCurrentActivityCategory": { "creative": 8, "reading": 4 },
  "countsByNextActivityCategory": { "physical": 6, "quiet": 6 },
  "countsByTimeOfDayBucket": { "morning": 3, "afternoon": 5, "evening": 4 },
  "savePointUsageCount": 9,
  "advanceChoiceUsageCount": 7,
  "sampleSize": 12
}
```

No raw events, timelines, identifiers, or free-form text. Size-bounded (all fields enumerable; payload serialized ≤ 8 KB in tests).

## 4. RoutineReport — response schema (FR-032, FR-033)

```jsonc
{
  "type": "object",
  "required": ["summary", "patterns", "experiment", "uncertaintyStatement"],
  "properties": {
    "summary":               { "type": "string" },  // ≤400, neutral
    "patterns": {                                   // ≤3 items
      "type": "array", "maxItems": 3,
      "items": { "type": "object", "required": ["description", "supportingCount"],
                 "properties": { "description": { "type": "string" }, "supportingCount": { "type": "integer" } } }
    },
    "experiment":            { "type": "string" },  // ≤300, exactly one low-risk routine experiment
    "uncertaintyStatement":  { "type": "string" }   // ≤300, required
  },
  "additionalProperties": false
}
```

Validation rejects (not displays): causal claims ("causes", "because of", "guaranteed"), diagnoses, certainty framing. Qualified wording required ("may be associated with", "worth trying"). Failure at any stage → local descriptive summary + retry; never fabricate (FR-034). Idempotency: `requestId` reused across retries (FR-035).

## 5. Minimal-data gate (FR-031, clarified)

`eligibleCompletedCount >= 8 && distinctActiveDays >= 3` over the selected window, computed locally from the `aggregates` pipeline. Below gate: no model call; UI shows current counts + product-threshold wording.

"use client";

// TransitionSuggestion (Slice 10) — presents validated model output as a
// suggestion, never as an application command (FR-022; AGENTS.md §5). The AI
// lines are plain text inside a labelled group; there is no button, link, or
// heading named by model output, and the provenance chip carries its verbatim
// label (never colour alone).

import type { TransitionPlanResult } from "@/domain/types";
import { provenancePresentation } from "@/ui/provenance";

export const SUGGESTION_NOTE =
  "These are suggestions from the model — not instructions or commands from SwitchSteps. You choose what to say and do; the app never acts on them.";

export function TransitionSuggestion({ result }: { result: TransitionPlanResult }) {
  const p = provenancePresentation(result.provenance);
  return (
    <div className="suggestion" role="group" aria-label="Suggested wording">
      <span className="chip source" data-tone={p.tone}>
        <span aria-hidden="true">{p.icon}</span> {p.label}
      </span>
      <p className="suggestion-note">{SUGGESTION_NOTE}</p>
      <p>
        <strong>For the child:</strong> {result.plan.childLine}
      </p>
      <p>
        <strong>For the parent:</strong> {result.plan.parentLine}
      </p>
      <p>
        <strong>Save cue:</strong> {result.plan.saveCue}
      </p>
    </div>
  );
}
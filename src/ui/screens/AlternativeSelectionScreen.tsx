"use client";

// Alternative selection + explicit completion (T028) — FR-012/013: only
// parent-approved activities; selecting is NOT completing; completion requires
// the explicit "We started this activity" confirmation.

import { useEffect, useState } from "react";
import type { Activity } from "@/domain/types";

export interface AlternativeSelectionProps {
  approved: Activity[];
  selectedId?: string;
  onSelect: (activityId: string) => void;
  onComplete: () => void;
  completing?: boolean;
}

export function AlternativeSelectionScreen({ approved, selectedId, onSelect, onComplete, completing }: AlternativeSelectionProps) {
  const [confirming, setConfirming] = useState(false);
  // EC-32: a single approved alternative is the implicit choice.
  const selectedId0 = selectedId ?? (approved.length === 1 ? approved[0]!.id : undefined);
  const selected = approved.find((a) => a.id === selectedId0);
  const select = (id: string) => {
    if (id !== selectedId) onSelect(id);
  };

  // EC-32: with exactly one approved alternative the choice is implicit, but it
  // must still be recorded so the explicit completion has a selection (FR-013).
  useEffect(() => {
    if (approved.length === 1 && !selectedId) {
      onSelect(approved[0]!.id);
    }
  }, [approved, selectedId, onSelect]);

  if (!confirming) {
    return (
      <section className="card" aria-labelledby="choose-next">
        <h2 id="choose-next">What&apos;s next? (parent-approved choices)</h2>
        {approved.length === 1 ? (
          <p className="muted">
            One option is approved: <strong>{approved[0]?.label}</strong>
          </p>
        ) : (
          <fieldset>
            <legend className="muted">Choose one</legend>
            {approved.map((a) => (
              <label key={a.id} style={{ display: "block", margin: "0.4rem 0" }}>
                <input
                  type="radio"
                  name="next-activity"
                  value={a.id}
                  checked={selectedId === a.id}
                  onChange={() => select(a.id)}
                  style={{ width: "auto", marginRight: "0.5rem" }}
                />
                {a.label} ({a.category})
              </label>
            ))}
          </fieldset>
        )}
        {selected && (
          <button data-primary-action onClick={() => setConfirming(true)}>Continue with “{selected.label}”</button>
        )}
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="confirm-started" role="alertdialog" aria-label="Confirm transition">
      <h2 id="confirm-started">Did the next activity start?</h2>
      <p>
        SwitchSteps counts a transition as complete only when you confirm that{" "}
        <strong>{selected?.label}</strong> actually started. It cannot see other apps.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        <button onClick={onComplete} disabled={completing}>
          {completing ? "Recording…" : "We started this activity"}
        </button>
        <button className="secondary" onClick={() => setConfirming(false)}>
          Not yet — go back
        </button>
      </div>
    </section>
  );
}

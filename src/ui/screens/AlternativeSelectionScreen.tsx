"use client";

// Alternative selection + explicit completion (T028) — FR-012/013: only
// parent-approved activities; selecting is NOT completing; completion requires
// the explicit "We started this activity" confirmation.
//
// Slice 10: the completion confirmation is an inline dialog that moves focus
// into itself on open and restores focus to the Continue trigger on close.

import { useEffect, useRef, useState } from "react";
import type { Activity } from "@/domain/types";
import { useDialogFocus } from "@/ui/useDialogFocus";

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

  const continueRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(confirming, continueRef);

  // EC-32: with exactly one approved alternative the choice is implicit, but it
  // must still be recorded so the explicit completion has a selection (FR-013).
  useEffect(() => {
    if (approved.length === 1 && !selectedId) {
      onSelect(approved[0]!.id);
    }
  }, [approved, selectedId, onSelect]);

  return (
    <section className="card" aria-labelledby="choose-next">
      <h2 id="choose-next">What&apos;s next? (parent-approved choices)</h2>

      <div hidden={confirming}>
        {approved.length === 1 ? (
          <p className="muted">
            One option is approved: <strong>{approved[0]?.label}</strong>
          </p>
        ) : (
          <fieldset>
            <legend className="muted">Choose one</legend>
            {approved.map((a) => (
              <label key={a.id} className="radio-row">
                <input
                  type="radio"
                  name="next-activity"
                  value={a.id}
                  checked={selectedId === a.id}
                  onChange={() => select(a.id)}
                />
                {a.label} ({a.category})
              </label>
            ))}
          </fieldset>
        )}
        {selected && (
          <button data-primary-action ref={continueRef} onClick={() => setConfirming(true)}>
            Continue with &ldquo;{selected.label}&rdquo;
          </button>
        )}
      </div>

      {confirming && (
        <div className="confirm" role="alertdialog" aria-label="Confirm transition" tabIndex={-1} ref={dialogRef}>
          <h2 id="confirm-started">Did the next activity start?</h2>
          <p>
            SwitchSteps counts a transition as complete only when you confirm that{" "}
            <strong>{selected?.label}</strong> actually started. It cannot see other apps.
          </p>
          <div className="button-row">
            <button onClick={onComplete} disabled={completing}>
              {completing ? "Recording…" : "We started this activity"}
            </button>
            <button className="secondary" onClick={() => setConfirming(false)}>
              Not yet — go back
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
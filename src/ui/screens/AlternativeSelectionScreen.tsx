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
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";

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
    <Card className="mt-5" aria-labelledby="choose-next">
      <h2 id="choose-next" className="text-lg font-bold">
        What&apos;s next? (parent-approved choices)
      </h2>

      <div hidden={confirming}>
        {approved.length === 1 ? (
          <p className="mt-2 text-muted">
            One option is approved: <strong className="text-fg">{approved[0]?.label}</strong>
          </p>
        ) : (
          <fieldset className="mt-3">
            <legend className="text-sm text-muted">Choose one</legend>
            <div className="mt-2 space-y-2">
              {approved.map((a) => (
                <label
                  key={a.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-card px-3 transition hover:border-primary/60 has-checked:border-primary has-checked:bg-primary-soft"
                >
                  <input
                    type="radio"
                    name="next-activity"
                    value={a.id}
                    checked={selectedId === a.id}
                    onChange={() => select(a.id)}
                    className="size-5 accent-primary"
                  />
                  {a.label} ({a.category})
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {selected && (
          <div className="mt-4">
            <Button data-primary-action ref={continueRef} onClick={() => setConfirming(true)} className="w-full sm:w-auto">
              Continue with &ldquo;{selected.label}&rdquo;
            </Button>
          </div>
        )}
      </div>

      {confirming && (
        <div
          className="animate-fade-in mt-4 rounded-xl border-2 border-fg bg-card p-4"
          role="alertdialog"
          aria-label="Confirm transition"
          tabIndex={-1}
          ref={dialogRef}
        >
          <h2 className="text-lg font-bold">Did the next activity start?</h2>
          <p className="mt-2 text-sm">
            SwitchSteps counts a transition as complete only when you confirm that{" "}
            <strong>{selected?.label}</strong> actually started. It cannot see other apps.
          </p>
          <div className="btn-row mt-4">
            <Button onClick={onComplete} disabled={completing}>
              {completing ? "Recording…" : "We started this activity"}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Not yet — go back
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

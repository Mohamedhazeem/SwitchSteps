"use client";

// Alternative selection + explicit completion (T028) — FR-012/013: only
// parent-approved activities; selecting is NOT completing; completion requires
// the explicit "We started this activity" confirmation.
//
// The completion confirmation is an inline dialog that moves focus into itself
// on open and restores focus to the Continue trigger on close.

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleCheck, ListChecks, Sparkles } from "lucide-react";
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
    <Card className="mt-5 bg-linear-to-br from-card to-primary-soft/25" aria-labelledby="choose-next">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="choose-next" className="flex items-center gap-2 text-lg font-bold">
          <Sparkles size={20} aria-hidden="true" className="shrink-0 text-primary" />
          What&apos;s next?
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary-strong">
          <ListChecks size={13} aria-hidden="true" />
          3 of 4 · Next activity
        </span>
      </div>

      <div hidden={confirming}>
        {approved.length === 1 ? (
          <p className="mt-3 text-muted">
            <CircleCheck size={17} aria-hidden="true" className="mr-1 inline-block align-[-3px] text-primary" />
            One option is approved: <strong className="text-fg">{approved[0]?.label}</strong>
          </p>
        ) : (
          <fieldset className="mt-3">
            <legend className="text-sm text-muted">Choose the activity you agreed on</legend>
            <div className="mt-2 space-y-2">
              {approved.map((a) => (
                <label
                  key={a.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-card px-3 py-2 transition-[border-color,background-color,box-shadow] duration-150 hover:border-primary/60 hover:shadow-sm has-checked:border-primary has-checked:bg-primary-soft"
                >
                  <input
                    type="radio"
                    name="next-activity"
                    value={a.id}
                    checked={selectedId === a.id}
                    onChange={() => select(a.id)}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <Sparkles size={16} aria-hidden="true" className="shrink-0 text-primary" />
                  <span className="min-w-0 break-words">
                    {a.label} <span className="text-muted">({a.category})</span>
                  </span>
                  {selectedId === a.id && <Check size={17} aria-hidden="true" className="ml-auto shrink-0 text-primary" />}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <p className="mt-3 text-xs text-muted">
          Picking a choice doesn&apos;t start it — you&apos;ll confirm that next.
        </p>
        {selected && (
          <div className="mt-4">
            <Button
              data-primary-action
              ref={continueRef}
              onClick={() => setConfirming(true)}
              className="max-w-full !whitespace-normal break-words sm:w-auto"
            >
              Continue with &ldquo;{selected.label}&rdquo;
              <ArrowRight size={17} aria-hidden="true" className="shrink-0" />
            </Button>
          </div>
        )}
      </div>

      {confirming && (
        <div
          className="animate-pop mt-4 rounded-xl border-2 border-fg bg-card p-4"
          role="alertdialog" aria-modal="true"
          aria-label="Confirm transition"
          tabIndex={-1}
          ref={dialogRef}
        >
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <CircleCheck size={20} aria-hidden="true" className="shrink-0 text-primary" />
            Did the next activity start?
          </h2>
          <p className="mt-2 text-sm">
            We only count a transition as complete when you confirm that <strong>{selected?.label}</strong> actually
            started. SwitchSteps can&apos;t see other apps.
          </p>
          <div className="btn-row mt-4">
            <Button onClick={onComplete} disabled={completing}>
              <Check size={17} aria-hidden="true" />
              {completing ? "Recording…" : "We started this activity"}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              <ArrowLeft size={16} aria-hidden="true" />
              Not yet — go back
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

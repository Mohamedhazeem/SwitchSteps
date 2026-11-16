"use client";

// Save-point acknowledgement (T028) — FR-011: explicit saved / not applicable /
// unable to save; "unable to save" requires an explicit acknowledgement.
//
// Slice 10: the "proceed without saving" confirmation is an inline dialog that
// moves focus into itself on open and restores focus to the trigger on close.

import { useRef, useState } from "react";
import { useDialogFocus } from "@/ui/useDialogFocus";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";

export interface SavePointProps {
  activityLabel: string;
  onConfirm: (state: "saved" | "not_applicable") => void;
  onAcknowledgeNotPossible: () => void;
}

export function SavePointScreen({ activityLabel, onConfirm, onAcknowledgeNotPossible }: SavePointProps) {
  const [showNotPossibleConfirm, setShowNotPossibleConfirm] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(showNotPossibleConfirm, triggerRef);

  return (
    <Card className="mt-5" aria-labelledby="save-point">
      <h2 id="save-point" className="text-lg font-bold">
        Save-point check
      </h2>

      {/* Base step stays mounted (hidden while the dialog is open) so focus can
          return to the trigger when the dialog closes. */}
      <div hidden={showNotPossibleConfirm}>
        <p className="mt-2">
          Before <strong>{activityLabel}</strong> ends: is there progress in the game/app that should be saved now?
        </p>
        <p className="mt-1 text-sm text-muted">SwitchSteps cannot verify that another app saved — you decide.</p>
        <div className="btn-row mt-4">
          <Button data-primary-action onClick={() => onConfirm("saved")}>
            We saved the progress
          </Button>
          <Button variant="secondary" onClick={() => onConfirm("not_applicable")}>
            Nothing to save
          </Button>
          <Button variant="secondary" ref={triggerRef} onClick={() => setShowNotPossibleConfirm(true)}>
            We can&apos;t save right now
          </Button>
        </div>
      </div>

      {showNotPossibleConfirm && (
        <div
          className="animate-fade-in mt-4 rounded-xl border-2 border-fg bg-card p-4"
          role="alertdialog"
          aria-label="Proceed without saving"
          tabIndex={-1}
          ref={dialogRef}
        >
          <h2 className="text-lg font-bold">Proceed without saving?</h2>
          <p className="mt-2 text-sm">
            Progress may be lost if it isn&apos;t saved. SwitchSteps can&apos;t save it for you. Continue without saving?
          </p>
          <div className="btn-row mt-4">
            <Button variant="danger" onClick={onAcknowledgeNotPossible}>
              Yes, continue without saving
            </Button>
            <Button variant="secondary" onClick={() => setShowNotPossibleConfirm(false)}>
              Go back
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

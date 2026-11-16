"use client";

// Save-point acknowledgement (T028) — FR-011: explicit saved / not applicable /
// unable to save; "unable to save" requires an explicit acknowledgement.
//
// Slice 10: the "proceed without saving" confirmation is an inline dialog that
// moves focus into itself on open and restores focus to the trigger on close.

import { useRef, useState } from "react";
import { useDialogFocus } from "@/ui/useDialogFocus";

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
    <section className="card" aria-labelledby="save-point">
      <h2 id="save-point">Save-point check</h2>

      {/* Base step stays mounted (hidden while the dialog is open) so focus can
          return to the trigger when the dialog closes. */}
      <div hidden={showNotPossibleConfirm}>
        <p>
          Before <strong>{activityLabel}</strong> ends: is there progress in the game/app that should be saved now?
        </p>
        <p className="muted">SwitchSteps cannot verify that another app saved — you decide.</p>
        <div className="button-row">
          <button data-primary-action onClick={() => onConfirm("saved")}>
            We saved the progress
          </button>
          <button className="secondary" onClick={() => onConfirm("not_applicable")}>
            Nothing to save
          </button>
          <button className="secondary" ref={triggerRef} onClick={() => setShowNotPossibleConfirm(true)}>
            We can&apos;t save right now
          </button>
        </div>
      </div>

      {showNotPossibleConfirm && (
        <div
          className="confirm"
          role="alertdialog"
          aria-label="Proceed without saving"
          tabIndex={-1}
          ref={dialogRef}
        >
          <h2 id="save-not-possible">Proceed without saving?</h2>
          <p>
            Progress may be lost if it isn&apos;t saved. SwitchSteps can&apos;t save it for you. Continue without saving?
          </p>
          <div className="button-row">
            <button className="danger" onClick={onAcknowledgeNotPossible}>
              Yes, continue without saving
            </button>
            <button className="secondary" onClick={() => setShowNotPossibleConfirm(false)}>
              Go back
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
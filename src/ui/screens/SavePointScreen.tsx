"use client";

// Save-point acknowledgement (T028) — FR-011: explicit saved / not applicable /
// unable to save; "unable to save" requires an explicit acknowledgement.
//
// The "proceed without saving" confirmation is an inline dialog that moves
// focus into itself on open and restores focus to the trigger on close.

import { useRef, useState } from "react";
import { ArrowLeft, Check, CircleAlert, Save, TriangleAlert } from "lucide-react";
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
    <Card className="mt-5 bg-linear-to-br from-card to-primary-soft/25" aria-labelledby="save-point">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="save-point" className="flex items-center gap-2 text-lg font-bold">
          <Save size={20} aria-hidden="true" className="shrink-0 text-primary" />
          Save-point check
        </h2>
      </div>

      {/* Base step stays mounted (hidden while the dialog is open) so focus can
          return to the trigger when the dialog closes. */}
      <div hidden={showNotPossibleConfirm}>
        <p className="mt-3">
          Before <strong>{activityLabel}</strong> ends, is there progress worth saving?
        </p>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
          <CircleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          We can&apos;t check other apps — you decide.
        </p>
        <div className="btn-row mt-4">
          <Button data-primary-action onClick={() => onConfirm("saved")}>
            <Check size={17} aria-hidden="true" />
            We saved the progress
          </Button>
          <Button variant="secondary" onClick={() => onConfirm("not_applicable")}>
            Nothing to save
          </Button>
          <Button variant="secondary" ref={triggerRef} onClick={() => setShowNotPossibleConfirm(true)}>
            <CircleAlert size={16} aria-hidden="true" />
            We can&apos;t save right now
          </Button>
        </div>
      </div>

      {showNotPossibleConfirm && (
        <div
          className="animate-pop mt-4 rounded-xl border-2 border-fg bg-card p-4"
          role="alertdialog" aria-modal="true"
          aria-label="Proceed without saving"
          tabIndex={-1}
          ref={dialogRef}
        >
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <TriangleAlert size={20} aria-hidden="true" className="shrink-0 text-warn" />
            Proceed without saving?
          </h2>
          <p className="mt-2 text-sm">
            Progress may be lost if it isn&apos;t saved. We can&apos;t save it for you — continue anyway?
          </p>
          <div className="btn-row mt-4">
            <Button variant="danger" onClick={onAcknowledgeNotPossible}>
              <TriangleAlert size={16} aria-hidden="true" />
              Yes, continue without saving
            </Button>
            <Button variant="secondary" onClick={() => setShowNotPossibleConfirm(false)}>
              <ArrowLeft size={16} aria-hidden="true" />
              Go back
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

"use client";

// Save-point acknowledgement (T028) — FR-011: explicit saved / not applicable /
// unable to save; "unable to save" requires an explicit acknowledgement.

import { useState } from "react";

export interface SavePointProps {
  activityLabel: string;
  onConfirm: (state: "saved" | "not_applicable") => void;
  onAcknowledgeNotPossible: () => void;
}

export function SavePointScreen({ activityLabel, onConfirm, onAcknowledgeNotPossible }: SavePointProps) {
  const [showNotPossibleConfirm, setShowNotPossibleConfirm] = useState(false);

  if (!showNotPossibleConfirm) {
    return (
      <section className="card" aria-labelledby="save-point">
        <h2 id="save-point">Save-point check</h2>
        <p>
          Before <strong>{activityLabel}</strong> ends: is there progress in the game/app that should be saved now?
        </p>
        <p className="muted">SwitchSteps cannot verify that another app saved — you decide.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <button data-primary-action onClick={() => onConfirm("saved")}>We saved the progress</button>
          <button className="secondary" onClick={() => onConfirm("not_applicable")}>
            Nothing to save
          </button>
          <button className="secondary" onClick={() => setShowNotPossibleConfirm(true)}>
            We can&apos;t save right now
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="save-not-possible" role="alertdialog" aria-label="Proceed without saving">
      <h2 id="save-not-possible">Proceed without saving?</h2>
      <p>
        Progress may be lost if it isn&apos;t saved. SwitchSteps can&apos;t save it for you. Continue without saving?
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        <button className="danger" onClick={onAcknowledgeNotPossible}>
          Yes, continue without saving
        </button>
        <button className="secondary" onClick={() => setShowNotPossibleConfirm(false)}>
          Go back
        </button>
      </div>
    </section>
  );
}

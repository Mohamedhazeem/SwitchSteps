// Slice 10 — AI output is a suggestion, never an application command (FR-022,
// AGENTS.md §5): model text is rendered as plain text with a provenance chip
// and an explicit note. No heading or button is ever named by AI output.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TransitionSuggestion, SUGGESTION_NOTE } from "@/ui/components/TransitionSuggestion";
import type { TransitionPlanResult } from "@/domain/types";

const result: TransitionPlanResult = {
  provenance: "on_device",
  plan: {
    childLine: "Time to save your game and get ready for Lego time.",
    parentLine: "Offer a calm heads-up, then move to the next activity.",
    saveCue: "Save your progress now.",
    suggestedActivityId: "alt-1",
  },
};

describe("TransitionSuggestion (Slice 10)", () => {
  it("renders the model wording as text with its verbatim source label", () => {
    render(<TransitionSuggestion result={result} />);
    expect(screen.getByText(/ON DEVICE · Generated on this device/)).toBeInTheDocument();
    expect(screen.getByText(/Time to save your game/)).toBeInTheDocument();
    expect(screen.getByText(/Offer a calm heads-up/)).toBeInTheDocument();
    expect(screen.getByText(/Save your progress now/)).toBeInTheDocument();
  });

  it("states the output is a suggestion, not an application command", () => {
    render(<TransitionSuggestion result={result} />);
    expect(screen.getByText(SUGGESTION_NOTE)).toBeInTheDocument();
  });

  it("never exposes AI text as an interactive control or heading (not a command)", () => {
    render(<TransitionSuggestion result={result} />);
    expect(screen.queryByRole("button", { name: /Time to save your game/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Time to save your game/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: /Time to save your game/ })).toBeNull();
    expect(screen.getByRole("group", { name: "Suggested wording" })).toBeInTheDocument();
  });

  it("shows the template source honestly", () => {
    render(<TransitionSuggestion result={{ ...result, provenance: "template" }} />);
    expect(screen.getByText(/TEMPLATE · Deterministic fallback/)).toBeInTheDocument();
  });
});
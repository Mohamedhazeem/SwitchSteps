// T119 (FR-020): the one-tap difficulty control on the transition card is a
// generation-time input only. Selecting a value must not change workflow state
// or trigger a request by itself; the chosen value is passed into BOTH the
// template and hybrid generation requests. Output remains plain text.
// Also guards FR-007: the approved choice set stays frozen within a selection step.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Clock } from "@/domain/ports";
import type { ParentConfiguration, Session, TransitionPlanResult } from "@/domain/types";

vi.mock("@/ui/AppProviders", () => ({ useServices: vi.fn() }));
vi.mock("@/application/generateTransitionPlan", () => ({ generateTransitionPlan: vi.fn() }));
vi.mock("@/application/sessionLifecycle", () => ({
  dispatchTransition: vi.fn(),
  shouldTransitionToWarning: vi.fn(() => false),
}));
vi.mock("@/adapters/platform/availability", () => ({ probeLocalModelAvailability: vi.fn() }));

import type { AppServices } from "@/ui/AppProviders";
import { useServices } from "@/ui/AppProviders";
import { generateTransitionPlan } from "@/application/generateTransitionPlan";
import { dispatchTransition, shouldTransitionToWarning } from "@/application/sessionLifecycle";
import { probeLocalModelAvailability } from "@/adapters/platform/availability";
import { ActiveSessionScreen } from "@/ui/screens/ActiveSessionScreen";

const mockedUseServices = vi.mocked(useServices);
const mockedGenerate = vi.mocked(generateTransitionPlan);
const mockedDispatch = vi.mocked(dispatchTransition);
const mockedShouldWarn = vi.mocked(shouldTransitionToWarning);
const mockedProbe = vi.mocked(probeLocalModelAvailability);

const NOW = 1_700_000_000_000;
const clock: Clock = {
  now: () => NOW,
  localDate: () => ({ isoDate: "2026-11-29", year: 2026, month: 11, day: 29, hour: 12 }),
  timezone: () => "UTC",
  utcOffsetMinutes: () => 0,
};

const session: Session = {
  sessionId: "session-1",
  activityId: "act-screens",
  activityLabel: "Tablet game",
  plannedDurationMinutes: 5,
  extensionMinutes: 0,
  endTimestamp: NOW + 5 * 60_000,
  state: "ALTERNATIVE_SELECTION",
  extensionCount: 0,
  difficulty: "unknown",
  saveState: "not_applicable",
  // Avoid the single-alternative auto-select effect dispatching on mount.
  selectedAlternativeId: "alt-1",
};

const config: ParentConfiguration = {
  id: "household",
  activityCatalog: [{ id: "act-screens", label: "Tablet game", category: "screens", saveRelevant: true }],
  defaultDurationMinutes: 30,
  warningThresholdMinutes: 2,
  extensionPolicy: { maxCount: 2, maxMinutesEach: 15 },
  tone: "calm",
  approvedAlternatives: [{ id: "alt-1", label: "Lego", category: "creative", saveRelevant: false }],
  cloudFallbackConsent: false,
  cloudAnalysisConsent: false,
  schemaVersion: 1,
  createdAt: "2026-11-29T12:00:00+00:00",
  updatedAt: "2026-11-29T12:00:00+00:00",
};

const planResult: TransitionPlanResult = {
  provenance: "template",
  plan: {
    childLine: "Save your game, then let's build something.",
    parentLine: "Offer a calm prompt and wait for a save confirmation.",
    saveCue: "Save your progress now.",
  },
};

const configLoad = vi.fn().mockResolvedValue(config);
const sessionActive = vi.fn().mockResolvedValue(session);
const templateGeneratePlan = vi.fn().mockResolvedValue(planResult);

const services = {
  repos: {
    config: { load: configLoad },
    sessions: { active: sessionActive },
  },
  clock,
  templatePlanner: {
    generatePlan: templateGeneratePlan,
    readiness: vi.fn(),
    prepare: vi.fn(),
  },
  plannerFor: () => ({
    generatePlan: vi.fn().mockResolvedValue(planResult),
    readiness: vi.fn(),
    prepare: vi.fn(),
  }),
  newId: () => "test-id",
} as unknown as AppServices;

beforeEach(() => {
  vi.clearAllMocks();
  mockedUseServices.mockReturnValue(services);
  mockedProbe.mockResolvedValue("available");
  mockedShouldWarn.mockReturnValue(false);
  mockedDispatch.mockResolvedValue({ ok: true, session, events: [] });
  mockedGenerate.mockResolvedValue(planResult);
  configLoad.mockResolvedValue(config);
  sessionActive.mockResolvedValue(session);
  templateGeneratePlan.mockResolvedValue(planResult);
});

async function renderDifficultyGroup() {
  render(<ActiveSessionScreen />);
  return await screen.findByRole("group", { name: "Transition difficulty" });
}

describe("Transition difficulty control (T119 / FR-020)", () => {
  it("renders with 'unknown' selected by default, visibly and by aria-pressed", async () => {
    const group = await renderDifficultyGroup();
    expect(within(group).getByRole("button", { name: "Unknown" })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "Unknown" })).toHaveClass("bg-primary");
    expect(within(group).getByRole("button", { name: "Smooth" })).toHaveAttribute("aria-pressed", "false");
    expect(within(group).getByRole("button", { name: "Smooth" })).toHaveClass("bg-transparent");
    expect(within(group).getByRole("button", { name: "Bumpy" })).toHaveAttribute("aria-pressed", "false");
  });

  it("one tap changes the selection and the visible selected style to 'bumpy'", async () => {
    const group = await renderDifficultyGroup();
    fireEvent.click(within(group).getByRole("button", { name: "Bumpy" }));
    expect(within(group).getByRole("button", { name: "Bumpy" })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "Bumpy" })).toHaveClass("bg-primary");
    expect(within(group).getByRole("button", { name: "Unknown" })).toHaveAttribute("aria-pressed", "false");
    expect(within(group).getByRole("button", { name: "Unknown" })).toHaveClass("bg-transparent");
    expect(within(group).getByRole("button", { name: "Smooth" })).toHaveAttribute("aria-pressed", "false");
  });

  it("selection alone triggers no generation request and no workflow dispatch", async () => {
    const group = await renderDifficultyGroup();
    fireEvent.click(within(group).getByRole("button", { name: "Bumpy" }));
    expect(mockedGenerate).not.toHaveBeenCalled();
    expect(mockedDispatch).not.toHaveBeenCalled();
  });

  it("passes the selected difficulty to the hybrid generation request", async () => {
    const group = await renderDifficultyGroup();
    fireEvent.click(within(group).getByRole("button", { name: "Bumpy" }));
    fireEvent.click(screen.getByRole("button", { name: /Show transition suggestion/i }));
    await waitFor(() => expect(mockedGenerate).toHaveBeenCalledTimes(1));
    expect(mockedGenerate.mock.calls[0]![1].request.difficulty).toBe("bumpy");
    expect(mockedDispatch).not.toHaveBeenCalled();
  });

  it("passes the selected difficulty to the template generation request", async () => {
    const group = await renderDifficultyGroup();
    fireEvent.click(within(group).getByRole("button", { name: "Smooth" }));
    fireEvent.click(screen.getByRole("button", { name: /Use template instead/i }));
    await waitFor(() => expect(templateGeneratePlan).toHaveBeenCalledTimes(1));
    expect(templateGeneratePlan.mock.calls[0]![0]!.difficulty).toBe("smooth");
  });

  it("invalidates a displayed plan when difficulty changes, without a new AI call", async () => {
    const group = await renderDifficultyGroup();
    fireEvent.click(screen.getByRole("button", { name: /Show transition suggestion/i }));
    await waitFor(() => expect(screen.getByText(/Save your game, then/)).toBeInTheDocument());

    fireEvent.click(within(group).getByRole("button", { name: "Bumpy" }));
    expect(screen.queryByText(/Save your game, then/)).not.toBeInTheDocument();
    expect(mockedGenerate).toHaveBeenCalledTimes(1);
  });

  it("keeps the displayed choice set frozen across a config refresh (FR-007)", async () => {
    const updated = {
      ...config,
      approvedAlternatives: [{ id: "alt-2", label: "Puzzle", category: "quiet", saveRelevant: false }],
    };
    configLoad.mockResolvedValueOnce(config).mockResolvedValueOnce(updated);

    render(<ActiveSessionScreen />);
    expect(await screen.findByText("Lego")).toBeInTheDocument();

    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(configLoad).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Lego")).toBeInTheDocument();
    expect(screen.queryByText("Puzzle")).not.toBeInTheDocument();
    expect(mockedDispatch).not.toHaveBeenCalled();
  });
});

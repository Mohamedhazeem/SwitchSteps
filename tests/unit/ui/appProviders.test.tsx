// Slice 3 edge test — IndexedDB disabled/unavailable at startup: AppProviders
// shows the explicit recovery state ("No data has been lost") instead of a
// blank screen or crash (EC-28, FR-037).
import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { AppProviders } from "@/ui/AppProviders";

vi.mock("@/adapters/storage/repositories", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/adapters/storage/repositories")>();
  return {
    ...actual,
    defaultRepositories: vi.fn(),
  };
});

import { defaultRepositories } from "@/adapters/storage/repositories";

const mockedOpen = vi.mocked(defaultRepositories);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AppProviders storage-recovery state (EC-28, FR-037)", () => {
  it("shows the explicit recovery message when IndexedDB cannot open", async () => {
    mockedOpen.mockRejectedValue(new Error("QuotaExceededError: storage full"));
    render(
      <AppProviders>
        <p>child</p>
      </AppProviders>,
    );
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Storage problem" })).toBeVisible();
    });
    expect(screen.getByText(/No data has been lost/)).toBeVisible();
    expect(screen.getByText(/reload to retry/i)).toBeVisible();
    expect(screen.queryByText("child")).not.toBeInTheDocument(); // children not rendered in failure state
  });

  it("renders children normally once repositories open", async () => {
    mockedOpen.mockResolvedValue(await createInMemoryRepositories());
    render(
      <AppProviders>
        <p>child</p>
      </AppProviders>,
    );
    await waitFor(() => {
      expect(screen.getByText("child")).toBeVisible();
    });
  });
});

async function createInMemoryRepositories() {
  // Local import to avoid polluting the mock factory.
  const { createInMemoryRepositories: make } = await import("@/adapters/storage/memory");
  return make();
}

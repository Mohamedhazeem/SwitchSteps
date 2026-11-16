// Global test setup: in-memory IndexedDB for storage adapters, deterministic clock hooks.
import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Unmount React trees between tests (vitest globals are off, so RTL's
// automatic cleanup does not run on its own).
afterEach(() => {
  cleanup();
});
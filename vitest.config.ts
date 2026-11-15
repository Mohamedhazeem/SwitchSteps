import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx", "tests/integration/**/*.test.ts"],
    setupFiles: ["./tests/setup.ts"],
    exclude: ["tests/e2e/**", "node_modules/**"],
  },
  resolve: {
    alias: {
      "@/domain": path.resolve(import.meta.dirname, "src/domain"),
      "@/application": path.resolve(import.meta.dirname, "src/application"),
      "@/adapters": path.resolve(import.meta.dirname, "src/adapters"),
      "@/config": path.resolve(import.meta.dirname, "src/config"),
      "@/prompts": path.resolve(import.meta.dirname, "src/prompts"),
      "@/ui": path.resolve(import.meta.dirname, "src/ui"),
    },
  },
});

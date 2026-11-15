import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/**", ".next/**", "out/**", "tests/e2e/**", "next-env.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}", "tests/**/*.ts"],
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    // Constitution Principles VII (Clean Architecture) + VIII: the domain and
    // application layers stay framework-free — no React, Next, Firebase,
    // browser-storage, or adapter imports. Ports are the only boundary.
    files: ["src/domain/**/*.ts", "src/application/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react-dom", "next", "next/*", "firebase", "firebase/*", "idb"],
              message: "Domain/application layers must stay framework-free (constitution VII).",
            },
            {
              group: ["@/adapters", "@/adapters/*", "@/ui", "@/ui/*"],
              message: "Domain/application layers depend only on ports, never adapters or UI (constitution VII).",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        { name: "window", message: "Inject a platform port instead of using browser globals in domain/application code." },
        { name: "document", message: "Inject a platform port instead of using browser globals in domain/application code." },
        { name: "indexedDB", message: "Use storage ports; IndexedDB is an adapter concern." },
        { name: "localStorage", message: "Use storage ports; web storage is an adapter concern." },
      ],
    },
  },
);

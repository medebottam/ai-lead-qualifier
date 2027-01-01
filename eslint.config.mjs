import eslint from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import nextVitals from "eslint-config-next/core-web-vitals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([
    "**/node_modules/**",
    "**/.next/**",
    "**/.trigger/**",
    "**/next-env.d.ts",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
  ]),
  eslint.configs.recommended,
  // Next.js and React rules, for the web app only.
  ...nextVitals.map((config) => ({ ...config, files: ["web/**/*.{ts,tsx}"] })),
  { files: ["web/**/*.{ts,tsx}"], settings: { next: { rootDir: "web/" } } },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // All logging goes through a structured logger so nothing sensitive slips out.
      "no-console": "error",
      "@typescript-eslint/no-explicit-any": "error",
      // A leading underscore marks a value that is left out on purpose.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // The command-line runner and the web logger are the places that print.
    files: ["tools/run-local.ts", "web/lib/server/logger.ts"],
    rules: { "no-console": "off" },
  },
  {
    // Tests watch the console to check what gets logged.
    files: ["tests/**/*.ts"],
    rules: { "no-console": "off" },
  },
  prettier,
);

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Remove once the first tests exist.
    passWithNoTests: true,
  },
});

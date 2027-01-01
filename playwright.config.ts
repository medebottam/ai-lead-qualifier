import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

/**
 * Browser tests against the production build. The tests answer the API calls themselves, so
 * no keys, no Trigger.dev and no model calls are involved.
 */
export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    // On a developer's Windows machine Edge is already there; CI installs Chromium.
    channel: process.env.CI || process.platform !== "win32" ? undefined : "msedge",
  },
  webServer: {
    command: `npm run build && npm run start --workspace web -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

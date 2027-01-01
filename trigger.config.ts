import { additionalFiles } from "@trigger.dev/build/extensions/core";
import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({
  // An identifier, not a secret. It is written here because the CLI does not read .env
  // before loading this file. If you fork this repo, set TRIGGER_PROJECT_REF to your own.
  project: process.env.TRIGGER_PROJECT_REF ?? "proj_wpwveayapzpadwflsetl",
  runtime: "node-24",
  dirs: ["./trigger"],
  maxDuration: 120,
  // Makes the working directory the same locally and deployed, so file paths behave alike.
  legacyDevProcessCwdBehaviour: false,
  retries: {
    // Retry locally too, so failures behave the way they will in production.
    enabledInDev: true,
    default: {
      maxAttempts: 3,
      factor: 2,
      minTimeoutInMs: 1_000,
      maxTimeoutInMs: 10_000,
      randomize: true,
    },
  },
  build: {
    // The workflow is read at runtime, so it has to ship with the task.
    extensions: [additionalFiles({ files: ["workflows/**"] })],
  },
});

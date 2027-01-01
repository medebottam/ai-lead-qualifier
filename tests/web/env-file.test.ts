/** Pins the advice in web/.env.example to how Next.js actually reads the file. */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import nextEnv from "@next/env";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Made up, with the characters that cause trouble.
const PASSWORD = "Ab$cd#ef$12";

let dir: string;

function load(line: string): string | undefined {
  writeFileSync(join(dir, ".env.local"), `${line}\n`);
  nextEnv.loadEnvConfig(dir, true, { info: () => {}, error: () => {} }, true);
  return process.env.APP_PASSWORD;
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "env-file-"));
  // Next.js ignores .env.local under test, which is what Vitest calls itself.
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APP_PASSWORD", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe("a password with $ and # in .env.local", () => {
  it("is read exactly when quoted with each $ escaped", () => {
    expect(load(`APP_PASSWORD='${PASSWORD.replaceAll("$", "\\$")}'`)).toBe(PASSWORD);
  });

  it("is silently changed when written as it is", () => {
    // `#` starts a comment and `$` refers to another setting.
    const loaded = load(`APP_PASSWORD=${PASSWORD}`);

    expect(loaded).toBeDefined();
    expect(loaded).not.toBe(PASSWORD);
  });
});

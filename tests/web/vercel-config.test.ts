import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("Vercel build", () => {
  // Vercel works inside web/, where npm installs only the web app's own packages. The build
  // also compiles tools/ and trigger/, which need the packages listed at the repository root.
  it("installs from the repository root, as CI does", async () => {
    const file = new URL("../../web/vercel.json", import.meta.url);
    const config: unknown = JSON.parse(await readFile(file, "utf8"));

    expect(config).toMatchObject({ installCommand: "cd .. && npm ci" });
  });
});

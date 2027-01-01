import { describe, expect, it } from "vitest";
import { requireEnv } from "../../tools/env";
import { ConfigError } from "../../tools/errors";

describe("requireEnv", () => {
  it("returns the requested values", () => {
    expect(requireEnv(["A"], { A: "1", B: "2" })).toEqual({ A: "1" });
  });

  it("names every missing or blank variable without printing values", () => {
    const read = () => requireEnv(["A", "B", "C"], { A: "secret-value", B: "  " });

    expect(read).toThrow(ConfigError);
    expect(read).toThrow("Missing environment variables: B, C");
    expect(read).not.toThrow(/secret-value/);
  });
});

import { describe, expect, it } from "vitest";
import cold from "../leads/cold.json";
import hot from "../leads/hot.json";
import warm from "../leads/warm.json";
import { LeadSchema } from "../../tools/schema";

describe("sample leads", () => {
  it.each([
    ["hot", hot],
    ["warm", warm],
    ["cold", cold],
  ])("the %s sample is a valid lead", (_name, sample) => {
    expect(LeadSchema.safeParse(sample).success).toBe(true);
  });
});

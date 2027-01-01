import { describe, expect, it } from "vitest";
import cold from "../leads/cold.json";
import hot from "../leads/hot.json";
import warm from "../leads/warm.json";
import payload from "../payloads/hot.json";
import { LeadSchema } from "../../tools/schema";

describe("sample leads", () => {
  it("the task payload carries the same lead as the hot sample", () => {
    expect(payload.lead).toEqual(hot);
  });

  it.each([
    ["hot", hot],
    ["warm", warm],
    ["cold", cold],
  ])("the %s sample is a valid lead", (_name, sample) => {
    expect(LeadSchema.safeParse(sample).success).toBe(true);
  });
});

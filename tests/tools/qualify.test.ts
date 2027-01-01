import { describe, expect, it } from "vitest";
import { InvalidLeadError } from "../../tools/errors";
import { qualifyLead } from "../../tools/qualify";
import { fakeClaude } from "../helpers/fake-claude";
import { assessmentWith, lead } from "../helpers/fixtures";

const workflow = "# Test workflow instructions";

describe("qualifyLead", () => {
  it("validates, assesses and scores a lead", async () => {
    const { client } = fakeClaude({ text: JSON.stringify(assessmentWith([30, 25, 20, 15, 10])) });

    const { qualification, usage } = await qualifyLead(lead, { client, workflow });

    expect(qualification.verdict).toBe("hot");
    expect(qualification.totalScore).toBe(100);
    expect(usage).toEqual({ model: "claude-sonnet-5-6", inputTokens: 900, outputTokens: 300 });
  });

  it("never calls Claude for invalid input", async () => {
    const { client, requests } = fakeClaude({});
    const attempt = qualifyLead({ ...lead, need: "" }, { client, workflow });

    await expect(attempt).rejects.toThrow(InvalidLeadError);
    await expect(attempt).rejects.toThrow("need");
    expect(requests).toHaveLength(0);
  });
});

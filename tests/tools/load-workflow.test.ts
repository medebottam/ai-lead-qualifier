import { describe, expect, it } from "vitest";
import { ConfigError } from "../../tools/errors";
import { loadWorkflow } from "../../tools/load-workflow";
import { CRITERIA } from "../../tools/schema";

describe("loadWorkflow", () => {
  it("loads the qualification workflow", async () => {
    await expect(loadWorkflow()).resolves.toContain("# Workflow: qualify a sales lead");
  });

  // The rubric is written twice (prose for the model, numbers for the code), so keep them in step.
  it.each(CRITERIA)("states the same points for $label as the code", async ({ label, max }) => {
    const workflow = await loadWorkflow();

    expect(workflow).toMatch(new RegExp(`\\|\\s*${label}\\s*\\|\\s*${max}\\s*\\|`));
  });

  it("fails with a configuration error when the file is missing", async () => {
    await expect(loadWorkflow("workflows/nope.md")).rejects.toThrow(ConfigError);
  });
});

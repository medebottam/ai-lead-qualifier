import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ConfigError } from "./errors";

export const WORKFLOW_PATH = "workflows/qualify-lead.md";

/**
 * Reads the workflow that instructs the model. The path is relative to the working
 * directory, which is the project root locally and the bundle root on Trigger.dev.
 *
 * @throws {ConfigError} if the file is missing or empty, so the model never runs without
 * its instructions.
 */
export async function loadWorkflow(path: string = WORKFLOW_PATH): Promise<string> {
  let workflow: string;
  try {
    workflow = await readFile(resolve(process.cwd(), path), "utf8");
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ConfigError(`Cannot read workflow file ${path}: ${reason}`);
  }

  if (workflow.trim() === "") {
    throw new ConfigError(`Workflow file ${path} is empty`);
  }
  return workflow;
}

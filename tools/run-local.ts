/**
 * Qualifies one lead from a JSON file, without Trigger.dev. Useful for tuning the workflow.
 * Each run is a real, billed Claude call.
 *
 *   npm run qualify -- tests/leads/hot.json
 */
import { readFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { requireEnv } from "./env";
import { AssessmentError, ConfigError, InvalidLeadError } from "./errors";
import { loadWorkflow } from "./load-workflow";
import { qualifyLead } from "./qualify";

async function readLeadFile(path: string | undefined): Promise<unknown> {
  if (!path) {
    throw new ConfigError("Usage: npm run qualify -- <lead.json>");
  }
  try {
    return JSON.parse(await readFile(path, "utf8")) as unknown;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ConfigError(`Cannot read lead file ${path}: ${reason}`);
  }
}

/** Turns any failure into one plain line, without a stack trace. */
function describeFailure(error: unknown): string {
  if (error instanceof InvalidLeadError) {
    return Object.entries(error.fieldErrors)
      .map(([field, message]) => `${field}: ${message}`)
      .join("\n");
  }
  if (error instanceof ConfigError || error instanceof AssessmentError) return error.message;
  if (error instanceof Anthropic.AuthenticationError) return "Anthropic rejected the API key.";
  if (error instanceof Anthropic.APIError) return `Claude API error: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}

try {
  const input = await readLeadFile(process.argv[2]);
  const { ANTHROPIC_API_KEY } = requireEnv(["ANTHROPIC_API_KEY"]);
  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const { qualification, usage } = await qualifyLead(input, {
    client,
    workflow: await loadWorkflow(),
  });

  console.log(JSON.stringify(qualification, null, 2));
  console.log(
    `\n${usage.model}: ${usage.inputTokens} input tokens, ${usage.outputTokens} output tokens`,
  );
} catch (error) {
  console.error(describeFailure(error));
  process.exitCode = 1;
}

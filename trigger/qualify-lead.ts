/**
 * The Trigger.dev task behind the "Analyze" button. It only wires things together: the work
 * is in `tools/`. What it adds is deciding which failures are worth retrying, and logging.
 */
import Anthropic from "@anthropic-ai/sdk";
import { AbortTaskRunError, logger, task } from "@trigger.dev/sdk";
import { z } from "zod";
import type { AssessDeps } from "../tools/assess-lead";
import { requireEnv } from "../tools/env";
import { AssessmentError, ConfigError, InvalidLeadError } from "../tools/errors";
import { loadWorkflow } from "../tools/load-workflow";
import { qualifyLead } from "../tools/qualify";
import type { Lead, Qualification } from "../tools/schema";

export interface QualifyPayload {
  lead: Lead;
  /** Ties the run to the web request that started it, for reading logs. */
  requestId: string;
}

// Runs can also be started by hand from the dashboard or CLI, so the payload is not trusted.
const PayloadSchema = z.object({
  lead: z.unknown(),
  requestId: z.string().max(100).catch("unknown"),
});

// HTTP statuses in the 400s that are worth another try; the rest will fail the same way again.
const TEMPORARY_CLIENT_ERRORS = [408, 409, 429];

/** True when running the same lead again cannot succeed. */
function isPermanent(error: unknown): boolean {
  if (error instanceof ConfigError || error instanceof InvalidLeadError) return true;
  if (error instanceof AssessmentError) return !error.retryable;
  if (error instanceof Anthropic.APIError) {
    const status = error.status as number | undefined;
    // No status means the request never got an answer, such as a timeout.
    if (status === undefined) return false;
    return status >= 400 && status < 500 && !TEMPORARY_CLIENT_ERRORS.includes(status);
  }
  return false;
}

async function createDeps(): Promise<AssessDeps> {
  const { ANTHROPIC_API_KEY } = requireEnv(["ANTHROPIC_API_KEY"]);
  return {
    client: new Anthropic({ apiKey: ANTHROPIC_API_KEY }),
    workflow: await loadWorkflow(),
  };
}

/**
 * Runs one qualification. Separate from the task definition so tests can supply a faked
 * Claude client.
 *
 * @throws {AbortTaskRunError} for permanent failures, which stops Trigger.dev retrying.
 * @throws the original error for temporary failures, so the run is retried.
 */
export async function runQualification(
  payload: unknown,
  getDeps: () => Promise<AssessDeps> = createDeps,
): Promise<Qualification> {
  const startedAt = Date.now();
  const envelope = PayloadSchema.safeParse(payload);
  const requestId = envelope.success ? envelope.data.requestId : "unknown";

  // Logs carry IDs and numbers only. Lead fields are personal data.
  logger.info("Qualification started", { requestId });

  try {
    if (!envelope.success) {
      throw new InvalidLeadError({ form: "The payload must be an object with a lead" });
    }

    const { qualification, usage } = await qualifyLead(envelope.data.lead, await getDeps());

    logger.info("Qualification finished", {
      requestId,
      verdict: qualification.verdict,
      totalScore: qualification.totalScore,
      durationMs: Date.now() - startedAt,
      ...usage,
    });
    return qualification;
  } catch (error) {
    const permanent = isPermanent(error);
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error";

    logger.error("Qualification failed", {
      requestId,
      reason,
      permanent,
      durationMs: Date.now() - startedAt,
    });

    if (permanent) throw new AbortTaskRunError(reason);
    throw error;
  }
}

export const qualifyLeadTask = task({
  id: "qualify-lead",
  // Seconds. A run that hangs is stopped and reported instead of waiting forever.
  maxDuration: 120,
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1_000,
    maxTimeoutInMs: 10_000,
    randomize: true,
  },
  // Caps how many leads are assessed at once, which also caps how fast money can be spent.
  concurrency: { total: 5 },
  run: (payload: QualifyPayload) => runQualification(payload),
});

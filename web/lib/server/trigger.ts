/** The only place the web app talks to Trigger.dev. Runs on the server. */
import { createHash } from "node:crypto";
import { ApiError, runs, tasks } from "@trigger.dev/sdk";
// Types only: the task's code must not be bundled into the web app.
import type { qualifyLeadTask } from "../../../trigger/qualify-lead";
import { type Lead, QualificationSchema, type RunState } from "../../../tools/schema";
import { RequestError } from "./http";

const TASK_ID = "qualify-lead";
const TIMEOUT_MS = 10_000;

const FAILURE_MESSAGES: Record<string, string> = {
  FAILED: "The analysis failed. Try again.",
  CRASHED: "The analysis stopped unexpectedly. Try again.",
  SYSTEM_FAILURE: "The analysis service had a problem. Try again.",
  TIMED_OUT: "The analysis took too long and was stopped. Try again.",
  CANCELED: "The analysis was cancelled.",
  EXPIRED: "The analysis never started. The analysis service may be offline.",
};

const QUEUED_STATUSES = ["QUEUED", "DEQUEUED", "PENDING_VERSION", "DELAYED"];

/** Puts a time limit on a Trigger.dev call and turns its errors into ones the caller knows. */
async function callTrigger<T>(work: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("Trigger.dev timed out")), TIMEOUT_MS);
  });

  try {
    return await Promise.race([work, timeout]);
  } catch (error) {
    const status = error instanceof ApiError ? error.status : undefined;
    if (status === 404) throw new RequestError("not_found", { cause: error });
    // A rejected key is our setup problem, not an outage.
    const code = status === 401 || status === 403 ? "not_configured" : "upstream_unavailable";
    throw new RequestError(code, { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

// A repeat within the key TTL can be answered with a dead run. This bounds the search for a
// free key.
const MAX_START_ATTEMPTS = 5;

/**
 * Starts a qualification run and returns its ID.
 *
 * The same lead sent again within the TTL returns the first run, so a double click is billed
 * once. If that run is dead, a new key is derived from it and a fresh run is started:
 * Trigger.dev documents releasing the key for failed runs, but not for cancelled, expired or
 * timed out ones.
 */
export async function startQualification(lead: Lead, requestId: string): Promise<string> {
  const fingerprint = createHash("sha256").update(JSON.stringify(lead)).digest("hex");
  let idempotencyKey = `lead-${fingerprint}`;

  for (let attempt = 0; attempt < MAX_START_ATTEMPTS; attempt++) {
    const handle: { id: string; isCached?: boolean } = await callTrigger(
      tasks.trigger<typeof qualifyLeadTask>(
        TASK_ID,
        { lead, requestId },
        {
          idempotencyKey,
          idempotencyKeyTTL: "5m",
          // A run that no worker picks up is dropped instead of running hours later.
          ttl: "5m",
        },
      ),
    );
    if (!handle.isCached) return handle.id;

    const earlier = await callTrigger(runs.retrieve(handle.id));
    if (!(earlier.status in FAILURE_MESSAGES)) return handle.id;
    idempotencyKey = `lead-${fingerprint}-after-${handle.id}`;
  }

  throw new RequestError("upstream_unavailable");
}

/**
 * Reads where a run has got to. Task error details stay on the server.
 *
 * @throws {RequestError} `not_found` for an unknown run or a run of any other task.
 */
export async function getRunState(runId: string): Promise<RunState> {
  // Checked first so that nothing unexpected ends up in the request to Trigger.dev.
  if (!/^run_[a-z0-9]{8,64}$/i.test(runId)) throw new RequestError("not_found");

  const run = await callTrigger(runs.retrieve(runId));
  if (run.taskIdentifier !== TASK_ID) throw new RequestError("not_found");

  const status: string = run.status;
  if (status === "COMPLETED") {
    // The task may be a different deployed version from this app, so check the shape.
    const result = QualificationSchema.safeParse(run.output);
    return result.success
      ? { status: "completed", result: result.data }
      : { status: "failed", message: "The result could not be read. Try again." };
  }

  const failure = FAILURE_MESSAGES[status];
  if (failure) return { status: "failed", message: failure };

  // Any status this app does not know about is treated as still in progress.
  return { status: "pending", phase: QUEUED_STATUSES.includes(status) ? "queued" : "running" };
}

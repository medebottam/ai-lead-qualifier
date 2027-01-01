import type { Qualification } from "../../../tools/schema";
import { ApiRequestError, getRun } from "./api";

export type PollOutcome =
  | { kind: "completed"; result: Qualification }
  | { kind: "failed"; message: string }
  | { kind: "timeout" }
  | { kind: "aborted" };

export interface PollOptions {
  signal?: AbortSignal | undefined;
  intervalMs?: number;
  timeoutMs?: number;
  onPhase?: (phase: "queued" | "running") => void;
}

/** Asking again cannot change these answers. */
const FINAL_CODES = ["unauthorized", "not_found", "not_configured", "invalid_input"];
const MAX_CONSECUTIVE_ERRORS = 3;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
  });

/**
 * Asks about a run until it finishes, fails, takes too long or is aborted.
 *
 * @throws {ApiRequestError} on a final answer such as a wrong password, or after three
 * failed requests in a row. A single dropped request is ignored.
 */
export async function pollRun(
  runId: string,
  password: string,
  { signal, intervalMs = 2_000, timeoutMs = 120_000, onPhase }: PollOptions,
): Promise<PollOutcome> {
  const deadline = Date.now() + timeoutMs;
  let errors = 0;

  while (!signal?.aborted) {
    try {
      const state = await getRun(runId, password, signal);
      errors = 0;
      if (state.status === "completed") return { kind: "completed", result: state.result };
      if (state.status === "failed") return { kind: "failed", message: state.message };
      onPhase?.(state.phase);
    } catch (error) {
      if (signal?.aborted) break;
      errors += 1;
      const final = error instanceof ApiRequestError && FINAL_CODES.includes(error.error.code);
      if (final || errors >= MAX_CONSECUTIVE_ERRORS) throw error;
    }

    if (Date.now() >= deadline) return { kind: "timeout" };
    await sleep(intervalMs, signal);
  }
  return { kind: "aborted" };
}

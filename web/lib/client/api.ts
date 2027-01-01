/** The browser's calls to this app's API. Every failure comes out as an `ApiRequestError`. */
import { type ApiError, ApiErrorSchema, type Lead, RunStateSchema } from "../../../tools/schema";
import type { RunState } from "../../../tools/schema";

const REQUEST_TIMEOUT_MS = 15_000;

export class ApiRequestError extends Error {
  override readonly name = "ApiRequestError";

  constructor(readonly error: ApiError) {
    super(error.message);
  }
}

const failure = (code: ApiError["code"], message: string) =>
  new ApiRequestError({ code, message, requestId: "" });

const unreadable = () => failure("internal_error", "The server sent an unexpected answer.");

async function request(
  path: string,
  password: string,
  init: { method?: string; body?: string; signal?: AbortSignal | undefined },
): Promise<unknown> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(path, {
      method: init.method ?? "GET",
      body: init.body ?? null,
      headers: {
        "content-type": "application/json",
        "x-app-password": encodeURIComponent(password),
      },
      signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
    });
  } catch {
    throw failure("upstream_unavailable", "Could not reach the server. Check your connection.");
  }

  // A crashed or overloaded host can answer with an HTML page instead of JSON.
  const body: unknown = await response.json().catch(() => undefined);
  if (response.ok) return body;

  const parsed = ApiErrorSchema.safeParse(body);
  throw parsed.success ? new ApiRequestError(parsed.data) : unreadable();
}

export async function submitLead(lead: Lead, password: string): Promise<{ runId: string }> {
  const body = await request("/api/analyze", password, {
    method: "POST",
    body: JSON.stringify(lead),
  });
  const runId = (body as { runId?: unknown } | undefined)?.runId;
  if (typeof runId !== "string") throw unreadable();
  return { runId };
}

export async function getRun(
  runId: string,
  password: string,
  signal?: AbortSignal,
): Promise<RunState> {
  const body = await request(`/api/analyze/${encodeURIComponent(runId)}`, password, { signal });
  const parsed = RunStateSchema.safeParse(body);
  if (!parsed.success) throw unreadable();
  return parsed.data;
}

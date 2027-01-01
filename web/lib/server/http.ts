/** Shared request handling: one error shape, a size limit, and no unhandled failures. */
import { randomUUID } from "node:crypto";
import { ConfigError } from "../../../tools/errors";
import type { ApiError, ErrorCode } from "../../../tools/schema";
import { log } from "./logger";

const ERRORS: Record<ErrorCode, { status: number; message: string }> = {
  invalid_input: { status: 400, message: "Check the highlighted fields and try again." },
  unauthorized: { status: 401, message: "That password is not right." },
  payload_too_large: { status: 413, message: "That is too much text. Shorten it and try again." },
  not_found: { status: 404, message: "We could not find that analysis." },
  not_configured: { status: 503, message: "The app is not set up completely yet." },
  upstream_unavailable: {
    status: 502,
    message: "The analysis service is not responding. Try again in a moment.",
  },
  internal_error: { status: 500, message: "Something went wrong. Try again." },
};

/** A failure with a known answer for the caller. */
export class RequestError extends Error {
  override readonly name = "RequestError";

  constructor(
    readonly code: ErrorCode,
    readonly options: { fieldErrors?: Record<string, string>; cause?: unknown } = {},
  ) {
    super(code, { cause: options.cause });
  }
}

export function json(body: unknown, status = 200): Response {
  // Results are private to the person who asked, so nothing may cache them.
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

/** Reads a JSON body, stopping as soon as it grows past `maxBytes`. */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  let size = 0;

  const reader = request.body?.getReader();
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    size += part.value.byteLength;
    if (size > maxBytes) {
      await reader?.cancel();
      throw new RequestError("payload_too_large");
    }
    chunks.push(part.value);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new RequestError("invalid_input");
  }
}

/** What is safe to log about an error: its type and HTTP status, not its contents. */
function describeCause(cause: unknown): { cause?: string; causeStatus?: number } {
  if (!(cause instanceof Error)) return {};
  const status = (cause as { status?: unknown }).status;
  return { cause: cause.name, causeStatus: typeof status === "number" ? status : undefined };
}

/**
 * Runs a route and turns anything it throws into an error response, so a request can never
 * end in a stack trace or a hang.
 */
export async function handleRequest(
  route: string,
  run: (requestId: string) => Promise<Response>,
): Promise<Response> {
  const requestId = randomUUID();
  try {
    return await run(requestId);
  } catch (error) {
    let code: ErrorCode = "internal_error";
    let fieldErrors: Record<string, string> | undefined;

    if (error instanceof RequestError) {
      code = error.code;
      fieldErrors = error.options.fieldErrors;
      log.error("Request failed", { route, requestId, code, ...describeCause(error.cause) });
    } else if (error instanceof ConfigError) {
      code = "not_configured";
      // Names of settings are safe to log and are what the owner needs to see.
      log.error("Request failed", { route, requestId, code, missing: error.missing });
    } else {
      log.error("Unexpected error", { route, requestId, code, ...describeCause(error) });
    }

    const body: ApiError = { code, message: ERRORS[code].message, requestId, fieldErrors };
    return json(body, ERRORS[code].status);
  }
}

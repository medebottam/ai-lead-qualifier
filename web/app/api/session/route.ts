import { requireEnv } from "../../../../tools/env";
import { endSession, hasSession, startSession } from "../../../lib/server/auth";
import { handleRequest, json, readJsonBody } from "../../../lib/server/http";
import { log } from "../../../lib/server/logger";

const MAX_BODY_BYTES = 2_000;

const withCookie = (cookie: string) =>
  new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store", "set-cookie": cookie },
  });

const password = () => requireEnv(["APP_PASSWORD"]).APP_PASSWORD;

/** Says whether this browser is signed in. The page cannot read the cookie itself. */
export function GET(request: Request): Promise<Response> {
  return handleRequest("GET /api/session", () =>
    Promise.resolve(json({ signedIn: hasSession(request, password()) })),
  );
}

/** Signs in. */
export function POST(request: Request): Promise<Response> {
  return handleRequest("POST /api/session", async (requestId) => {
    const body = await readJsonBody(request, MAX_BODY_BYTES);
    const given = (body as { password?: unknown } | null)?.password;
    const cookie = startSession(request, given, password());
    log.info("Signed in", { requestId });
    return withCookie(cookie);
  });
}

/** Signs out. */
export function DELETE(request: Request): Promise<Response> {
  return handleRequest("DELETE /api/session", () =>
    Promise.resolve(withCookie(endSession(request))),
  );
}

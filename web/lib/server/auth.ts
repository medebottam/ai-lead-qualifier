import { createHash, timingSafeEqual } from "node:crypto";
import { requireEnv } from "../../../tools/env";
import { RequestError } from "./http";

// Hashing first gives equal lengths, so the comparison takes the same time for any guess.
const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Checks the shared password and that the server can reach Trigger.dev. The browser
 * URI-encodes the password because HTTP headers cannot carry most non-English characters.
 *
 * @throws {ConfigError} if the server's settings are missing.
 * @throws {RequestError} `unauthorized` if the password is missing or wrong.
 */
export function requireAccess(request: Request): void {
  const { APP_PASSWORD } = requireEnv(["APP_PASSWORD", "TRIGGER_SECRET_KEY"]);

  let given = "";
  try {
    given = decodeURIComponent(request.headers.get("x-app-password") ?? "");
  } catch {
    // A malformed encoding is just a wrong password.
  }

  if (!timingSafeEqual(digest(given), digest(APP_PASSWORD))) {
    throw new RequestError("unauthorized");
  }
}

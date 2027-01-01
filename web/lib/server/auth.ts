/**
 * Owner-only access. The password is entered once; after that the browser holds a signed,
 * expiring cookie, so the password itself is never stored anywhere in the browser.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { requireEnv } from "../../../tools/env";
import { RequestError } from "./http";

const COOKIE = "lq_session";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

// Hashing first gives equal lengths, so the comparison takes the same time for any guess.
const digest = (value: string) => createHash("sha256").update(value).digest();
const matches = (given: string, expected: string) =>
  timingSafeEqual(digest(given), digest(expected));

// Signed with the password, so changing the password signs everyone out.
const sign = (expires: string, password: string) =>
  createHmac("sha256", password).update(`lead-qualifier-session:${expires}`).digest("base64url");

function cookie(request: Request, value: string, maxAge: number): string {
  // Secure on the deployed site. Plain HTTP only happens on a developer's own machine.
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure}`;
}

/** Whether the request carries an unexpired session signed with the current password. */
export function hasSession(request: Request, password: string): boolean {
  const value = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);

  const [expires = "", signature = ""] = value?.split(".") ?? [];
  return Number(expires) > Date.now() && matches(signature, sign(expires, password));
}

/**
 * Checks the password and returns the cookie that signs the browser in.
 *
 * @throws {RequestError} `unauthorized` if the password is wrong.
 */
export function startSession(request: Request, given: unknown, password: string): string {
  if (typeof given !== "string" || !matches(given, password)) {
    throw new RequestError("unauthorized");
  }
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return cookie(request, `${expires}.${sign(expires, password)}`, SESSION_SECONDS);
}

export const endSession = (request: Request): string => cookie(request, "", 0);

/**
 * Checks that the caller is signed in and that the server can reach Trigger.dev.
 *
 * @throws {ConfigError} if the server's settings are missing.
 * @throws {RequestError} `unauthorized` if the caller is not signed in.
 */
export function requireAccess(request: Request): void {
  const { APP_PASSWORD } = requireEnv(["APP_PASSWORD", "TRIGGER_SECRET_KEY"]);
  if (!hasSession(request, APP_PASSWORD)) throw new RequestError("unauthorized");
}

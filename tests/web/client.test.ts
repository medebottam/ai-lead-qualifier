import { afterEach, describe, expect, it, vi } from "vitest";
import { scoreLead } from "../../tools/score-lead";
import { ApiRequestError, getSession, signIn, signOut, submitLead } from "../../web/lib/client/api";
import { pollRun } from "../../web/lib/client/poll";
import { sampleResult } from "../../web/lib/sample-result";
import { QualificationSchema } from "../../tools/schema";
import { assessmentWith, lead } from "../helpers/fixtures";

const result = scoreLead(assessmentWith([30, 25, 20, 15, 10]));
const done = { status: "completed", result };
const running = { status: "pending", phase: "running" };
const apiError = (code: string) => ({ code, message: `message for ${code}`, requestId: "req_1" });

type Step = { status?: number; body?: unknown; text?: string } | "offline";

/** Answers each fetch with the next step; the last step repeats. */
function stubFetch(...steps: Step[]) {
  const fetchSpy = vi.fn((_url: string, _init?: RequestInit) => {
    const step = steps[Math.min(fetchSpy.mock.calls.length - 1, steps.length - 1)]!;
    if (step === "offline") return Promise.reject(new TypeError("fetch failed"));
    return Promise.resolve(
      new Response(step.text ?? JSON.stringify(step.body), { status: step.status ?? 200 }),
    );
  });
  vi.stubGlobal("fetch", fetchSpy);
  return fetchSpy;
}

const poll = (options: Partial<Parameters<typeof pollRun>[1]> = {}) =>
  pollRun("run_abc12345", { intervalMs: 1, timeoutMs: 1_000, ...options });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("submitLead", () => {
  it("sends the lead and returns the run ID", async () => {
    const fetchSpy = stubFetch({ status: 202, body: { runId: "run_1", requestId: "req_1" } });

    await expect(submitLead(lead)).resolves.toEqual({ runId: "run_1" });
    expect(JSON.parse(fetchSpy.mock.calls[0]![1]!.body as string)).toEqual(lead);
  });

  it.each<[string, Step, string]>([
    ["an API error", { status: 401, body: apiError("unauthorized") }, "unauthorized"],
    ["an HTML error page", { status: 500, text: "<html>oops</html>" }, "internal_error"],
    ["a success that is not JSON", { text: "<html></html>" }, "internal_error"],
    ["no network", "offline", "upstream_unavailable"],
  ])("turns %s into an ApiRequestError", async (_name, step, code) => {
    stubFetch(step);

    const failure = submitLead(lead);

    await expect(failure).rejects.toThrow(ApiRequestError);
    await expect(failure).rejects.toMatchObject({ error: { code } });
  });
});

describe("session", () => {
  it("signs in by sending the password once, in the body", async () => {
    const fetchSpy = stubFetch({ status: 204 });

    await expect(signIn("pässwörd $#")).resolves.toBeUndefined();
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("/api/session");
    expect(init).toMatchObject({ method: "POST" });
    expect(JSON.parse(init!.body as string)).toEqual({ password: "pässwörd $#" });
  });

  it("reports a wrong password", async () => {
    stubFetch({ status: 401, body: apiError("unauthorized") });

    await expect(signIn("nope")).rejects.toMatchObject({ error: { code: "unauthorized" } });
  });

  it("signs out", async () => {
    const fetchSpy = stubFetch({ status: 204 });

    await signOut();

    expect(fetchSpy.mock.calls[0]![1]).toMatchObject({ method: "DELETE" });
  });

  it.each<[Step, boolean]>([
    [{ body: { signedIn: true } }, true],
    [{ body: { signedIn: false } }, false],
    [{ status: 503, body: apiError("not_configured") }, false],
    ["offline", false],
  ])("reads %j as signed in: %s", async (step, expected) => {
    stubFetch(step);

    await expect(getSession()).resolves.toBe(expected);
  });
});

describe("pollRun", () => {
  it("waits through pending states and returns the result", async () => {
    const onPhase = vi.fn();
    stubFetch({ body: { status: "pending", phase: "queued" } }, { body: running }, { body: done });

    await expect(poll({ onPhase })).resolves.toEqual({ kind: "completed", result });
    expect(onPhase.mock.calls).toEqual([["queued"], ["running"]]);
  });

  it("returns the message of a failed run", async () => {
    stubFetch({ body: { status: "failed", message: "It broke." } });

    await expect(poll()).resolves.toEqual({ kind: "failed", message: "It broke." });
  });

  it("survives two network errors in a row", async () => {
    stubFetch("offline", "offline", { body: done });

    await expect(poll()).resolves.toMatchObject({ kind: "completed" });
  });

  it("counts only consecutive errors", async () => {
    stubFetch("offline", "offline", { body: running }, "offline", "offline", { body: done });

    await expect(poll()).resolves.toMatchObject({ kind: "completed" });
  });

  it("gives up on the third network error", async () => {
    const fetchSpy = stubFetch("offline");

    await expect(poll()).rejects.toThrow(ApiRequestError);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it.each(["unauthorized", "not_found"])("stops at once on %s", async (code) => {
    const fetchSpy = stubFetch({ status: 401, body: apiError(code) });

    await expect(poll()).rejects.toMatchObject({ error: { code } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("times out on a run that never finishes", async () => {
    stubFetch({ body: running });

    await expect(poll({ timeoutMs: 20 })).resolves.toEqual({ kind: "timeout" });
  });

  it("stops when aborted", async () => {
    const controller = new AbortController();
    stubFetch({ body: running });

    const outcome = poll({ signal: controller.signal, timeoutMs: 5_000 });
    setTimeout(() => controller.abort(), 10);

    await expect(outcome).resolves.toEqual({ kind: "aborted" });
  });
});

describe("sample result", () => {
  it("has the same shape as a real result, and adds up", () => {
    const parsed = QualificationSchema.parse(sampleResult);

    expect(parsed.criteria.reduce((total, c) => total + c.score, 0)).toBe(parsed.totalScore);
  });
});

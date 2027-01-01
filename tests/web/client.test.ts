import { afterEach, describe, expect, it, vi } from "vitest";
import { scoreLead } from "../../tools/score-lead";
import { ApiRequestError, submitLead } from "../../web/lib/client/api";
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

const poll = (options: Partial<Parameters<typeof pollRun>[2]> = {}) =>
  pollRun("run_abc12345", "pw", { intervalMs: 1, timeoutMs: 1_000, ...options });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("submitLead", () => {
  it("sends the password URI-encoded and returns the run ID", async () => {
    const fetchSpy = stubFetch({ status: 202, body: { runId: "run_1", requestId: "req_1" } });

    await expect(submitLead(lead, "pässwörd")).resolves.toEqual({ runId: "run_1" });
    const init = fetchSpy.mock.calls[0]![1]!;
    expect(new Headers(init.headers).get("x-app-password")).toBe("p%C3%A4ssw%C3%B6rd");
  });

  it.each<[string, Step, string]>([
    ["an API error", { status: 401, body: apiError("unauthorized") }, "unauthorized"],
    ["an HTML error page", { status: 500, text: "<html>oops</html>" }, "internal_error"],
    ["a success that is not JSON", { text: "<html></html>" }, "internal_error"],
    ["no network", "offline", "upstream_unavailable"],
  ])("turns %s into an ApiRequestError", async (_name, step, code) => {
    stubFetch(step);

    const failure = submitLead(lead, "pw");

    await expect(failure).rejects.toThrow(ApiRequestError);
    await expect(failure).rejects.toMatchObject({ error: { code } });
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

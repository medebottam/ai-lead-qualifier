import { ApiError, runs, tasks } from "@trigger.dev/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiErrorSchema, RunStateSchema } from "../../tools/schema";
import { scoreLead } from "../../tools/score-lead";
import { GET } from "../../web/app/api/analyze/[runId]/route";
import { POST } from "../../web/app/api/analyze/route";
import { assessmentWith, lead } from "../helpers/fixtures";

const triggerSpy = vi.spyOn(tasks, "trigger");
const retrieveSpy = vi.spyOn(runs, "retrieve");

const PASSWORD = "correct-horse-battery-staple";
const RUN_ID = "run_06hd5j12p0l36ge60or52qb4a2";
const result = scoreLead(assessmentWith([30, 25, 20, 15, 10]));

const runLike = (fields: Record<string, unknown>) =>
  ({ id: RUN_ID, taskIdentifier: "qualify-lead", ...fields }) as never;

const triggerError = (status: number) => new ApiError(status, undefined, "boom", {});

function post(body: unknown, password: string | null = PASSWORD) {
  return POST(
    new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: password === null ? {} : { "x-app-password": encodeURIComponent(password) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function get(runId: string = RUN_ID, password = PASSWORD) {
  return GET(
    new Request(`http://localhost/api/analyze/${runId}`, {
      headers: { "x-app-password": encodeURIComponent(password) },
    }),
    { params: Promise.resolve({ runId }) },
  );
}

async function errorOf(response: Response) {
  return ApiErrorSchema.parse(await response.json());
}

beforeEach(() => {
  vi.stubEnv("TRIGGER_SECRET_KEY", "tr_dev_test");
  vi.stubEnv("APP_PASSWORD", PASSWORD);
  triggerSpy.mockReset().mockResolvedValue({ id: RUN_ID } as never);
  retrieveSpy.mockReset();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/analyze", () => {
  it("starts a run and returns its ID", async () => {
    const response = await post(lead);

    expect(response.status).toBe(202);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as { runId: string; requestId: string };
    expect(body.runId).toBe(RUN_ID);
    expect(triggerSpy).toHaveBeenCalledWith(
      "qualify-lead",
      { lead, requestId: body.requestId },
      expect.objectContaining({ idempotencyKeyTTL: "5m", ttl: "5m" }),
    );
  });

  it("uses the same idempotency key for the same lead, and another for a different one", async () => {
    await post(lead);
    await post(lead);
    await post({ ...lead, company: "Other Ltd" });

    const keys = triggerSpy.mock.calls.map(
      (call) => (call[2] as { idempotencyKey: string }).idempotencyKey,
    );
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  const keyOfCall = (index: number) =>
    (triggerSpy.mock.calls[index]![2] as { idempotencyKey: string }).idempotencyKey;

  // Trigger.dev answers a repeated lead with the earlier run, which may be a dead one.
  it.each(["FAILED", "CRASHED", "SYSTEM_FAILURE", "TIMED_OUT", "CANCELED", "EXPIRED"])(
    "starts afresh when the earlier run for this lead is %s",
    async (status) => {
      triggerSpy
        .mockResolvedValueOnce({ id: "run_dead00001", isCached: true } as never)
        .mockResolvedValueOnce({ id: "run_fresh0001" } as never);
      retrieveSpy.mockResolvedValue(runLike({ status }));

      const response = await post(lead);

      expect(await response.json()).toMatchObject({ runId: "run_fresh0001" });
      expect(triggerSpy).toHaveBeenCalledTimes(2);
      expect(keyOfCall(1)).not.toBe(keyOfCall(0));
    },
  );

  it.each(["QUEUED", "EXECUTING", "COMPLETED"])(
    "reuses the earlier run for this lead when it is %s",
    async (status) => {
      triggerSpy.mockResolvedValue({ id: RUN_ID, isCached: true } as never);
      retrieveSpy.mockResolvedValue(runLike({ status }));

      const response = await post(lead);

      expect(await response.json()).toMatchObject({ runId: RUN_ID });
      expect(triggerSpy).toHaveBeenCalledTimes(1);
    },
  );

  it("gives up when every earlier run for this lead is dead", async () => {
    triggerSpy.mockResolvedValue({ id: "run_dead00001", isCached: true } as never);
    retrieveSpy.mockResolvedValue(runLike({ status: "CANCELED" }));

    const response = await post(lead);

    expect(response.status).toBe(502);
    expect(triggerSpy).toHaveBeenCalledTimes(5);
  });

  it.each([
    ["no password", null],
    ["a wrong password", "nope"],
  ])("rejects %s without starting a run", async (_name, password) => {
    const response = await post(lead, password);

    expect(response.status).toBe(401);
    expect((await errorOf(response)).code).toBe("unauthorized");
    expect(triggerSpy).not.toHaveBeenCalled();
  });

  it("accepts a non-ASCII password", async () => {
    vi.stubEnv("APP_PASSWORD", "pässwörd ✓ 100%");

    expect((await post(lead, "pässwörd ✓ 100%")).status).toBe(202);
  });

  it("treats a badly encoded password header as wrong, not as a crash", async () => {
    const response = await POST(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: { "x-app-password": "%E0%A4%A" },
        body: JSON.stringify(lead),
      }),
    );

    expect(response.status).toBe(401);
  });

  it.each([
    ["an empty body", ""],
    ["a body that is not JSON", "name=x"],
    ["JSON that is not an object", "[1,2]"],
  ])("answers %s with invalid_input", async (_name, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect((await errorOf(response)).code).toBe("invalid_input");
  });

  it("says which fields are wrong", async () => {
    const error = await errorOf(await post({ ...lead, name: "", email: "x" }));

    expect(Object.keys(error.fieldErrors ?? {}).sort()).toEqual(["email", "name"]);
  });

  it("refuses an oversized body", async () => {
    const response = await post({ ...lead, notes: "x".repeat(25_000) });

    expect(response.status).toBe(413);
    expect((await errorOf(response)).code).toBe("payload_too_large");
  });

  it("reports a missing setting without naming it to the caller", async () => {
    vi.stubEnv("APP_PASSWORD", "");

    const response = await post(lead);

    expect(response.status).toBe(503);
    const error = await errorOf(response);
    expect(error.code).toBe("not_configured");
    expect(error.message).not.toContain("APP_PASSWORD");
  });

  it.each([
    [401, 503, "not_configured"],
    [500, 502, "upstream_unavailable"],
  ])("maps a Trigger.dev %i to %i %s", async (upstream, status, code) => {
    triggerSpy.mockRejectedValue(triggerError(upstream));

    const response = await post(lead);

    expect(response.status).toBe(status);
    expect((await errorOf(response)).code).toBe(code);
  });

  it("gives up if Trigger.dev never answers", async () => {
    vi.useFakeTimers();
    triggerSpy.mockReturnValue(new Promise(() => {}) as never);

    const pending = post(lead);
    await vi.advanceTimersByTimeAsync(15_000);

    expect((await pending).status).toBe(502);
    vi.useRealTimers();
  });

  it("logs nothing from the lead or the password", async () => {
    await post(lead);
    triggerSpy.mockRejectedValue(triggerError(500));
    await post(lead);

    const logged = JSON.stringify([
      vi.mocked(console.log).mock.calls,
      vi.mocked(console.error).mock.calls,
    ]);
    expect(logged).toContain(RUN_ID);
    for (const secret of [lead.name, lead.company, lead.need, PASSWORD]) {
      expect(logged).not.toContain(secret);
    }
  });
});

describe("GET /api/analyze/{runId}", () => {
  const stateOf = async (response: Response) => RunStateSchema.parse(await response.json());

  it("requires the password", async () => {
    const response = await get(RUN_ID, "nope");

    expect(response.status).toBe(401);
    expect(retrieveSpy).not.toHaveBeenCalled();
  });

  it.each([
    ["QUEUED", "queued"],
    ["PENDING_VERSION", "queued"],
    ["EXECUTING", "running"],
    ["WAITING", "running"],
    ["SOMETHING_NEW", "running"],
  ])("reports %s as pending (%s)", async (status, phase) => {
    retrieveSpy.mockResolvedValue(runLike({ status }));

    await expect(stateOf(await get())).resolves.toEqual({ status: "pending", phase });
  });

  it("returns the result of a completed run", async () => {
    retrieveSpy.mockResolvedValue(runLike({ status: "COMPLETED", output: result }));

    await expect(stateOf(await get())).resolves.toEqual({ status: "completed", result });
  });

  it.each(["FAILED", "CRASHED", "SYSTEM_FAILURE", "TIMED_OUT", "CANCELED", "EXPIRED"])(
    "reports %s as failed with a readable message",
    async (status) => {
      retrieveSpy.mockResolvedValue(
        runLike({ status, error: { message: "AbortTaskRunError: secret internals" } }),
      );

      const state = await stateOf(await get());

      expect(state.status).toBe("failed");
      expect(JSON.stringify(state)).not.toContain("internals");
    },
  );

  it("reports output of the wrong shape as failed", async () => {
    retrieveSpy.mockResolvedValue(runLike({ status: "COMPLETED", output: { verdict: "tepid" } }));

    expect((await stateOf(await get())).status).toBe("failed");
  });

  it.each([
    ["a malformed run ID", () => {}, "../../secrets"],
    ["an unknown run", () => retrieveSpy.mockRejectedValue(triggerError(404)), RUN_ID],
    [
      "another task's run",
      () =>
        retrieveSpy.mockResolvedValue(
          runLike({ status: "COMPLETED", taskIdentifier: "other", output: { secret: "x" } }),
        ),
      RUN_ID,
    ],
  ])("returns not_found for %s", async (_name, arrange, runId) => {
    arrange();

    const response = await get(runId);

    expect(response.status).toBe(404);
    expect((await errorOf(response)).code).toBe("not_found");
  });

  it("reports Trigger.dev trouble as upstream_unavailable", async () => {
    retrieveSpy.mockRejectedValue(triggerError(500));

    expect((await get()).status).toBe(502);
  });
});

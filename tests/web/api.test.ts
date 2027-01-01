import { ApiError, runs, tasks } from "@trigger.dev/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiErrorSchema, RunStateSchema } from "../../tools/schema";
import { scoreLead } from "../../tools/score-lead";
import { GET } from "../../web/app/api/analyze/[runId]/route";
import { POST } from "../../web/app/api/analyze/route";
import * as session from "../../web/app/api/session/route";
import { assessmentWith, lead } from "../helpers/fixtures";

const triggerSpy = vi.spyOn(tasks, "trigger");
const retrieveSpy = vi.spyOn(runs, "retrieve");

const PASSWORD = "correct-horse-battery-staple";
const RUN_ID = "run_06hd5j12p0l36ge60or52qb4a2";
const result = scoreLead(assessmentWith([30, 25, 20, 15, 10]));

const runLike = (fields: Record<string, unknown>) =>
  ({ id: RUN_ID, taskIdentifier: "qualify-lead", ...fields }) as never;

const triggerError = (status: number) => new ApiError(status, undefined, "boom", {});

const SESSION_URL = "http://localhost/api/session";

const withCookie = (value: string | null): Record<string, string> =>
  value === null ? {} : { cookie: value };

function signIn(password: unknown, url = SESSION_URL) {
  return session.POST(new Request(url, { method: "POST", body: JSON.stringify({ password }) }));
}

/** The `name=value` part of the cookie a successful sign-in sets. */
const cookieFrom = (response: Response) => response.headers.get("set-cookie")!.split(";")[0]!;

/** Set before each test: the cookie of someone who has signed in. */
let cookie: string;

function post(body: unknown, sessionCookie: string | null = cookie) {
  return POST(
    new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: withCookie(sessionCookie),
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function get(runId: string = RUN_ID, sessionCookie: string | null = cookie) {
  return GET(
    new Request(`http://localhost/api/analyze/${runId}`, { headers: withCookie(sessionCookie) }),
    { params: Promise.resolve({ runId }) },
  );
}

async function errorOf(response: Response) {
  return ApiErrorSchema.parse(await response.json());
}

beforeEach(async () => {
  vi.stubEnv("TRIGGER_SECRET_KEY", "tr_dev_test");
  vi.stubEnv("APP_PASSWORD", PASSWORD);
  triggerSpy.mockReset().mockResolvedValue({ id: RUN_ID } as never);
  retrieveSpy.mockReset();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  cookie = cookieFrom(await signIn(PASSWORD));
});

afterEach(() => {
  vi.useRealTimers();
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
    ["no session", null],
    ["a made-up session", "lq_session=9999999999999.not-a-signature"],
    ["a malformed cookie", "lq_session=%E0%A4%A"],
  ])("rejects %s without starting a run", async (_name, sessionCookie) => {
    const response = await post(lead, sessionCookie);

    expect(response.status).toBe(401);
    expect((await errorOf(response)).code).toBe("unauthorized");
    expect(triggerSpy).not.toHaveBeenCalled();
  });

  it("rejects a session once it has expired", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 8 * 24 * 60 * 60 * 1000);

    expect((await post(lead)).status).toBe(401);
  });

  it("rejects a session signed with a password that has since changed", async () => {
    vi.stubEnv("APP_PASSWORD", "a-new-password");

    expect((await post(lead)).status).toBe(401);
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
    await signIn(PASSWORD);
    await signIn("wrong");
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

  it("requires a session", async () => {
    const response = await get(RUN_ID, null);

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

describe("/api/session", () => {
  const status = async (sessionCookie: string | null) => {
    const response = session.GET(new Request(SESSION_URL, { headers: withCookie(sessionCookie) }));
    return (await (await response).json()) as unknown;
  };

  it("signs in with a cookie that scripts cannot read and other sites cannot send", async () => {
    const response = await signIn(PASSWORD);

    expect(response.status).toBe(204);
    const header = response.headers.get("set-cookie")!;
    for (const part of ["HttpOnly", "SameSite=Strict", "Path=/", "Max-Age=604800"]) {
      expect(header).toContain(part);
    }
    expect(header).not.toContain(PASSWORD);
    expect(header).not.toContain("Secure");
  });

  it("marks the cookie Secure over HTTPS", async () => {
    const response = await signIn(PASSWORD, "https://example.com/api/session");

    expect(response.headers.get("set-cookie")).toContain("Secure");
  });

  it.each([
    ["a wrong password", "nope"],
    ["no password", undefined],
    ["a password that is not text", 42],
  ])("refuses %s and sets no cookie", async (_name, password) => {
    const response = await signIn(password);

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("accepts a password with unusual characters", async () => {
    vi.stubEnv("APP_PASSWORD", "pässwörd ✓ 100% $#");

    expect((await signIn("pässwörd ✓ 100% $#")).status).toBe(204);
  });

  it("refuses an oversized body", async () => {
    expect((await signIn("x".repeat(5_000))).status).toBe(413);
  });

  it("says so when no password is set up", async () => {
    vi.stubEnv("APP_PASSWORD", "");

    expect((await signIn("anything")).status).toBe(503);
  });

  it("reports whether the visitor is signed in", async () => {
    await expect(status(cookie)).resolves.toEqual({ signedIn: true });
    await expect(status(null)).resolves.toEqual({ signedIn: false });
  });

  it("signs out by expiring the cookie", async () => {
    const response = await session.DELETE(new Request(SESSION_URL, { method: "DELETE" }));

    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

import { AbortTaskRunError, logger } from "@trigger.dev/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runQualification } from "../../trigger/qualify-lead";
import { fakeClaude, type FakeReply } from "../helpers/fake-claude";
import { assessmentWith, lead } from "../helpers/fixtures";

const payload = { lead, requestId: "req_test" };
const goodReply: FakeReply = { text: JSON.stringify(assessmentWith([30, 25, 20, 15, 10])) };

const depsFor = (reply: FakeReply) => () =>
  Promise.resolve({ client: fakeClaude(reply).client, workflow: "# Test workflow" });

async function failureOf(run: Promise<unknown>): Promise<Error> {
  try {
    await run;
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected the run to fail");
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("runQualification", () => {
  it("returns the qualification", async () => {
    await expect(runQualification(payload, depsFor(goodReply))).resolves.toMatchObject({
      verdict: "hot",
      totalScore: 100,
    });
  });

  it.each([
    ["a rejected request", { status: 400 }],
    ["a bad API key", { status: 401 }],
    ["a forbidden request", { status: 403 }],
    ["an unknown model", { status: 404 }],
    ["a refusal", { stopReason: "refusal" }],
  ])("does not retry %s", async (_name, reply) => {
    const error = await failureOf(runQualification(payload, depsFor(reply)));

    expect(error).toBeInstanceOf(AbortTaskRunError);
  });

  it.each([
    ["a rate limit", { status: 429 }],
    ["a server error", { status: 500 }],
    ["an overloaded API", { status: 529 }],
    ["a cut-off reply", { stopReason: "max_tokens" }],
    ["a dropped connection", { networkError: true }],
  ])("leaves %s to be retried", async (_name, reply) => {
    const error = await failureOf(runQualification(payload, depsFor(reply)));

    expect(error).not.toBeInstanceOf(AbortTaskRunError);
  });

  it("does not retry a missing API key, and names it", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");

    const error = await failureOf(runQualification(payload));

    expect(error).toBeInstanceOf(AbortTaskRunError);
    expect(error.message).toContain("ANTHROPIC_API_KEY");
  });

  it.each([
    ["an invalid lead", { lead: { name: "" }, requestId: "req_test" }],
    ["an empty payload", null],
    ["a payload that is not an object", "hello"],
  ])("does not retry %s", async (_name, badPayload) => {
    const error = await failureOf(runQualification(badPayload, depsFor(goodReply)));

    expect(error).toBeInstanceOf(AbortTaskRunError);
  });

  it("logs the outcome with the request ID and none of the lead's details", async () => {
    const info = vi.spyOn(logger, "info");
    const failed = vi.spyOn(logger, "error");

    await runQualification(payload, depsFor(goodReply));
    await failureOf(runQualification(payload, depsFor({ status: 401 })));

    const logged = JSON.stringify([...info.mock.calls, ...failed.mock.calls]);
    expect(logged).toContain("req_test");
    expect(logged).toContain('"verdict":"hot"');
    expect(failed).toHaveBeenCalledOnce();
    for (const detail of [lead.name, lead.company, lead.need]) {
      expect(logged).not.toContain(detail);
    }
  });
});

import Anthropic from "@anthropic-ai/sdk";

export interface FakeReply {
  status?: number;
  stopReason?: string;
  /** Text block contents; ignored when `content` is given. */
  text?: string;
  content?: unknown[];
  model?: string;
  /** Fail at the network level, before any HTTP response. */
  networkError?: boolean;
}

export interface SentRequest {
  headers: Headers;
  body: Record<string, unknown>;
}

/**
 * A real Anthropic client whose network layer is faked. Tests see exactly what the SDK
 * would send and how it handles what comes back, without calling the API.
 */
export function fakeClaude(reply: FakeReply) {
  const requests: SentRequest[] = [];

  const fetchStub = (_url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    requests.push({
      headers: new Headers(init?.headers),
      body: JSON.parse(init?.body as string) as Record<string, unknown>,
    });
    if (reply.networkError) return Promise.reject(new TypeError("fetch failed"));
    const status = reply.status ?? 200;
    const payload =
      status === 200
        ? {
            id: "msg_test",
            type: "message",
            role: "assistant",
            model: reply.model ?? "claude-sonnet-5-6",
            content: reply.content ?? [{ type: "text", text: reply.text ?? "" }],
            stop_reason: reply.stopReason ?? "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 900, output_tokens: 300 },
          }
        : { type: "error", error: { type: "api_error", message: "boom" } };

    return Promise.resolve(
      new Response(JSON.stringify(payload), {
        status,
        headers: { "content-type": "application/json", "retry-after-ms": "1" },
      }),
    );
  };

  const client = new Anthropic({ apiKey: "test-key", fetch: fetchStub });
  return { client, requests };
}

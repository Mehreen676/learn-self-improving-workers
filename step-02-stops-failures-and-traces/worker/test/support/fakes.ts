import type Anthropic from "@anthropic-ai/sdk";
import type { ModelClient } from "../../src/loop.ts";

// ----------------------------------------------------------------------------
// TEST VALUES ONLY. These numbers are used only by the automated tests, with the
// fake client. They are never production defaults, and no real run reads them.
// ----------------------------------------------------------------------------
export const TEST_ONLY_LIMITS = {
  maxTurns: 20, // Decision 12, the approved turn limit
  costCapUsd: 0.5, // TEST VALUE
  runTimeMs: 60_000, // TEST VALUE
  requestDeadlineMs: 10_000, // TEST VALUE
  retryMaxAttempts: 3, // TEST VALUE
  backoffBaseMs: 1_000, // TEST VALUE
  backoffMaxMs: 8_000, // TEST VALUE
};
export const TEST_ONLY_ESTIMATE_USD = 0.001; // TEST VALUE

// A fake clock: sleeping and API calls advance it, so tests run instantly.
export class FakeClock {
  now = 0;
  read = (): number => this.now;
  sleep = async (ms: number): Promise<void> => {
    this.now += ms;
  };
}

export function message(
  stopReason: Anthropic.StopReason | null,
  content: Anthropic.ContentBlock[] = [],
  requestId = "req_test_1",
  usage = { input_tokens: 1000, output_tokens: 100 },
): Anthropic.Message {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-sonnet-5-6",
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { ...usage, cache_creation_input_tokens: null, cache_read_input_tokens: null },
    _request_id: requestId,
  } as unknown as Anthropic.Message;
}

export function text(t: string): Anthropic.TextBlock {
  return { type: "text", text: t, citations: null } as unknown as Anthropic.TextBlock;
}

export function toolUse(id: string, name: string, input: unknown): Anthropic.ToolUseBlock {
  return { type: "tool_use", id, name, input } as Anthropic.ToolUseBlock;
}

// An error shaped like the SDK's APIError: status, headers, requestID, and a type.
export function apiError(status: number, headers: Record<string, string> = {}, requestId = "req_err_1", type = "api_error"): Error {
  const error = Object.assign(new Error(`status ${status}`), {
    status,
    headers: new Headers(headers),
    requestID: requestId,
    name: "APIError",
    error: { type },
  });
  return error;
}

// A connection failure: no status, a connection-error name.
export function connectionError(): Error {
  return Object.assign(new Error("connection error"), { name: "APIConnectionError" });
}

// Scripted fake client. Each step is either a message or an error to throw.
// Every request is recorded, with the timeout it was sent with.
export function fakeClient(
  steps: (Anthropic.Message | Error | ((clock: FakeClock) => Anthropic.Message))[],
  clock?: FakeClock,
): ModelClient & { requests: { params: Anthropic.MessageCreateParamsNonStreaming; timeout?: number }[] } {
  const requests: { params: Anthropic.MessageCreateParamsNonStreaming; timeout?: number }[] = [];
  let next = 0;
  return {
    requests,
    async create(params, options) {
      requests.push({ params: structuredClone(params), timeout: options?.timeout });
      const step = steps[next++];
      if (step === undefined) throw new Error("the fake client has no more steps");
      if (step instanceof Error) throw step;
      if (typeof step === "function") return step(clock ?? new FakeClock());
      return step;
    },
  };
}

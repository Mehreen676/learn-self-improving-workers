import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { runLoop, type ModelClient } from "../src/loop.ts";

// A fake model client: it returns scripted replies and records each request.
// No API call is made.
function fakeClient(replies: Partial<Anthropic.Message>[]): ModelClient & { requests: Anthropic.MessageCreateParamsNonStreaming[] } {
  const requests: Anthropic.MessageCreateParamsNonStreaming[] = [];
  let next = 0;
  return {
    requests,
    async create(params) {
      requests.push(structuredClone(params));
      const reply = replies[next++];
      if (!reply) throw new Error("the fake client has no more replies");
      return reply as Anthropic.Message;
    },
  };
}

const toolUse = (id: string, name: string, input: unknown): Anthropic.ToolUseBlock =>
  ({ type: "tool_use", id, name, input }) as Anthropic.ToolUseBlock;

const text = (t: string): Anthropic.TextBlock => ({ type: "text", text: t, citations: null }) as Anthropic.TextBlock;

const run = (name: string) =>
  name === "known"
    ? { ok: true as const, content: "{\"ok\":true}" }
    : { ok: false as const, error: "No such thing here." };

test("one tool_result is sent back for every tool_use, matched by id", async () => {
  const client = fakeClient([
    { stop_reason: "tool_use", content: [toolUse("toolu_A", "known", {}), toolUse("toolu_B", "known", {})] },
    { stop_reason: "end_turn", content: [text("done")] },
  ]);
  await runLoop({ client, tools: [], run, system: "s", userPrompt: "go" });
  const second = client.requests[1]!.messages;
  const results = second[second.length - 1]!.content as Anthropic.ToolResultBlockParam[];
  assert.equal(second[second.length - 1]!.role, "user");
  assert.deepEqual(results.map((r) => r.tool_use_id), ["toolu_A", "toolu_B"]);
});

test("a failing tool comes back as is_error, not as a crash", async () => {
  const client = fakeClient([
    { stop_reason: "tool_use", content: [toolUse("toolu_X", "missing", {})] },
    { stop_reason: "end_turn", content: [text("handled")] },
  ]);
  const result = await runLoop({ client, tools: [], run, system: "s", userPrompt: "go" });
  const second = client.requests[1]!.messages;
  const block = (second[second.length - 1]!.content as Anthropic.ToolResultBlockParam[])[0]!;
  assert.equal(block.is_error, true);
  assert.equal(block.tool_use_id, "toolu_X");
  assert.equal(result.outcome, "end_turn");
});

test("the loop stops on end_turn and makes no further call", async () => {
  const client = fakeClient([{ stop_reason: "end_turn", content: [text("final answer")] }]);
  const result = await runLoop({ client, tools: [], run, system: "s", userPrompt: "go" });
  assert.equal(client.requests.length, 1);
  assert.deepEqual(result, { outcome: "end_turn", text: "final answer", turns: 1 });
});

test("the model's reply is kept unchanged, tool_use blocks included", async () => {
  const content = [text("let me check"), toolUse("toolu_K", "known", { a: 1 })];
  const client = fakeClient([
    { stop_reason: "tool_use", content },
    { stop_reason: "end_turn", content: [text("ok")] },
  ]);
  await runLoop({ client, tools: [], run, system: "s", userPrompt: "go" });
  const kept = client.requests[1]!.messages[1]!;
  assert.equal(kept.role, "assistant");
  assert.deepEqual(kept.content, content);
});

test("max_tokens stops the loop and says the reply was cut", async () => {
  const client = fakeClient([{ stop_reason: "max_tokens", content: [text("partial")] }]);
  const result = await runLoop({ client, tools: [], run, system: "s", userPrompt: "go" });
  assert.equal(result.outcome, "stopped");
  assert.match(result.outcome === "stopped" ? result.reason : "", /max_tokens/);
});

test("refusal stops the loop and needs a person", async () => {
  const client = fakeClient([{ stop_reason: "refusal", content: [] }]);
  const result = await runLoop({ client, tools: [], run, system: "s", userPrompt: "go" });
  assert.equal(result.outcome, "stopped");
  assert.match(result.outcome === "stopped" ? result.reason : "", /refusal needs a person/);
});

test("a turn limit stops a loop that never ends", async () => {
  const forever = () => ({ stop_reason: "tool_use", content: [toolUse("toolu_L", "known", {})] }) as Partial<Anthropic.Message>;
  const client = fakeClient([forever(), forever(), forever()]);
  const result = await runLoop({ client, tools: [], run, system: "s", userPrompt: "go", maxTurns: 2 });
  assert.deepEqual(result, { outcome: "stopped", reason: "turn limit of 2 reached", turns: 2 });
});

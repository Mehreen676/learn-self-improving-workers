import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { RunBudget } from "../src/budget.ts";
import { runLoop } from "../src/loop.ts";
import type { ToolRunner } from "../src/tools.ts";
import { FakeClock, TEST_ONLY_ESTIMATE_USD, TEST_ONLY_LIMITS, apiError, fakeClient, message, text, toolUse } from "./support/fakes.ts";

// Every test here uses the fake client and TEST values. No API call is made.

const okRun: ToolRunner = () => ({ ok: true, content: "{}" });

function budgetFor(clock: FakeClock, overrides: Partial<typeof TEST_ONLY_LIMITS> = {}): RunBudget {
  const l = { ...TEST_ONLY_LIMITS, ...overrides };
  return new RunBudget({ maxTurns: l.maxTurns, costCapUsd: l.costCapUsd, runTimeMs: l.runTimeMs, requestDeadlineMs: l.requestDeadlineMs }, clock.read);
}

function options(client: ReturnType<typeof fakeClient>, clock: FakeClock, extra: Partial<Parameters<typeof runLoop>[0]> = {}) {
  return {
    client,
    tools: [] as Anthropic.Tool[],
    run: okRun,
    system: "s",
    userPrompt: "go",
    budget: budgetFor(clock),
    // TEST VALUE for the wait between attempts. No backoff policy is implemented (Decision 30).
    retry: { maxAttempts: TEST_ONLY_LIMITS.retryMaxAttempts, waitMs: () => TEST_ONLY_LIMITS.backoffBaseMs },
    estimateNextCallUsd: () => TEST_ONLY_ESTIMATE_USD,
    sleep: clock.sleep,
    ...extra,
  };
}

test("end_turn finishes the run with the text and one request id", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("final answer")], "req_A")], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "finished");
  assert.equal(result.text, "final answer");
  assert.equal(result.turns, 1);
  assert.equal(result.markAllNeedsPerson, false);
  assert.deepEqual(result.requestIds, ["req_A"]);
});

test("a completed call is settled to its actual cost, and no reservation is left", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  const result = await runLoop(options(client, clock));
  // 1000 input and 100 output tokens: 0.003 USD at the pinned prices.
  assert.equal(Number(result.costUsd.toFixed(6)), 0.003);
  assert.equal(result.reservedUsd, 0);
});

test("one tool_result per tool_use, matched by id, then the loop continues", async () => {
  const clock = new FakeClock();
  const client = fakeClient(
    [
      message("tool_use", [toolUse("toolu_A", "known", {}), toolUse("toolu_B", "known", {})]),
      message("end_turn", [text("done")], "req_2"),
    ],
    clock,
  );
  const result = await runLoop(options(client, clock, { run: okRun }));
  assert.equal(result.status, "finished");
  const second = client.requests[1]!.params.messages;
  const results = second[second.length - 1]!.content as Anthropic.ToolResultBlockParam[];
  assert.deepEqual(results.map((r) => r.tool_use_id), ["toolu_A", "toolu_B"]);
});

test("a failing tool comes back as is_error, and the run does not crash", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("tool_use", [toolUse("toolu_X", "missing", {})]), message("end_turn", [text("ok")])], clock);
  const result = await runLoop(options(client, clock, { run: () => ({ ok: false, error: "No such thing." }) }));
  assert.equal(result.status, "finished");
  const block = (client.requests[1]!.params.messages.at(-1)!.content as Anthropic.ToolResultBlockParam[])[0]!;
  assert.equal(block.is_error, true);
});

test("the model's reply is kept unchanged, tool_use blocks included", async () => {
  const clock = new FakeClock();
  const content = [text("let me check"), toolUse("toolu_K", "known", { a: 1 })];
  const client = fakeClient([message("tool_use", content), message("end_turn", [text("ok")])], clock);
  await runLoop(options(client, clock));
  const kept = client.requests[1]!.params.messages[1]!;
  assert.equal(kept.role, "assistant");
  assert.deepEqual(kept.content, content);
});

test("turn_limit: the run stops before the call after the last allowed turn", async () => {
  const clock = new FakeClock();
  const forever = () => message("tool_use", [toolUse("toolu_L", "known", {})]);
  const client = fakeClient([forever(), forever(), forever()], clock);
  const result = await runLoop(options(client, clock, { budget: budgetFor(clock, { maxTurns: 2 }) }));
  assert.equal(result.status, "turn_limit");
  assert.equal(result.turns, 2);
  assert.equal(client.requests.length, 2);
});

test("cost_cap: the next call's estimate would exceed the remaining budget, so no call is made", async () => {
  const clock = new FakeClock();
  // One response costs 0.003 USD. The cap is 0.004. The next estimate of 0.002 does not fit.
  const client = fakeClient([message("tool_use", [toolUse("toolu_C", "known", {})]), message("end_turn", [text("never")])], clock);
  const result = await runLoop(
    options(client, clock, { budget: budgetFor(clock, { costCapUsd: 0.004 }), estimateNextCallUsd: () => 0.002 }),
  );
  assert.equal(result.status, "cost_cap");
  assert.equal(client.requests.length, 1);
});

test("time_limit: the run deadline passes between calls", async () => {
  const clock = new FakeClock();
  const slow = () => {
    clock.now += 1_000; // each call takes one second
    return message("tool_use", [toolUse("toolu_T", "known", {})]);
  };
  const client = fakeClient([slow, slow, slow], clock);
  const result = await runLoop(options(client, clock, { budget: budgetFor(clock, { runTimeMs: 1_500 }) }));
  assert.equal(result.status, "time_limit");
  assert.equal(result.turns, 2);
});

test("model_declined: a refusal stops the run and marks every invoice in the run Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("refusal", [])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "model_declined");
  assert.equal(result.markAllNeedsPerson, true);
});

test("max_tokens: a reply cut off is failed, and every invoice in the run is Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("max_tokens", [text("partial")])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /max_tokens/);
});

test("stop_sequence: failed, every invoice in the run is Needs a person, human review required", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("stop_sequence", [])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /human review/);
});

test("model_context_window_exceeded: failed, every invoice in the run is Needs a person, human review required", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("model_context_window_exceeded", [])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /context window/);
});

test("pause_turn sends the same conversation again and continues", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("pause_turn", [text("working")]), message("end_turn", [text("done")])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "finished");
  assert.equal(client.requests.length, 2);
});

test("Decision 31: an unhandled stop reason is failed, and every invoice in the run is Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("some_future_reason" as Anthropic.StopReason, [])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /not handled; human review required/);
});

test("Decision 31: a missing stop reason is failed, and every invoice in the run is Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message(null, [])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /none is not handled/);
});

test("authentication failure stops the run as failed, with no retry", async () => {
  const clock = new FakeClock();
  const client = fakeClient([apiError(401, {}, "req_auth", "authentication_error")], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(client.requests.length, 1);
  assert.equal(result.attempts[0]!.requestId, "req_auth");
});

test("tool guard (PO): three failures in a row block that PO, and later calls for it are refused", async () => {
  const clock = new FakeClock();
  const failing: ToolRunner = () => ({ ok: false, error: "connector did not answer" });
  const po = (id: string) => toolUse(id, "get_purchase_order", { po_id: "PO-KF-001" });
  const client = fakeClient(
    [
      message("tool_use", [po("t1")]),
      message("tool_use", [po("t2")]),
      message("tool_use", [po("t3")]),
      message("tool_use", [po("t4")]),
      message("end_turn", [text("done")]),
    ],
    clock,
  );
  const result = await runLoop(options(client, clock, { run: failing }));
  assert.equal(result.status, "finished");
  assert.deepEqual(result.blockedPos, ["PO-KF-001"]);
  // The fourth tool_use is processed after the third failure, so its result is sent in the fifth request.
  const fourth = client.requests[4]!.params.messages.at(-1)!.content as Anthropic.ToolResultBlockParam[];
  assert.equal(fourth[0]!.is_error, true);
  assert.match(String(fourth[0]!.content), /blocked/);
});

test("global guard (Decision 27): three consecutive failures of list_open_invoices stop the batch with failed", async () => {
  const clock = new FakeClock();
  const failing: ToolRunner = () => ({ ok: false, error: "the invoice list is unavailable" });
  const list = (id: string) => toolUse(id, "list_open_invoices", {});
  const client = fakeClient(
    [message("tool_use", [list("l1")]), message("tool_use", [list("l2")]), message("tool_use", [list("l3")]), message("end_turn", [text("never")])],
    clock,
  );
  const result = await runLoop(options(client, clock, { run: failing }));
  assert.equal(result.status, "failed");
  assert.equal(result.listGuard, true);
  assert.equal(client.requests.length, 3, "no further model call is made after the third failure");
  assert.match(result.reason, /list_open_invoices failed 3 times/);
});

test("global guard: a success of list_open_invoices resets its failure count", async () => {
  const clock = new FakeClock();
  const outcomes = [
    { ok: false as const, error: "down" },
    { ok: false as const, error: "down" },
    { ok: true as const, content: "[]" },
    { ok: false as const, error: "down" },
    { ok: false as const, error: "down" },
    { ok: true as const, content: "[]" },
  ];
  let i = 0;
  const run: ToolRunner = () => outcomes[i++]!;
  const list = (id: string) => toolUse(id, "list_open_invoices", {});
  const client = fakeClient(
    [
      message("tool_use", [list("a")]),
      message("tool_use", [list("b")]),
      message("tool_use", [list("c")]),
      message("tool_use", [list("d")]),
      message("tool_use", [list("e")]),
      message("tool_use", [list("f")]),
      message("end_turn", [text("done")]),
    ],
    clock,
  );
  const result = await runLoop(options(client, clock, { run }));
  assert.equal(result.status, "finished");
  assert.equal(result.listGuard, false);
});

test("every response's request id is recorded, in order", async () => {
  const clock = new FakeClock();
  const client = fakeClient(
    [message("tool_use", [toolUse("t1", "known", {})], "req_1"), message("end_turn", [text("ok")], "req_2")],
    clock,
  );
  const result = await runLoop(options(client, clock));
  assert.deepEqual(result.requestIds, ["req_1", "req_2"]);
});

test("the per-request timeout is the smaller of the fixed deadline and the remaining run time", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  await runLoop(options(client, clock, { budget: budgetFor(clock, { runTimeMs: 4_000, requestDeadlineMs: 10_000 }) }));
  assert.equal(client.requests[0]!.timeout, 4_000);
});

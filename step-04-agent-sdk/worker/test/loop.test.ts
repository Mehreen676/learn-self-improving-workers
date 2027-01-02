import { test } from "node:test";
import assert from "node:assert/strict";
import { RunBudget } from "../src/budget.ts";
import { MCP_CLIENT_BETA, CONNECTOR_TOOLS } from "../src/mcp-connector.ts";
import { runLoop, type RunOptions } from "../src/loop.ts";
import { emptyFacts } from "../src/tools.ts";
import { FakeClock, TEST_ONLY_ESTIMATE_USD, TEST_ONLY_LIMITS, TEST_SERVER, apiError, fakeClient, mcpToolResult, mcpToolUse, message, text } from "./support/fakes.ts";
import { DETAIL_ONE, GRN_ONE, LIST_ONE, LIST_TWO, PO_ONE } from "./support/connector-results.ts";

// Every test here uses the fake client and TEST values. No API call is made.

function budgetFor(clock: FakeClock, overrides: Partial<typeof TEST_ONLY_LIMITS> = {}): RunBudget {
  const l = { ...TEST_ONLY_LIMITS, ...overrides };
  return new RunBudget({ maxTurns: l.maxTurns, costCapUsd: l.costCapUsd, runTimeMs: l.runTimeMs, requestDeadlineMs: l.requestDeadlineMs }, clock.read);
}

function options(client: ReturnType<typeof fakeClient>, clock: FakeClock, extra: Partial<RunOptions> = {}): RunOptions {
  return {
    client,
    server: TEST_SERVER,
    system: "s",
    userPrompt: "go",
    budget: budgetFor(clock),
    // TEST VALUE for the wait between attempts. No backoff policy is implemented (Decision 30).
    retry: { maxAttempts: TEST_ONLY_LIMITS.retryMaxAttempts, waitMs: () => TEST_ONLY_LIMITS.backoffBaseMs },
    estimateNextCallUsd: () => TEST_ONLY_ESTIMATE_USD,
    sleep: clock.sleep,
    facts: emptyFacts(),
    ...extra,
  };
}

// A reply where the connector ran the given calls, each with its result.
function serverReply(stop: "end_turn" | "pause_turn" | "tool_use", calls: Array<{ id: string; name: string; input: unknown; result: unknown; isError?: boolean }>, requestId = "req_x") {
  const content = calls.flatMap((c) => [mcpToolUse(c.id, c.name, c.input), mcpToolResult(c.id, c.result, c.isError === true)]);
  return message(stop, content, requestId);
}

// ---- The request ----------------------------------------------------------

test("the request uses the MCP beta header, one server and one toolset, and no local tools", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")], "req_A")], clock);
  await runLoop(options(client, clock));
  const params = client.requests[0]!.params as unknown as Record<string, unknown>;
  assert.deepEqual(params.betas, [MCP_CLIENT_BETA]);
  assert.equal(MCP_CLIENT_BETA, "mcp-client-2026-11-21");
  assert.deepEqual(params.mcp_servers, [TEST_SERVER]);
  const tools = params.tools as Array<Record<string, unknown>>;
  assert.equal(tools.length, 1, "tools holds exactly one toolset, so no local tool can be offered");
  assert.equal(tools[0]!.type, "mcp_toolset");
  assert.equal(tools[0]!.mcp_server_name, "ap-connector");
  assert.deepEqual(tools[0]!.default_config, { enabled: false });
  assert.deepEqual(Object.keys(tools[0]!.configs as object).sort(), [...CONNECTOR_TOOLS].sort());
  for (const config of Object.values(tools[0]!.configs as Record<string, { enabled: boolean }>)) assert.equal(config.enabled, true);
  assert.equal(JSON.stringify(params).includes("tool_configuration"), false, "the obsolete tool_configuration is not sent");
});

test("the service token is sent only in the server definition, and not in any other request field", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  await runLoop(options(client, clock));
  const params = client.requests[0]!.params as unknown as Record<string, unknown>;
  const withoutServer = { ...params, mcp_servers: undefined };
  assert.equal(JSON.stringify(withoutServer).includes(TEST_SERVER.authorization_token), false);
});

test("a completed call is settled to its actual cost, and no reservation is left", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  const result = await runLoop(options(client, clock));
  // 1000 input and 100 output tokens: 0.003 USD at the pinned prices.
  assert.equal(Number(result.costUsd.toFixed(6)), 0.003);
  assert.equal(result.reservedUsd, 0);
});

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

// ---- Facts from the connector's results -----------------------------------

test("successful connector results fill the facts, through the schemas", async () => {
  const clock = new FakeClock();
  const client = fakeClient(
    [
      serverReply("end_turn", [
        { id: "t1", name: "list_open_invoices", input: {}, result: LIST_ONE },
        { id: "t2", name: "get_invoice", input: { invoice_ref: "REF-1" }, result: DETAIL_ONE },
        { id: "t3", name: "get_purchase_order", input: { po_id: "PO-KF-001" }, result: PO_ONE },
        { id: "t4", name: "get_goods_receipt", input: { po_id: "PO-KF-001" }, result: GRN_ONE },
      ]),
    ],
    clock,
  );
  const facts = emptyFacts();
  const result = await runLoop(options(client, clock, { facts }));
  assert.equal(result.status, "finished");
  assert.equal(facts.listed?.length, 1);
  assert.equal(facts.invoices?.[0]?.invoice_ref, "REF-1");
  assert.equal(facts.pos.get("PO-KF-001")?.lines[0]?.qty, 40);
  assert.equal(facts.grns.get("PO-KF-001")?.lines[0]?.qty_received, 40);
});

test("a result that does not fit its schema is not used, and the run does not crash", async () => {
  const clock = new FakeClock();
  const client = fakeClient(
    [serverReply("end_turn", [{ id: "t1", name: "list_open_invoices", input: {}, result: { unexpected: true } }])],
    clock,
  );
  const facts = emptyFacts();
  const result = await runLoop(options(client, clock, { facts }));
  assert.equal(facts.listed, null);
  assert.equal(result.status, "finished");
});

test("an invoice detail for a ref that is not on the list is refused", async () => {
  const clock = new FakeClock();
  const client = fakeClient(
    [
      serverReply("end_turn", [
        { id: "t1", name: "list_open_invoices", input: {}, result: LIST_ONE },
        { id: "t2", name: "get_invoice", input: { invoice_ref: "REF-9" }, result: { ...DETAIL_ONE, invoice_ref: "REF-9" } },
      ]),
    ],
    clock,
  );
  const facts = emptyFacts();
  await runLoop(options(client, clock, { facts }));
  assert.equal(facts.invoices, null);
});

test("a detail is refused when the list was never read", async () => {
  const clock = new FakeClock();
  const client = fakeClient([serverReply("end_turn", [{ id: "t1", name: "get_invoice", input: { invoice_ref: "REF-1" }, result: DETAIL_ONE }])], clock);
  const facts = emptyFacts();
  await runLoop(options(client, clock, { facts }));
  assert.equal(facts.invoices, null);
});

test("a list with a next page marks the list incomplete, and the run is not trusted", async () => {
  const clock = new FakeClock();
  const client = fakeClient([serverReply("end_turn", [{ id: "t1", name: "list_open_invoices", input: {}, result: { ...LIST_ONE, next_cursor: "c2" } }])], clock);
  const facts = emptyFacts();
  const result = await runLoop(options(client, clock, { facts }));
  assert.equal(facts.listIncomplete, true);
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
});

test("more than one goods receipt for a PO leaves that receipt unread, rather than guessing", async () => {
  const clock = new FakeClock();
  const twoReceipts = { po_id: "PO-KF-001", receipts: [GRN_ONE.receipts[0], { ...GRN_ONE.receipts[0]!, grn_id: "GRN-KF-002" }] };
  const client = fakeClient([serverReply("end_turn", [{ id: "t1", name: "get_goods_receipt", input: { po_id: "PO-KF-001" }, result: twoReceipts }])], clock);
  const facts = emptyFacts();
  await runLoop(options(client, clock, { facts }));
  assert.equal(facts.grns.has("PO-KF-001"), false);
});

// ---- stop_reason ----------------------------------------------------------

test("pause_turn resends the same conversation, with the reply kept as it came, and the same server and toolset", async () => {
  const clock = new FakeClock();
  const paused = message("pause_turn", [mcpToolUse("t1", "list_open_invoices", {}), mcpToolResult("t1", LIST_ONE)], "req_1");
  const client = fakeClient([paused, message("end_turn", [text("done")], "req_2")], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "finished");
  const second = client.requests[1]!.params as unknown as { messages: Array<{ role: string; content: unknown }>; mcp_servers: unknown; tools: unknown };
  assert.equal(second.messages.length, 2);
  assert.equal(second.messages[1]!.role, "assistant");
  assert.deepEqual(second.messages[1]!.content, paused.content, "the paused reply is sent back exactly as it came");
  assert.deepEqual(second.mcp_servers, [TEST_SERVER]);
  assert.deepEqual(second.tools, (client.requests[0]!.params as unknown as { tools: unknown }).tools);
});

test("a local tool_use block is refused: no local tool runs, and every invoice is Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("tool_use", [{ type: "tool_use", id: "x", name: "list_open_invoices", input: {} }])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /no local tool may run/);
  assert.equal(client.requests.length, 1, "the run stops; it does not send the tool back");
});

test("a tool_use stop with only server calls is not handled: failed, human review", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("tool_use", [mcpToolUse("t1", "list_open_invoices", {}), mcpToolResult("t1", LIST_ONE)])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
});

test("an end_turn with a connector call that has no result is failed, and every invoice is Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [mcpToolUse("t1", "list_open_invoices", {})])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /returned no result/);
});

test("a server call outside the allow list fails the run", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [mcpToolUse("t1", "reserve_space", {}, "ap-connector"), mcpToolResult("t1", {})])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.match(result.reason, /outside the allow list/);
});

test("max_tokens: a reply cut off is failed, and every invoice in the run is Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("max_tokens", [text("cut")])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
});

test("model_declined: a refusal stops the run and marks every invoice Needs a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("refusal", [])], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "model_declined");
  assert.equal(result.markAllNeedsPerson, true);
});

test("stop_sequence and model_context_window_exceeded are failed, with human review", async () => {
  const clock = new FakeClock();
  const a = await runLoop(options(fakeClient([message("stop_sequence", [])], clock), clock));
  const b = await runLoop(options(fakeClient([message("model_context_window_exceeded", [])], clock), clock));
  assert.equal(a.status, "failed");
  assert.equal(b.status, "failed");
  assert.equal(a.markAllNeedsPerson && b.markAllNeedsPerson, true);
});

test("Decision 31: an unhandled or missing stop reason is failed, with human review", async () => {
  const clock = new FakeClock();
  const a = await runLoop(options(fakeClient([message("made_up" as never, [])], clock), clock));
  const b = await runLoop(options(fakeClient([message(null, [])], clock), clock));
  assert.equal(a.status, "failed");
  assert.equal(b.status, "failed");
  assert.equal(a.markAllNeedsPerson && b.markAllNeedsPerson, true);
});

// ---- Budget, retries, timeouts ---------------------------------------------

test("turn_limit: the run stops before the call after the last allowed turn", async () => {
  const clock = new FakeClock();
  const pauses = Array.from({ length: 5 }, (_, i) => message("pause_turn", [], `req_${i}`));
  const client = fakeClient(pauses, clock);
  const result = await runLoop(options(client, clock, { budget: budgetFor(clock, { maxTurns: 2 }) }));
  assert.equal(result.status, "turn_limit");
  assert.equal(client.requests.length, 2);
});

test("cost_cap: the next call's estimate would exceed the remaining budget, so no call is made", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  const result = await runLoop(options(client, clock, { budget: budgetFor(clock, { costCapUsd: 0.0001 }) }));
  assert.equal(result.status, "cost_cap");
  assert.equal(client.requests.length, 0);
});

test("time_limit: the run deadline passes between calls", async () => {
  const clock = new FakeClock();
  // The first call takes longer than the run allows, so the check before the second call stops the run.
  const client = fakeClient([(c) => ((c.now = 10_000_000), message("pause_turn", [], "r1")), message("end_turn", [text("late")], "r2")], clock);
  const result = await runLoop(options(client, clock, { budget: budgetFor(clock, { runTimeMs: 5_000 }) }));
  assert.equal(result.status, "time_limit");
});

test("authentication failure stops the run as failed, with no retry", async () => {
  const clock = new FakeClock();
  const client = fakeClient([apiError(401, {}, "req_401", "authentication_error")], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.sharedCallFailure, true);
  assert.equal(client.requests.length, 1);
});

test("the per-request timeout is the smaller of the fixed deadline and the remaining run time", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  await runLoop(options(client, clock, { budget: budgetFor(clock, { runTimeMs: 3_000, requestDeadlineMs: 10_000 }) }));
  assert.equal(client.requests[0]!.timeout, 3_000);
});

test("every response's request id is recorded, in order", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("pause_turn", [], "req_1"), message("end_turn", [text("ok")], "req_2")], clock);
  const result = await runLoop(options(client, clock));
  assert.deepEqual(result.requestIds, ["req_1", "req_2"]);
});

// ---- Errors, missing results and the PO-specific guards ---------------------

test("an error result does not give facts, and is counted as a failure", async () => {
  const clock = new FakeClock();
  const client = fakeClient([serverReply("pause_turn", [{ id: "t1", name: "get_invoice", input: { invoice_ref: "REF-1" }, result: "not_found", isError: true }]), message("end_turn", [text("ok")])], clock);
  const facts = emptyFacts();
  const result = await runLoop(options(client, clock, { facts }));
  assert.equal(facts.invoices, null);
  assert.equal(result.status, "finished");
});

test("list guard (Decision 27): three list errors in a row stop the batch as failed", async () => {
  const clock = new FakeClock();
  const error = (id: string) => serverReply("pause_turn", [{ id, name: "list_open_invoices", input: {}, result: "boom", isError: true }]);
  const client = fakeClient([error("a"), error("b"), error("c")], clock);
  const result = await runLoop(options(client, clock));
  assert.equal(result.status, "failed");
  assert.equal(result.listGuard, true);
});

test("invoice guard (Decision 19, keyed by invoice_ref): three get_invoice errors block that invoice, and its later results are not read", async () => {
  const clock = new FakeClock();
  const error = (id: string) => serverReply("pause_turn", [{ id, name: "get_invoice", input: { invoice_ref: "REF-1" }, result: "not_found", isError: true }]);
  const client = fakeClient([
    serverReply("pause_turn", [{ id: "l", name: "list_open_invoices", input: {}, result: LIST_ONE }]),
    error("a"),
    error("b"),
    error("c"),
    serverReply("end_turn", [{ id: "later", name: "get_invoice", input: { invoice_ref: "REF-1" }, result: DETAIL_ONE }]),
  ], clock);
  const facts = emptyFacts();
  const result = await runLoop(options(client, clock, { facts }));
  assert.deepEqual(result.blockedRefs, ["REF-1"]);
  assert.equal(facts.invoices, null, "the later detail for the blocked invoice is not read");
});

test("PO guard (Decision 19, keyed by invoice_ref): three get_purchase_order errors block every listed invoice on that PO", async () => {
  const clock = new FakeClock();
  const error = (id: string) => serverReply("pause_turn", [{ id, name: "get_purchase_order", input: { po_id: "PO-KF-001" }, result: "not_found", isError: true }]);
  const client = fakeClient([
    serverReply("pause_turn", [{ id: "l", name: "list_open_invoices", input: {}, result: LIST_TWO }]),
    error("a"),
    error("b"),
    error("c"),
    message("end_turn", [text("done")]),
  ], clock);
  const result = await runLoop(options(client, clock));
  assert.deepEqual(result.blockedRefs, ["REF-1"], "only the invoice on PO-KF-001 is blocked");
});

test("a success resets the consecutive failure count, so an interrupted run of errors does not block", async () => {
  const clock = new FakeClock();
  const error = (id: string) => ({ id, name: "get_invoice", input: { invoice_ref: "REF-1" }, result: "not_found", isError: true });
  const ok = { id: "ok", name: "get_invoice", input: { invoice_ref: "REF-1" }, result: DETAIL_ONE };
  const client = fakeClient([
    serverReply("pause_turn", [{ id: "l", name: "list_open_invoices", input: {}, result: LIST_ONE }]),
    serverReply("pause_turn", [error("a"), error("b")]),
    serverReply("pause_turn", [ok]),
    serverReply("pause_turn", [error("c"), error("d")]),
    message("end_turn", [text("done")]),
  ], clock);
  const result = await runLoop(options(client, clock));
  assert.deepEqual(result.blockedRefs, []);
});

test("a missing result inside a paused turn is not a success: no facts are read from it", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("pause_turn", [mcpToolUse("t1", "list_open_invoices", {})]), message("end_turn", [text("ok")])], clock);
  const facts = emptyFacts();
  const result = await runLoop(options(client, clock, { facts }));
  assert.equal(facts.listed, null);
  assert.equal(result.status, "finished");
});

test("the acknowledged facts are a snapshot taken after a successful reply's results are read", async () => {
  const clock = new FakeClock();
  const client = fakeClient([
    serverReply("pause_turn", [{ id: "t1", name: "list_open_invoices", input: {}, result: LIST_ONE }]),
    apiError(401, {}, "req_401", "authentication_error"),
  ], clock);
  const facts = emptyFacts();
  const result = await runLoop(options(client, clock, { facts }));
  assert.equal(result.status, "failed");
  assert.equal(result.acknowledgedFacts?.listed?.length, 1);
});

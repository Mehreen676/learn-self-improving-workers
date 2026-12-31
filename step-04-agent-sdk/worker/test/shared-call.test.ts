import { test } from "node:test";
import assert from "node:assert/strict";
import { RunBudget } from "../src/budget.ts";
import { runLoop, type RunOptions } from "../src/loop.ts";
import { finalResults } from "../src/outcome.ts";
import { emptyFacts, type Facts } from "../src/tools.ts";
import { FakeClock, TEST_ONLY_ESTIMATE_USD, TEST_ONLY_LIMITS, TEST_SERVER, apiError, fakeClient, mcpToolResult, mcpToolUse, message, text } from "./support/fakes.ts";
import { DETAIL_ONE, GRN_ONE, LIST_TWO, PO_ONE } from "./support/connector-results.ts";

// End to end through the loop, the fake client and the connector's results. No API call is made,
// and every limit here is a TEST value. In this flow a successful reply's results are read in that
// reply, so they are acknowledged there; a failed request acknowledges nothing.

// The first reply's results: the list, and the detail, PO and receipt of INV-KF-3001 (a match).
const firstReply = (requestId = "req_1") =>
  message(
    "pause_turn",
    [
      mcpToolUse("l", "list_open_invoices", {}),
      mcpToolResult("l", LIST_TWO),
      mcpToolUse("d1", "get_invoice", { invoice_ref: "REF-1" }),
      mcpToolResult("d1", DETAIL_ONE),
      mcpToolUse("p1", "get_purchase_order", { po_id: "PO-KF-001" }),
      mcpToolResult("p1", PO_ONE),
      mcpToolUse("g1", "get_goods_receipt", { po_id: "PO-KF-001" }),
      mcpToolResult("g1", GRN_ONE),
    ],
    requestId,
  );

async function runWith(steps: Parameters<typeof fakeClient>[0], budgetOverrides: { runTimeMs?: number } = {}, clock = new FakeClock()) {
  const facts: Facts = emptyFacts();
  const client = fakeClient(steps, clock);
  const budget = new RunBudget(
    {
      maxTurns: TEST_ONLY_LIMITS.maxTurns,
      costCapUsd: TEST_ONLY_LIMITS.costCapUsd,
      runTimeMs: budgetOverrides.runTimeMs ?? TEST_ONLY_LIMITS.runTimeMs,
      requestDeadlineMs: TEST_ONLY_LIMITS.requestDeadlineMs,
    },
    clock.read,
  );
  const options: RunOptions = {
    client,
    server: TEST_SERVER,
    system: "s",
    userPrompt: "go",
    budget,
    retry: { maxAttempts: TEST_ONLY_LIMITS.retryMaxAttempts, waitMs: () => TEST_ONLY_LIMITS.backoffBaseMs },
    estimateNextCallUsd: () => TEST_ONLY_ESTIMATE_USD,
    sleep: clock.sleep,
    facts,
  };
  const run = await runLoop(options);
  const results = finalResults(run, facts, new Set(run.blockedPos), new Set(run.blockedRefs));
  return { run, results, facts };
}

test("a 401 in the second request: completed, acknowledged invoices keep their result; the rest are Needs a person", async () => {
  const { run, results } = await runWith([firstReply(), apiError(401, {}, "req_3", "authentication_error")]);
  assert.equal(run.status, "failed");
  assert.equal(run.sharedCallFailure, true);
  const byNo = new Map(results.map((r) => [r.invoice_no, r]));
  // INV-KF-3001 and its PO and receipt were read in the first, successful reply: completed.
  assert.equal(byNo.get("INV-KF-3001")!.status, "match");
  assert.ok(!byNo.get("INV-KF-3001")!.reasons.some((r) => /shared model call/.test(r)));
  // INV-KF-3002 was on the list, but its details were never read: Needs a person, with the shared-call reason.
  assert.equal(byNo.get("INV-KF-3002")!.status, "needs_person");
  assert.ok(byNo.get("INV-KF-3002")!.reasons.some((r) => /shared model call failed/.test(r)));
  for (const r of results) {
    if (r.invoice_no !== "INV-KF-3001") assert.notEqual(r.status, "match", r.invoice_no);
  }
});

test("a terminal 400 is a shared-call failure too, with the same rule", async () => {
  const { run, results } = await runWith([firstReply(), apiError(400, {}, "req_bad", "invalid_request_error")]);
  assert.equal(run.status, "failed");
  assert.equal(run.sharedCallFailure, true);
  assert.equal(results.find((r) => r.invoice_no === "INV-KF-3001")!.status, "match");
});

test("retries exhausted before any reply was read: no invoice is output, none is claimed", async () => {
  const { run, results } = await runWith([apiError(529), apiError(529), apiError(529)]);
  assert.equal(run.status, "failed");
  assert.match(run.reason, /attempts exhausted/);
  assert.equal(run.sharedCallFailure, true);
  assert.deepEqual(results, []);
});

test("the invoice list never acknowledged: no invoice is output, and none is invented", async () => {
  const { run, results } = await runWith([apiError(401, {}, "req_auth", "authentication_error")]);
  assert.equal(run.status, "failed");
  assert.equal(run.sharedCallFailure, true);
  assert.deepEqual(results, []);
});

test("time limit: not a shared-call failure, so completed facts keep their result and the rest follow the existing rules", async () => {
  const clock = new FakeClock();
  const first = () => {
    clock.now += 1_000;
    return firstReply();
  };
  const second = () => {
    clock.now += 1_000;
    return message("pause_turn", [], "req_2");
  };
  const { run, results } = await runWith([first, second, message("end_turn", [text("never")])], { runTimeMs: 1_500 }, clock);
  assert.equal(run.status, "time_limit");
  assert.equal(run.sharedCallFailure, false);
  const byNo = new Map(results.map((r) => [r.invoice_no, r]));
  assert.equal(byNo.get("INV-KF-3001")!.status, "match");
  assert.ok(!byNo.get("INV-KF-3002")!.reasons.some((r) => /shared model call/.test(r)), "the shared-call rule does not apply to time stops");
});

test("the acknowledged snapshot is a copy: later results do not change it", async () => {
  const { run } = await runWith([
    message("pause_turn", [mcpToolUse("l", "list_open_invoices", {}), mcpToolResult("l", LIST_TWO)], "req_1"),
    message("pause_turn", [mcpToolUse("p1", "get_purchase_order", { po_id: "PO-KF-001" }), mcpToolResult("p1", PO_ONE)], "req_2"),
    apiError(401, {}, "req_3", "authentication_error"),
  ]);
  const ack = run.acknowledgedFacts as Facts;
  assert.equal(ack.pos.has("PO-KF-001"), true, "the PO came in a successful reply, so it is acknowledged");
  assert.equal(ack.grns.has("PO-KF-001"), false, "no receipt was read, so none is acknowledged");
});

test("a run that ends with max_tokens is not a shared-call failure", async () => {
  const { run } = await runWith([message("max_tokens", [text("partial")])]);
  assert.equal(run.status, "failed");
  assert.equal(run.sharedCallFailure, false);
  assert.equal(run.markAllNeedsPerson, true);
});

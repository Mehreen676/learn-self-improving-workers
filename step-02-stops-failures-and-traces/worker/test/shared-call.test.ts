import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { RunBudget } from "../src/budget.ts";
import { loadCompany } from "../src/data.ts";
import { runLoop } from "../src/loop.ts";
import { finalResults } from "../src/outcome.ts";
import { createToolRunner, emptyFacts, type Facts } from "../src/tools.ts";
import { FakeClock, TEST_ONLY_ESTIMATE_USD, TEST_ONLY_LIMITS, apiError, fakeClient, message, text, toolUse } from "./support/fakes.ts";

// End to end through the loop, the fake client and the Karachi Foods seed data.
// No API call is made, and every limit here is a TEST value.

const company = loadCompany("karachi-foods");
const listTool = () => toolUse("l", "list_open_invoices", {});
const poTool = (id: string, po: string) => toolUse(id, "get_purchase_order", { po_id: po });
const grnTool = (id: string, po: string) => toolUse(id, "get_goods_receipt", { po_id: po });

async function runWith(steps: Parameters<typeof fakeClient>[0], budgetOverrides: { runTimeMs?: number } = {}, clock = new FakeClock()) {
  const facts: Facts = emptyFacts();
  const client = fakeClient(steps, clock);
  const slowRunBudget = new RunBudget(
    { maxTurns: TEST_ONLY_LIMITS.maxTurns, costCapUsd: TEST_ONLY_LIMITS.costCapUsd, runTimeMs: budgetOverrides.runTimeMs ?? TEST_ONLY_LIMITS.runTimeMs, requestDeadlineMs: TEST_ONLY_LIMITS.requestDeadlineMs },
    clock.read,
  );
  const run = await runLoop({
    client,
    tools: [] as Anthropic.Tool[],
    run: createToolRunner(company, facts),
    system: "s",
    userPrompt: "go",
    budget: slowRunBudget,
    retry: { maxAttempts: TEST_ONLY_LIMITS.retryMaxAttempts, waitMs: () => TEST_ONLY_LIMITS.backoffBaseMs },
    estimateNextCallUsd: () => TEST_ONLY_ESTIMATE_USD,
    sleep: clock.sleep,
    facts,
  });
  const results = finalResults(run, facts, new Set(run.blockedPos));
  return { run, results, facts };
}

test("a 401 in the second request: completed, acknowledged invoices keep their result; the rest are Needs a person", async () => {
  const { run, results } = await runWith([
    message("tool_use", [listTool(), poTool("p1", "PO-KF-001"), grnTool("g1", "PO-KF-001")], "req_1"),
    message("tool_use", [poTool("p2", "PO-KF-002")], "req_2"),
    apiError(401, {}, "req_3", "authentication_error"),
  ]);
  assert.equal(run.status, "failed");
  assert.equal(run.sharedCallFailure, true);
  const byNo = new Map(results.map((r) => [r.invoice_no, r]));
  // PO-KF-001 and its receipt were acknowledged by the second request, which succeeded: completed.
  assert.equal(byNo.get("INV-KF-3001")!.status, "match");
  assert.ok(!byNo.get("INV-KF-3001")!.reasons.some((r) => /shared model call/.test(r)));
  // PO-KF-002 was sent in the failed request: potentially affected, so Needs a person.
  assert.equal(byNo.get("INV-KF-3002")!.status, "needs_person");
  assert.ok(byNo.get("INV-KF-3002")!.reasons.some((r) => /shared model call failed/.test(r)));
  // No invoice that was not acknowledged is approved.
  for (const r of results) {
    if (r.invoice_no !== "INV-KF-3001") assert.notEqual(r.status, "match", r.invoice_no);
  }
});

test("a terminal 400 is a shared-call failure too, with the same rule", async () => {
  const { run, results } = await runWith([
    message("tool_use", [listTool(), poTool("p1", "PO-KF-001"), grnTool("g1", "PO-KF-001")], "req_1"),
    message("tool_use", [poTool("p2", "PO-KF-002")], "req_2"),
    apiError(400, {}, "req_bad", "invalid_request_error"),
  ]);
  assert.equal(run.status, "failed");
  assert.equal(run.sharedCallFailure, true);
  assert.equal(results.find((r) => r.invoice_no === "INV-KF-3001")!.status, "match");
});

test("retries exhausted before any reply was acknowledged: no invoice is output, none is claimed", async () => {
  const { run, results } = await runWith([
    message("tool_use", [listTool(), poTool("p1", "PO-KF-001"), grnTool("g1", "PO-KF-001")], "req_1"),
    apiError(529),
    apiError(529),
    apiError(529),
  ]);
  assert.equal(run.status, "failed");
  assert.match(run.reason, /attempts exhausted/);
  assert.equal(run.sharedCallFailure, true);
  // The facts of the first reply were sent in the failed request, so nothing is acknowledged.
  // The invoice list was never acknowledged, so no invoice is output and none is invented.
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
    return message("tool_use", [listTool(), poTool("p1", "PO-KF-001"), grnTool("g1", "PO-KF-001")], "req_1");
  };
  const second = () => {
    clock.now += 1_000;
    return message("tool_use", [poTool("p2", "PO-KF-002")], "req_2");
  };
  const { run, results } = await runWith([first, second, message("end_turn", [text("never")])], { runTimeMs: 1_500 }, clock);
  assert.equal(run.status, "time_limit");
  assert.equal(run.sharedCallFailure, false);
  const byNo = new Map(results.map((r) => [r.invoice_no, r]));
  assert.equal(byNo.get("INV-KF-3001")!.status, "match");
  assert.ok(!byNo.get("INV-KF-3002")!.reasons.some((r) => /shared model call/.test(r)), "the shared-call rule does not apply to time stops");
});

test("the acknowledged snapshot is a copy: later tool results do not change it", async () => {
  const { run } = await runWith([
    message("tool_use", [listTool(), poTool("p1", "PO-KF-001")], "req_1"),
    message("tool_use", [grnTool("g1", "PO-KF-001")], "req_2"),
    apiError(401, {}, "req_3", "authentication_error"),
  ]);
  const ack = run.acknowledgedFacts as Facts;
  assert.equal(ack.grns.has("PO-KF-001"), false, "the receipt was sent in the failed request, so it is not acknowledged");
  assert.equal(ack.pos.has("PO-KF-001"), true);
});

test("a run that ends with max_tokens is not a shared-call failure", async () => {
  const { run } = await runWith([message("max_tokens", [text("partial")])]);
  assert.equal(run.status, "failed");
  assert.equal(run.sharedCallFailure, false);
  assert.equal(run.markAllNeedsPerson, true);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { batchFromFacts, collectFacts, ingestHook } from "../src/sdk-collect.ts";
import { emptyFacts } from "../src/tools.ts";
import { type QueryFn } from "../src/sdk-runner.ts";
import { BUDGET_LIMIT_REASON, NO_RESULT_REASON, TURN_LIMIT_REASON } from "../src/sdk-result.ts";

// The collect step, with the SDK's query replaced by a stand-in. The stand-in calls the PostToolUse hook
// the way the SDK does after a connector call, and asks the permission callback before any other call.
// It then ends with a result message shaped like the installed SDK's (0.3.358) types. Nothing calls the API.

const LIST_RESULT = {
  invoices: [
    { invoice_ref: "r1", source_invoice_no: "KF-1001", supplier_id: "S1", po_id: "PO1", invoice_date: "2026-12-01", total_amount: 1200 },
  ],
  next_cursor: null,
};

const mcpResult = (value: unknown) => ({ content: [{ type: "text", text: JSON.stringify(value) }] });

// Result messages with the fields of SDKResultSuccess / SDKResultError (sdk.d.ts, lines 7031 and 7139).
const success = (is_error = false) => ({ type: "result", subtype: "success", is_error, session_id: "sess-collect", num_turns: 2, result: "ok", stop_reason: "end_turn", duration_ms: 1, duration_api_ms: 1 });
const errorResult = (subtype: string) => ({ type: "result", subtype, is_error: true, session_id: "sess-collect", num_turns: 20, stop_reason: null, duration_ms: 1, duration_api_ms: 1 });

// A stand-in SDK run: it reads the list through the hook, asks the gate about a proposal, then ends with `last`.
function standIn(last: unknown[], decisions: string[] = []): QueryFn {
  return ({ options }) =>
    (async function* () {
      const hook = options.hooks!.PostToolUse![0]!.hooks[0]!;
      const ctx = { signal: new AbortController().signal };
      await hook({ hook_event_name: "PostToolUse", tool_name: "mcp__ap-connector__list_open_invoices", tool_input: {}, tool_response: mcpResult(LIST_RESULT), tool_use_id: "t1" } as never, "t1", ctx);
      const decision = await options.canUseTool!("mcp__stockroom__propose_ready_to_pay", { invoice_no: "KF-1001", reason: "x" }, { signal: ctx.signal, mcpServer: { name: "stockroom", source: "sdk" } } as never);
      decisions.push(decision?.behavior ?? "none");
      for (const message of last) yield message as { session_id?: string };
    })();
}

async function collect(queryFn: QueryFn) {
  const dir = mkdtempSync(join(tmpdir(), "collect-test-"));
  return collectFacts(
    {
      connectorUrl: "https://connector.example.invalid/mcp",
      connectorToken: "test-token-not-real-0123456789",
      approvalsPath: join(dir, "approvals.csv"),
      runId: "collect-1",
      company: "karachi-foods",
      maxTurns: 20,
      maxBudgetUsd: 11,
      now: () => "2026-01-02T00:00:00Z",
      queryFn,
    },
    "read the batch",
  );
}

test("the hook records a connector result, and ignores other tools and other events", async () => {
  const facts = emptyFacts();
  const hook = ingestHook(facts);
  const ctx = { signal: new AbortController().signal };
  await hook({ hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: {}, tool_response: mcpResult(LIST_RESULT), tool_use_id: "t" } as never, "t", ctx);
  assert.equal(facts.listed, null, "a built-in tool result is ignored");
  await hook({ hook_event_name: "PreToolUse", tool_name: "mcp__ap-connector__list_open_invoices", tool_input: {}, tool_use_id: "t" } as never, "t", ctx);
  assert.equal(facts.listed, null, "a different hook event is ignored");
  await hook({ hook_event_name: "PostToolUse", tool_name: "mcp__ap-connector__list_open_invoices", tool_input: {}, tool_response: mcpResult(LIST_RESULT), tool_use_id: "t" } as never, "t", ctx);
  assert.equal((facts.listed ?? []).length, 1);
  assert.equal((facts.listed as Array<{ invoice_no: string }> | null)?.[0]?.invoice_no, "KF-1001");
});

test("a result that fails its schema leaves the facts unchanged", async () => {
  const facts = emptyFacts();
  await ingestHook(facts)({ hook_event_name: "PostToolUse", tool_name: "mcp__ap-connector__list_open_invoices", tool_input: {}, tool_response: mcpResult({ nope: true }), tool_use_id: "t" } as never, "t", { signal: new AbortController().signal });
  assert.equal(facts.listed, null);
});

test("a successful result completes the collect run, and a propose call inside it is denied", async () => {
  const decisions: string[] = [];
  const result = await collect(standIn([success()], decisions));
  assert.deepEqual(result.outcome, { kind: "completed" });
  assert.equal(result.sessionId, "sess-collect");
  assert.equal((result.facts.listed ?? []).length, 1, "the list result reached the facts through the hook");
  assert.deepEqual(decisions, ["deny"], "no proposal is allowed during collection");
});

test("a turn limit stops the collect run: it is incomplete, not finished", async () => {
  const result = await collect(standIn([errorResult("error_max_turns")]));
  assert.deepEqual(result.outcome, { kind: "incomplete", reason: TURN_LIMIT_REASON });
});

test("a budget limit stops the collect run: it is incomplete, not finished", async () => {
  const result = await collect(standIn([errorResult("error_max_budget_usd")]));
  assert.deepEqual(result.outcome, { kind: "incomplete", reason: BUDGET_LIMIT_REASON });
});

test("any other error result is incomplete, with the no-result reason", async () => {
  const result = await collect(standIn([errorResult("error_during_execution")]));
  assert.deepEqual(result.outcome, { kind: "incomplete", reason: NO_RESULT_REASON });
});

test("a success result that reports is_error is incomplete", async () => {
  const result = await collect(standIn([success(true)]));
  assert.deepEqual(result.outcome, { kind: "incomplete", reason: NO_RESULT_REASON });
});

test("a stream that ends without any result message is incomplete", async () => {
  const result = await collect(standIn([]));
  assert.deepEqual(result.outcome, { kind: "incomplete", reason: NO_RESULT_REASON });
});

test("a completed batch lists each invoice once, and an invoice with no detail fails closed", () => {
  const facts = emptyFacts();
  facts.listed = [{ invoice_ref: "r1", invoice_no: "KF-1001", supplier_id: "S1", po_id: "PO1", date: "2026-12-01", total: 1200 }];
  const batch = batchFromFacts(facts, { kind: "completed" });
  assert.deepEqual(batch.expected, ["KF-1001"]);
  assert.deepEqual(batch.processed.map((r) => r.invoice_no), ["KF-1001"], "one row per invoice");
  assert.equal(batch.processed[0]?.status, "needs_person", "no invoice detail was read, so a person must check it");
});

test("an incomplete run marks every invoice needs_person, and keeps an unreadable invoice to the exact connector reason", () => {
  const facts = emptyFacts();
  facts.listed = [{ invoice_ref: "r1", invoice_no: "KF-1001", supplier_id: "S1", po_id: "PO1", date: "2026-12-01", total: 1200 }];
  const batch = batchFromFacts(facts, { kind: "incomplete", reason: TURN_LIMIT_REASON });
  assert.deepEqual(batch.expected, ["KF-1001"]);
  assert.equal(batch.processed.length, 1);
  // The invoice here has no detail, so it is unreadable: its reason stays exactly the connector reason. The run-level
  // reason is recorded in batch.json (sdk-triage.ts), not appended to an unreadable invoice.
  assert.deepEqual(batch.processed[0], { invoice_no: "KF-1001", status: "needs_person", reasons: ["connector unavailable"] });
});

test("an invoice the connector could not read fails closed with the exact reason, and no other wording", () => {
  const facts = emptyFacts();
  facts.listed = [{ invoice_ref: "r9", invoice_no: "KF-9", supplier_id: "S9", po_id: "PO9", date: "2026-12-01", total: 500 }];
  assert.deepEqual(batchFromFacts(facts, { kind: "completed" }).processed, [{ invoice_no: "KF-9", status: "needs_person", reasons: ["connector unavailable"] }]);
  assert.deepEqual(batchFromFacts(facts, { kind: "incomplete", reason: BUDGET_LIMIT_REASON }).processed, [{ invoice_no: "KF-9", status: "needs_person", reasons: ["connector unavailable"] }]);
});

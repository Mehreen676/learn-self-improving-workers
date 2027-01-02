import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyResult, ResultTracker, TURN_LIMIT_REASON, BUDGET_LIMIT_REASON, NO_RESULT_REASON } from "../src/sdk-result.ts";
import { rejectedProposalsFor, appendProposal, recordDecision } from "../src/approvals.ts";
import { resolveHandover } from "../src/acceptance.ts";

// Result classification, with fixtures shaped like the installed SDK 0.3.358 types (sdk.d.ts).
const base = { session_id: "s", duration_ms: 1, duration_api_ms: 1, num_turns: 3, stop_reason: null };
const success = { ...base, type: "result", subtype: "success", is_error: false, result: "ok", stop_reason: "end_turn" };
const error = (subtype: string) => ({ ...base, type: "result", subtype, is_error: true });

test("a successful, non-error result is completed", () => {
  assert.deepEqual(classifyResult(success), { kind: "completed" });
});

test("error_max_turns is the turn limit, and error_max_budget_usd is the budget limit", () => {
  assert.deepEqual(classifyResult(error("error_max_turns")), { kind: "incomplete", reason: TURN_LIMIT_REASON });
  assert.deepEqual(classifyResult(error("error_max_budget_usd")), { kind: "incomplete", reason: BUDGET_LIMIT_REASON });
});

test("other error subtypes, an unknown subtype and a success that reports is_error are all incomplete", () => {
  for (const subtype of ["error_during_execution", "error_max_structured_output_retries", "something_new"]) {
    assert.deepEqual(classifyResult(error(subtype)), { kind: "incomplete", reason: NO_RESULT_REASON }, subtype);
  }
  assert.deepEqual(classifyResult({ ...success, is_error: true }), { kind: "incomplete", reason: NO_RESULT_REASON });
  assert.deepEqual(classifyResult({ ...success, is_error: undefined }), { kind: "incomplete", reason: NO_RESULT_REASON }, "is_error must be exactly false");
});

test("a message that is not a result, or nothing at all, is incomplete", () => {
  assert.deepEqual(classifyResult({ type: "assistant", session_id: "s" }), { kind: "incomplete", reason: NO_RESULT_REASON });
  assert.deepEqual(classifyResult(undefined), { kind: "incomplete", reason: NO_RESULT_REASON });
  assert.deepEqual(classifyResult(null), { kind: "incomplete", reason: NO_RESULT_REASON });
});

test("the tracker uses the last result message, and a stream with none is incomplete", () => {
  const t = new ResultTracker();
  assert.deepEqual(t.outcome(), { kind: "incomplete", reason: NO_RESULT_REASON }, "no result seen");
  t.observe({ type: "assistant" });
  assert.deepEqual(t.outcome(), { kind: "incomplete", reason: NO_RESULT_REASON }, "still none");
  t.observe(error("error_max_turns"));
  t.observe(success);
  assert.deepEqual(t.outcome(), { kind: "completed" }, "the last result decides");
});

test("the rejection lookup used by the propose prompt drops a rejected invoice from the match list", () => {
  const dir = mkdtempSync(join(tmpdir(), "rejected-lookup-"));
  const path = join(dir, "approvals.csv");
  appendProposal(path, { proposal_id: "run-1/A-1", run_id: "run-1", company: "karachi-foods", invoice_no: "A-1", reason: "x", recorded_at: "t" });
  recordDecision(path, { proposal_id: "run-1/A-1", decision: "rejected", decided_by: "Zohair", recorded_at: "t" });
  assert.deepEqual(rejectedProposalsFor(path, "karachi-foods"), [{ invoice_no: "A-1", proposal_id: "run-1/A-1" }]);
  assert.deepEqual(rejectedProposalsFor(path, "lahore-traders"), [], "another company is not affected");
  const matchRefs = resolveHandover(["A-1", "A-5"], [{ invoice_no: "A-1", status: "match" }, { invoice_no: "A-5", status: "match" }], rejectedProposalsFor(path, "karachi-foods"))
    .rows.filter((r) => r.status === "match").map((r) => r.invoice_no);
  assert.deepEqual(matchRefs, ["A-5"], "the rejected invoice is not offered again");
});

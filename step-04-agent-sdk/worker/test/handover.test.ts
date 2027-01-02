import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveHandover, CONNECTOR_UNAVAILABLE, REJECTED_BY_PERSON } from "../src/acceptance.ts";

// Per-invoice resolution, unit level: one row per expected invoice, exactly once; anomalies kept apart.

test("every expected invoice gets exactly one row, in the expected order", () => {
  const r = resolveHandover(["A", "B", "C"], [{ invoice_no: "B", status: "match" }, { invoice_no: "A", status: "mismatch", reasons: ["price"] }, { invoice_no: "C", status: "match" }], []);
  assert.deepEqual(r.rows.map((x) => x.invoice_no), ["A", "B", "C"]);
  assert.deepEqual(r.rows[0], { invoice_no: "A", status: "mismatch", reasons: ["price"] }, "a mismatch keeps its status and reason");
});

test("a duplicate expected id is still one row", () => {
  const r = resolveHandover(["A", "A"], [{ invoice_no: "A", status: "match" }], []);
  assert.equal(r.rows.length, 1);
});

test("a skipped invoice is needs_person with its reason", () => {
  const r = resolveHandover(["A", "B"], [{ invoice_no: "A", status: "match" }], []);
  assert.deepEqual(r.rows[1], { invoice_no: "B", status: "needs_person", reasons: ["skipped: not processed in this run"] });
});

test("a repeated invoice is needs_person with one row, whatever its rows said", () => {
  const r = resolveHandover(["A"], [{ invoice_no: "A", status: "match" }, { invoice_no: "A", status: "match" }], []);
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0]?.status, "needs_person");
});

test("an unexpected invoice is an anomaly with no row, and is not in the status map", () => {
  const r = resolveHandover(["A"], [{ invoice_no: "A", status: "match" }, { invoice_no: "Z", status: "match" }], []);
  assert.deepEqual(r.anomalies, [{ invoice_no: "Z", reason: "not in the expected list" }]);
  assert.equal(r.statusByInvoice.has("Z"), false);
});

test("a rejected proposal becomes needs_person with the exact reason and the approval row's id", () => {
  const r = resolveHandover(["A"], [{ invoice_no: "A", status: "match" }], [{ invoice_no: "A", proposal_id: "run-1/A" }]);
  assert.deepEqual(r.rows[0], { invoice_no: "A", status: "needs_person", reasons: [REJECTED_BY_PERSON], decision_ref: "run-1/A" });
  assert.equal(r.statusByInvoice.get("A"), "needs_person", "a rejected invoice is no longer proposable");
});

test("only a match row may be proposed: the status map holds no other match", () => {
  const r = resolveHandover(["A", "B"], [{ invoice_no: "A", status: "match" }, { invoice_no: "B", status: "mismatch" }], []);
  assert.deepEqual([...r.statusByInvoice.entries()].filter(([, s]) => s === "match").map(([k]) => k), ["A"]);
});

test("the exact reason text for an unreadable connector result is fixed", () => {
  assert.equal(CONNECTOR_UNAVAILABLE, "connector unavailable");
});

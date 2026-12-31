import { test } from "node:test";
import assert from "node:assert/strict";
import { matchInvoices } from "../src/match.ts";
import { finalResults } from "../src/outcome.ts";
import { ingestResult, listedRefsForPo, resultJson } from "../src/remote-facts.ts";
import { emptyFacts } from "../src/tools.ts";
import { DETAIL_ONE, GRN_ONE, LIST_ONE, LIST_TWO, PO_ONE } from "./support/connector-results.ts";

// The mapping from the connector's results to the match facts. No API call, no connector.

test("the connector's results for one invoice give a Match under the existing rules", () => {
  const facts = emptyFacts();
  assert.deepEqual(ingestResult(facts, "list_open_invoices", [{ type: "text", text: JSON.stringify(LIST_ONE) }]), { ok: true });
  assert.deepEqual(ingestResult(facts, "get_invoice", [{ type: "text", text: JSON.stringify(DETAIL_ONE) }]), { ok: true });
  assert.deepEqual(ingestResult(facts, "get_purchase_order", [{ type: "text", text: JSON.stringify(PO_ONE) }]), { ok: true });
  assert.deepEqual(ingestResult(facts, "get_goods_receipt", [{ type: "text", text: JSON.stringify(GRN_ONE) }]), { ok: true });
  const [result] = matchInvoices(facts);
  assert.equal(result!.invoice_no, "INV-KF-3001");
  assert.equal(result!.status, "match");
});

test("a result that is not JSON, or that does not fit its schema, is refused and sets no fact", () => {
  const facts = emptyFacts();
  assert.equal(ingestResult(facts, "get_purchase_order", "not json").ok, false);
  assert.equal(ingestResult(facts, "get_purchase_order", [{ type: "text", text: "not json" }]).ok, false);
  const bad = ingestResult(facts, "get_purchase_order", [{ type: "text", text: JSON.stringify({ po_id: "PO-KF-001", lines: "nope" }) }]);
  assert.equal(bad.ok, false);
  assert.equal(facts.pos.size, 0);
});

test("a detail for an invoice not on the list is refused, and so is any detail before the list is read", () => {
  const facts = emptyFacts();
  assert.equal(ingestResult(facts, "get_invoice", [{ type: "text", text: JSON.stringify(DETAIL_ONE) }]).ok, false);
  ingestResult(facts, "list_open_invoices", [{ type: "text", text: JSON.stringify(LIST_ONE) }]);
  const other = { ...DETAIL_ONE, invoice_ref: "REF-9" };
  assert.equal(ingestResult(facts, "get_invoice", [{ type: "text", text: JSON.stringify(other) }]).ok, false);
  assert.equal(facts.invoices, null);
});

test("a list with a next page sets listIncomplete", () => {
  const facts = emptyFacts();
  ingestResult(facts, "list_open_invoices", [{ type: "text", text: JSON.stringify({ ...LIST_ONE, next_cursor: "c2" }) }]);
  assert.equal(facts.listIncomplete, true);
});

test("a PO with several goods receipts leaves its receipt unread, rather than adding them up", () => {
  const facts = emptyFacts();
  const twice = { po_id: "PO-KF-001", receipts: [GRN_ONE.receipts[0], { ...GRN_ONE.receipts[0]!, grn_id: "GRN-KF-002" }] };
  assert.equal(ingestResult(facts, "get_goods_receipt", [{ type: "text", text: JSON.stringify(twice) }]).ok, true);
  assert.equal(facts.grns.has("PO-KF-001"), false);
});

test("listedRefsForPo gives the invoice refs of one PO, for the PO guard", () => {
  const facts = emptyFacts();
  ingestResult(facts, "list_open_invoices", [{ type: "text", text: JSON.stringify(LIST_TWO) }]);
  assert.deepEqual(listedRefsForPo(facts, "PO-KF-001"), ["REF-1"]);
  assert.deepEqual(listedRefsForPo(facts, "PO-KF-002"), ["REF-2"]);
  assert.deepEqual(listedRefsForPo(facts, "PO-KF-999"), []);
});

test("an invoice on the list whose details were never read is reported as Needs a person, and is not dropped", () => {
  const facts = emptyFacts();
  ingestResult(facts, "list_open_invoices", [{ type: "text", text: JSON.stringify(LIST_TWO) }]);
  const results = finalResults({ status: "finished", markAllNeedsPerson: false, sharedCallFailure: false, acknowledgedFacts: null }, facts, new Set());
  assert.deepEqual(results.map((r) => [r.invoice_no, r.status]), [
    ["INV-KF-3001", "needs_person"],
    ["INV-KF-3002", "needs_person"],
  ]);
  assert.ok(results.every((r) => r.reasons.some((reason) => /invoice details were not read/.test(reason))));
});

test("an invoice blocked by the guard (by invoice_ref) is Needs a person", () => {
  const facts = emptyFacts();
  ingestResult(facts, "list_open_invoices", [{ type: "text", text: JSON.stringify(LIST_ONE) }]);
  ingestResult(facts, "get_invoice", [{ type: "text", text: JSON.stringify(DETAIL_ONE) }]);
  ingestResult(facts, "get_purchase_order", [{ type: "text", text: JSON.stringify(PO_ONE) }]);
  ingestResult(facts, "get_goods_receipt", [{ type: "text", text: JSON.stringify(GRN_ONE) }]);
  const [result] = matchInvoices(facts, new Set(), new Set(["REF-1"]));
  assert.equal(result!.status, "needs_person");
  assert.ok(result!.reasons.some((reason) => /invoice REF-1: blocked/.test(reason)));
});

test("resultJson joins the text blocks and parses them, and returns null for anything else", () => {
  assert.equal(resultJson([{ type: "text", text: "{" }, { type: "text", text: "}x" }]), null);
  assert.deepEqual(resultJson([{ type: "text", text: "{\"a\":1}" }]), { a: 1 });
  assert.equal(resultJson([{ type: "image" }]), null);
  assert.equal(resultJson("text"), null);
});

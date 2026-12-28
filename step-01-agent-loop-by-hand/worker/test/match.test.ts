import { test } from "node:test";
import assert from "node:assert/strict";
import type { GoodsReceipt, Invoice, PurchaseOrder } from "../src/data.ts";
import { matchInvoices, STATUS_LABELS } from "../src/match.ts";
import { emptyFacts, type Facts } from "../src/tools.ts";

// Small hand-made facts, so each rule is tested on its own. No file, no model.
function facts(parts: { po: PurchaseOrder; grn?: GoodsReceipt; invoices: Invoice[] }): Facts {
  const f = emptyFacts();
  f.invoices = parts.invoices;
  f.pos.set(parts.po.po_id, parts.po);
  if (parts.grn) f.grns.set(parts.grn.po_id, parts.grn);
  return f;
}

const po = (qty: number, rate: number): PurchaseOrder => ({
  po_id: "PO-KF-900",
  supplier_id: "S-101",
  date: "2026-11-01",
  lines: [{ item: "CARTON", qty, unit_price: rate }],
});

const grn = (received: number): GoodsReceipt => ({
  grn_id: "GRN-900",
  po_id: "PO-KF-900",
  date: "2026-11-02",
  lines: [{ item: "CARTON", qty_received: received }],
});

const invoice = (no: string, qty: number, rate: number, total = qty * rate): Invoice => ({
  invoice_no: no,
  supplier_id: "S-101",
  po_id: "PO-KF-900",
  date: "2026-11-03",
  lines: [{ item: "CARTON", qty, unit_price: rate }],
  total,
});

function only(results: ReturnType<typeof matchInvoices>) {
  assert.equal(results.length, 1);
  return results[0]!;
}

test("an exact invoice is a match", () => {
  const r = only(matchInvoices(facts({ po: po(20, 100), grn: grn(20), invoices: [invoice("INV-1", 20, 100)] })));
  assert.equal(r.status, "match");
  assert.equal(r.price_difference, 0);
});

test("partial billing (20 received, 19 invoiced) is Needs a person, with 1 outstanding", () => {
  const r = only(matchInvoices(facts({ po: po(20, 100), grn: grn(20), invoices: [invoice("INV-2", 19, 100)] })));
  assert.equal(r.status, "needs_person");
  assert.deepEqual(r.outstanding, [{ item: "CARTON", qty: 1 }]);
});

test("partial price is compared with PO rate x 19, not the full 20 (Decision 4)", () => {
  const r = only(matchInvoices(facts({ po: po(20, 100), grn: grn(20), invoices: [invoice("INV-3", 19, 100)] })));
  assert.equal(r.expected_total, 1900);
  assert.equal(r.price_difference, 0);
  assert.equal(r.status, "needs_person");
});

test("a final-total difference of exactly PKR 10 passes and is reported (Decision 1)", () => {
  // One carton at PO rate 2000, invoiced at 2010: the difference is 10.
  const r = only(matchInvoices(facts({ po: po(1, 2000), grn: grn(1), invoices: [invoice("INV-4", 1, 2010)] })));
  assert.equal(r.price_difference, 10);
  assert.equal(r.status, "match");
  assert.ok(r.reasons.some((reason) => /within the PKR 10 tolerance and is reported/.test(reason)));
});

test("a final-total difference of PKR 11 is a Mismatch (Decision 1)", () => {
  const r = only(matchInvoices(facts({ po: po(1, 2000), grn: grn(1), invoices: [invoice("INV-5", 1, 2011)] })));
  assert.equal(r.price_difference, 11);
  assert.equal(r.status, "mismatch");
});

test("the tolerance is never applied per line (Decision 2)", () => {
  // Two lines, each 6 above the PO rate: 12 in total is over the PKR 10 final-total tolerance.
  const two: PurchaseOrder = {
    po_id: "PO-KF-900",
    supplier_id: "S-101",
    date: "2026-11-01",
    lines: [
      { item: "A", qty: 1, unit_price: 100 },
      { item: "B", qty: 1, unit_price: 100 },
    ],
  };
  const twoGrn: GoodsReceipt = { grn_id: "GRN-900", po_id: "PO-KF-900", date: "2026-11-02", lines: [{ item: "A", qty_received: 1 }, { item: "B", qty_received: 1 }] };
  const inv: Invoice = {
    invoice_no: "INV-6",
    supplier_id: "S-101",
    po_id: "PO-KF-900",
    date: "2026-11-03",
    lines: [
      { item: "A", qty: 1, unit_price: 106 },
      { item: "B", qty: 1, unit_price: 106 },
    ],
    total: 212,
  };
  const r = only(matchInvoices(facts({ po: two, grn: twoGrn, invoices: [inv] })));
  assert.equal(r.price_difference, 12);
  assert.equal(r.status, "mismatch");
  assert.equal(r.line_differences.length, 2);
  assert.ok(r.line_differences.every((line) => line.difference === 6));
});

test("over-billing against the receipt is a Mismatch (Decision 7)", () => {
  const r = only(matchInvoices(facts({ po: po(25, 100), grn: grn(20), invoices: [invoice("INV-7", 25, 100)] })));
  assert.equal(r.status, "mismatch");
  assert.ok(r.reasons.some((reason) => /over-billing/.test(reason)));
});

test("the same supplier, PO and goods under two numbers are both blocked (Decisions 5, 8, 10)", () => {
  const results = matchInvoices(
    facts({ po: po(20, 100), grn: grn(20), invoices: [invoice("INV-8", 20, 100), invoice("INV-9", 20, 100)] }),
  );
  assert.deepEqual(results.map((r) => r.status), ["mismatch_possible_duplicate", "mismatch_possible_duplicate"]);
});

test("line splitting and line order do not hide a duplicate (Decision 10)", () => {
  const split: Invoice = {
    invoice_no: "INV-10",
    supplier_id: "S-101",
    po_id: "PO-KF-900",
    date: "2026-11-03",
    lines: [
      { item: "CARTON", qty: 10, unit_price: 100 },
      { item: "CARTON", qty: 10, unit_price: 100 },
    ],
    total: 2000,
  };
  const results = matchInvoices(facts({ po: po(20, 100), grn: grn(20), invoices: [split, invoice("INV-11", 20, 100)] }));
  assert.deepEqual(results.map((r) => r.status), ["mismatch_possible_duplicate", "mismatch_possible_duplicate"]);
});

test("a missing goods receipt is Needs a person, never a guess", () => {
  const r = only(matchInvoices(facts({ po: po(20, 100), invoices: [invoice("INV-12", 20, 100)] })));
  assert.equal(r.status, "needs_person");
  assert.ok(r.reasons.some((reason) => /goods receipt .* was not read/.test(reason)));
});

test("an invoice whose total does not equal its lines is Needs a person", () => {
  const r = only(matchInvoices(facts({ po: po(20, 100), grn: grn(20), invoices: [invoice("INV-13", 20, 100, 1500)] })));
  assert.equal(r.status, "needs_person");
});

test("an item with two different rates on the PO is Needs a person, with no price guess", () => {
  const twoRates: PurchaseOrder = {
    po_id: "PO-KF-900",
    supplier_id: "S-101",
    date: "2026-11-01",
    lines: [
      { item: "CARTON", qty: 10, unit_price: 100 },
      { item: "CARTON", qty: 10, unit_price: 110 },
    ],
  };
  const r = only(matchInvoices(facts({ po: twoRates, grn: grn(20), invoices: [invoice("INV-14", 20, 100)] })));
  assert.equal(r.status, "needs_person");
  assert.equal(r.expected_total, null);
  assert.ok(r.reasons.some((reason) => /more than one rate: CARTON/.test(reason)));
});

test("status labels are the approved wording from NOTES.md", () => {
  assert.equal(STATUS_LABELS.match, "Match");
  assert.equal(STATUS_LABELS.mismatch, "Mismatch");
  assert.equal(STATUS_LABELS.mismatch_possible_duplicate, "Mismatch – Possible Duplicate");
  assert.equal(STATUS_LABELS.needs_person, "Needs a person");
});

test("no invoice list read means nothing is decided", () => {
  assert.deepEqual(matchInvoices(emptyFacts()), []);
});

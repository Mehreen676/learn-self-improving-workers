import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCompany } from "../src/data.ts";
import { matchInvoices, type InvoiceResult } from "../src/match.ts";
import { TOOL_DEFINITIONS, createToolRunner, emptyFacts, type Facts } from "../src/tools.ts";

// Reads the seed data through the same tools the model uses, then runs the
// rules. No model is involved, so the expected results below are fixed.
function triageWithoutModel(slug: "karachi-foods" | "lahore-traders"): InvoiceResult[] {
  const company = loadCompany(slug);
  const facts: Facts = emptyFacts();
  const run = createToolRunner(company, facts);
  assert.equal(run("list_open_invoices", {}).ok, true);
  for (const invoice of company.invoices) {
    assert.equal(run("get_purchase_order", { po_id: invoice.po_id }).ok, true);
    assert.equal(run("get_goods_receipt", { po_id: invoice.po_id }).ok, true);
  }
  return matchInvoices(facts);
}

const statuses = (results: InvoiceResult[]) => Object.fromEntries(results.map((r) => [r.invoice_no, r.status]));

test("the tool definitions are strict and need no company id", () => {
  for (const tool of TOOL_DEFINITIONS) {
    assert.equal(tool.strict, true);
    const schema = tool.input_schema as { properties?: Record<string, unknown>; additionalProperties?: boolean };
    assert.equal(schema.additionalProperties, false, tool.name);
    assert.ok(!("company" in (schema.properties ?? {})), tool.name);
  }
});

test("Karachi Foods: planted problems are flagged, the rest match", () => {
  const s = statuses(triageWithoutModel("karachi-foods"));
  assert.deepEqual(s, {
    "INV-KF-3001": "match",
    "INV-KF-3002": "match",
    "INV-KF-3003": "match",
    "INV-KF-3004": "match",
    "INV-KF-3005": "match",
    "INV-KF-3006": "match",
    "INV-KF-3007": "mismatch", // short shipment: billed 25, received 20 (over-billing)
    "INV-KF-3008": "mismatch", // price changed: 220000 against an expected 208000
    "INV-KF-3009": "match",
    "INV-KF-3011": "mismatch_possible_duplicate", // blocked with its twin
    "INV-KF-3012": "mismatch_possible_duplicate",
    "INV-KF-3013": "match",
    "INV-KF-3014": "match",
    "INV-KF-3015": "match",
  });
});

test("Lahore Traders: planted problems are flagged, the rest match", () => {
  const s = statuses(triageWithoutModel("lahore-traders"));
  assert.deepEqual(s, {
    "INV-LT-4001": "match",
    "INV-LT-4002": "match",
    "INV-LT-4003": "match",
    "INV-LT-4004": "match",
    "INV-LT-4005": "match",
    "INV-LT-4006": "match",
    "INV-LT-4007": "mismatch", // short shipment: billed 70, received 60 (over-billing)
    "INV-LT-4008": "mismatch", // price changed: 355000 against an expected 340000
    "INV-LT-4009": "match",
    "INV-LT-4010": "mismatch_possible_duplicate",
    "INV-LT-4011": "mismatch_possible_duplicate",
    "INV-LT-4012": "match",
    "INV-LT-4013": "match",
    "INV-LT-4014": "match",
  });
});

test("the seed price change shows the PKR difference on the final total", () => {
  const karachi = triageWithoutModel("karachi-foods");
  const change = karachi.find((r) => r.invoice_no === "INV-KF-3008")!;
  assert.equal(change.price_difference, 12000);
  assert.equal(triageWithoutModel("lahore-traders").find((r) => r.invoice_no === "INV-LT-4008")!.price_difference, 15000);
});

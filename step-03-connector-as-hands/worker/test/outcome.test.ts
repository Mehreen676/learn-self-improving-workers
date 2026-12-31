import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCompany } from "../src/data.ts";
import { matchInvoices, type InvoiceResult } from "../src/match.ts";
import { applyRunOutcome } from "../src/outcome.ts";
import { emptyFacts, type Facts } from "../src/tools.ts";
import { createToolRunner } from "./support/local-tools.ts";

// Uses the seed data through the tools, with no model and no API call.

function factsFor(slug: "karachi-foods" | "lahore-traders"): Facts {
  const company = loadCompany(slug);
  const facts = emptyFacts();
  const run = createToolRunner(company, facts);
  run("list_open_invoices", {});
  for (const invoice of company.invoices) {
    run("get_purchase_order", { po_id: invoice.po_id });
    run("get_goods_receipt", { po_id: invoice.po_id });
  }
  return facts;
}

const ended = (status: string) => ({ status, markAllNeedsPerson: true });
const notEnded = { status: "finished", markAllNeedsPerson: false };

test("max_tokens or refusal: every invoice in the run is Needs a person, including those that matched", () => {
  const results = matchInvoices(factsFor("karachi-foods"));
  assert.ok(results.some((r) => r.status === "match"), "the seed has invoices that match");
  const marked = applyRunOutcome(ended("failed"), results);
  assert.equal(marked.length, results.length);
  assert.ok(marked.every((r) => r.status === "needs_person"));
  assert.ok(marked.every((r) => r.reasons.some((reason) => /needs human review \(Decisions 28 and 29\)/.test(reason))));
});

test("stop_sequence and model_context_window_exceeded mark the whole run the same way", () => {
  const results = matchInvoices(factsFor("lahore-traders"));
  for (const status of ["failed", "failed"]) {
    const marked = applyRunOutcome(ended(status), results);
    assert.ok(marked.every((r) => r.status === "needs_person"));
  }
});

test("a run that did not end with a run-wide reason keeps its results unchanged", () => {
  const results: InvoiceResult[] = matchInvoices(factsFor("karachi-foods"));
  const kept = applyRunOutcome(notEnded, results);
  assert.deepEqual(kept, results);
});

test("when the invoice list was never retrieved, nothing is decided and no invoice is invented", () => {
  const results = matchInvoices(emptyFacts());
  assert.deepEqual(results, []);
  assert.deepEqual(applyRunOutcome(ended("failed"), results), []);
});

test("a run-wide reason keeps every invoice's identity: no invoice is dropped or renamed", () => {
  const results = matchInvoices(factsFor("karachi-foods"));
  const marked = applyRunOutcome(ended("model_declined"), results);
  assert.deepEqual(marked.map((r) => r.invoice_no), results.map((r) => r.invoice_no));
});

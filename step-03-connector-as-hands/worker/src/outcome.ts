import { matchInvoices, type InvoiceResult } from "./match.ts";
import { emptyFacts, type Facts } from "./tools.ts";

// The run's outcome, as far as the invoice decisions go.
export interface RunOutcomeInput {
  status: string;
  markAllNeedsPerson: boolean;
  sharedCallFailure: boolean;
  acknowledgedFacts: Facts | null;
}

const SHARED_CALL_REASON =
  "a shared model call failed (terminal, non-retryable or retries exhausted) before this invoice's facts were acknowledged; human review required";

const UNDETAILED_REASON = "invoice details were not read (get_invoice did not succeed for this invoice); human review required";

// Run-wide rule (Decisions 28 and 29). A run that ended with a refusal, max_tokens,
// stop_sequence or model_context_window_exceeded makes every invoice Needs a person.
export function applyRunOutcome(
  run: { status: string; markAllNeedsPerson: boolean },
  results: InvoiceResult[],
): InvoiceResult[] {
  if (!run.markAllNeedsPerson) return results;
  return results.map((result) => ({
    ...result,
    status: "needs_person" as const,
    reasons: [
      ...result.reasons,
      `the run ended with ${run.status}; every invoice in the run needs human review (Decisions 28 and 29)`,
    ],
  }));
}

// Remote flow: an invoice on the connector's list whose details (get_invoice) were never read
// is still an invoice of the run. It is reported as Needs a person, with its list header, so no
// invoice is dropped from the output.
export function undetailedResults(facts: Facts): InvoiceResult[] {
  if (facts.listed === null) return [];
  const detailed = new Set((facts.invoices ?? []).map((invoice) => invoice.invoice_ref).filter((ref) => ref !== undefined));
  return facts.listed
    .filter((listed) => !detailed.has(listed.invoice_ref))
    .map((listed) => ({
      invoice_no: listed.invoice_no,
      supplier_id: listed.supplier_id,
      po_id: listed.po_id,
      total: listed.total,
      status: "needs_person" as const,
      reasons: [UNDETAILED_REASON],
      expected_total: null,
      price_difference: null,
      line_differences: [],
      outstanding: [],
    }));
}

// Shared model-call failure (Decision 23, extended to every terminal model-call failure).
// Invoices completed from acknowledged facts keep their normal result. Anything else,
// including facts sent in the failed request, is Needs a person. If the invoice list was
// never acknowledged, no invoice is output: no record is invented.
export function applySharedCallFailure(
  run: RunOutcomeInput,
  blockedPos: ReadonlySet<string>,
  blockedRefs: ReadonlySet<string> = new Set(),
): InvoiceResult[] {
  const acknowledged = run.acknowledgedFacts ?? emptyFacts();
  if (acknowledged.invoices === null && acknowledged.listed === null) return [];
  return [...matchInvoices(acknowledged, blockedPos, blockedRefs), ...undetailedResults(acknowledged)].map((result) =>
    result.status === "needs_person" ? { ...result, reasons: [...result.reasons, SHARED_CALL_REASON] } : result,
  );
}

// The final invoice results for a run. Other stops (budget, cost, time, turns, and the
// run-wide reasons) use the facts at the end of the run, as before.
export function finalResults(
  run: RunOutcomeInput,
  facts: Facts,
  blockedPos: ReadonlySet<string>,
  blockedRefs: ReadonlySet<string> = new Set(),
): InvoiceResult[] {
  if (run.sharedCallFailure) return applySharedCallFailure(run, blockedPos, blockedRefs);
  return applyRunOutcome(run, [...matchInvoices(facts, blockedPos, blockedRefs), ...undetailedResults(facts)]);
}

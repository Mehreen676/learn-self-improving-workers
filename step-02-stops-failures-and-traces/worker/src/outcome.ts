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

// Shared model-call failure (Decision 23, extended to every terminal model-call failure).
// Invoices completed from acknowledged facts keep their normal result. Anything else,
// including facts sent in the failed request, is Needs a person. If the invoice list was
// never acknowledged, no invoice is output: no record is invented.
export function applySharedCallFailure(run: RunOutcomeInput, blockedPos: ReadonlySet<string>): InvoiceResult[] {
  const acknowledged = run.acknowledgedFacts ?? emptyFacts();
  if (acknowledged.invoices === null) return [];
  return matchInvoices(acknowledged, blockedPos).map((result) =>
    result.status === "needs_person" ? { ...result, reasons: [...result.reasons, SHARED_CALL_REASON] } : result,
  );
}

// The final invoice results for a run. Other stops (budget, cost, time, turns, and the
// run-wide reasons) use the facts at the end of the run, as before.
export function finalResults(run: RunOutcomeInput, facts: Facts, blockedPos: ReadonlySet<string>): InvoiceResult[] {
  if (run.sharedCallFailure) return applySharedCallFailure(run, blockedPos);
  return applyRunOutcome(run, matchInvoices(facts, blockedPos));
}

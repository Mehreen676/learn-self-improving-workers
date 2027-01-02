// The acceptance check, per invoice (design decision "Acceptance and decision rules for a triage (1)").
//
// Every expected invoice gets exactly one hand-over row. A skipped, repeated or unexpected invoice is an
// acceptance rejection for that invoice only: the other valid invoices continue. A rejected invoice is
// needs_person with its reason. A matcher mismatch keeps its own status and reason. Only a row with status
// "match", and no human rejection, may become a proposal. An unexpected invoice is recorded as an anomaly
// and never gets a row, so it cannot be proposed.

export interface ProcessedInvoice {
  invoice_no: string;
  status: string;
  // The matcher's reasons for this invoice, kept as they are.
  reasons?: string[];
}

export interface HandoverRow {
  invoice_no: string;
  status: string;
  reasons: string[];
  // The approval row's proposal id, when a person rejected this invoice's proposal.
  decision_ref?: string;
}

export interface Anomaly {
  invoice_no: string;
  reason: string;
}

export interface RejectedDecision {
  invoice_no: string;
  proposal_id: string;
}

export interface Resolution {
  rows: HandoverRow[];
  anomalies: Anomaly[];
  statusByInvoice: Map<string, string>;
}

// The exact reasons. Reason text is part of the audit trail, so it is not reworded.
export const REJECTED_BY_PERSON = "rejected by a person";
export const CONNECTOR_UNAVAILABLE = "connector unavailable";
export const SKIPPED_REASON = "skipped: not processed in this run";
export const REPEATED_REASON = "repeated: listed more than once in this run";
export const UNEXPECTED_REASON = "not in the expected list";

export function resolveHandover(
  expected: readonly string[],
  processed: readonly ProcessedInvoice[],
  rejected: readonly RejectedDecision[],
): Resolution {
  const rejectedById = new Map(rejected.map((r) => [r.invoice_no, r.proposal_id]));
  const expectedUnique = [...new Set(expected)];
  const expectedSet = new Set(expectedUnique);

  const rows: HandoverRow[] = expectedUnique.map((invoice_no) => {
    const matches = processed.filter((p) => p.invoice_no === invoice_no);
    let row: HandoverRow;
    if (matches.length === 0) {
      row = { invoice_no, status: "needs_person", reasons: [SKIPPED_REASON] };
    } else if (matches.length > 1) {
      // One row only: a repeated invoice is never handed over twice.
      row = { invoice_no, status: "needs_person", reasons: [REPEATED_REASON] };
    } else {
      row = { invoice_no, status: matches[0]!.status, reasons: [...(matches[0]!.reasons ?? [])] };
    }
    const proposalId = rejectedById.get(invoice_no);
    if (proposalId !== undefined) {
      row = { invoice_no, status: "needs_person", reasons: [REJECTED_BY_PERSON], decision_ref: proposalId };
    }
    return row;
  });

  const anomalies: Anomaly[] = [...new Set(processed.map((p) => p.invoice_no))]
    .filter((invoice_no) => !expectedSet.has(invoice_no))
    .sort()
    .map((invoice_no) => ({ invoice_no, reason: UNEXPECTED_REASON }));

  const statusByInvoice = new Map(rows.map((r) => [r.invoice_no, r.status]));
  return { rows, anomalies, statusByInvoice };
}

// The batch-level check from the earlier design. The run no longer refuses on it; kept for its tests.
export interface AcceptanceResult {
  accepted: boolean;
  missing: string[];
  duplicated: string[];
  unexpected: string[];
  reasons: string[];
}

export function checkAcceptance(expected: readonly string[], processed: readonly ProcessedInvoice[]): AcceptanceResult {
  const expectedSet = new Set(expected);
  const counts = new Map<string, number>();
  for (const row of processed) counts.set(row.invoice_no, (counts.get(row.invoice_no) ?? 0) + 1);

  const missing = [...expectedSet].filter((invoice) => !counts.has(invoice)).sort();
  const duplicated = [...counts].filter(([invoice, n]) => expectedSet.has(invoice) && n > 1).map(([invoice]) => invoice).sort();
  const unexpected = [...counts.keys()].filter((invoice) => !expectedSet.has(invoice)).sort();

  const reasons: string[] = [];
  if (missing.length > 0) reasons.push(`skipped: ${missing.join(", ")}`);
  if (duplicated.length > 0) reasons.push(`repeated: ${duplicated.join(", ")}`);
  if (unexpected.length > 0) reasons.push(`not in the expected list: ${unexpected.join(", ")}`);
  return { accepted: reasons.length === 0, missing, duplicated, unexpected, reasons };
}

import { appendProposal, readApprovals, type ProposalRow } from "./approvals.ts";

// propose_ready_to_pay. It only appends a proposal row to approvals.csv. It never pays, and it never
// changes an invoice's status. A person decides the proposal later, in approvals.csv.

export class ProposalRefused extends Error {}

export interface ProposeInput {
  invoice_no: string;
  reason: string;
  // The status the triage gave this invoice. Only "match" (a full match) is eligible.
  status: string;
  company: string;
  run_id: string;
  now: string;
}

export function isFullMatch(status: string): boolean {
  return status === "match";
}

export function proposeReadyToPay(path: string, input: ProposeInput): ProposalRow {
  if (!isFullMatch(input.status)) throw new ProposalRefused("only a full match can be proposed for payment");
  if (input.invoice_no.trim() === "") throw new ProposalRefused("the invoice number is empty");
  const state = readApprovals(path);
  // One proposal per company and invoice, across all runs: a retry or a new run cannot ask again,
  // whether the earlier proposal is pending, approved or rejected.
  if (state.proposals.some((p) => p.company === input.company && p.invoice_no === input.invoice_no)) {
    throw new ProposalRefused("this invoice already has a proposal for this company (pending or decided); it cannot be proposed again");
  }
  const row: ProposalRow = {
    proposal_id: `${input.run_id}/${input.invoice_no}`,
    run_id: input.run_id,
    company: input.company,
    invoice_no: input.invoice_no,
    reason: input.reason,
    recorded_at: input.now,
  };
  appendProposal(path, row);
  return row;
}

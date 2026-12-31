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
  if (state.proposals.some((p) => p.run_id === input.run_id && p.invoice_no === input.invoice_no)) {
    throw new ProposalRefused("this invoice already has a proposal in this run");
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

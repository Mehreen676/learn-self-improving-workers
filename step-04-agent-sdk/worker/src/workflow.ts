import { pendingProposals, readApprovals, type ProposalRow } from "./approvals.ts";

// The human approval step. A run continues only when every proposal has a recorded human decision.
// An invoice is ready to pay only when its proposal has a recorded "approved" decision. Nothing else
// in this worker moves an invoice to ready to pay.

export type WorkflowStep = { kind: "paused"; pending: ProposalRow[] } | { kind: "ready" };

export function workflowStep(approvalsPath: string): WorkflowStep {
  const pending = pendingProposals(readApprovals(approvalsPath));
  return pending.length > 0 ? { kind: "paused", pending } : { kind: "ready" };
}

// The invoices a person has approved. Rejected and undecided proposals are not in this list.
export function readyToPayInvoices(approvalsPath: string): string[] {
  const state = readApprovals(approvalsPath);
  const approved = new Set(state.decisions.filter((d) => d.decision === "approved").map((d) => d.proposal_id));
  return state.proposals.filter((p) => approved.has(p.proposal_id)).map((p) => p.invoice_no);
}

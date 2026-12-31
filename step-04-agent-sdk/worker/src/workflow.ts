import { pendingProposals, readApprovals, type ProposalRow } from "./approvals.ts";

// The workflow continues only when every proposal has a recorded human decision. While any proposal
// is undecided, the run is paused, and the runner must not start another turn.

export type WorkflowStep = { kind: "paused"; pending: ProposalRow[] } | { kind: "ready" };

export function workflowStep(approvalsPath: string): WorkflowStep {
  const pending = pendingProposals(readApprovals(approvalsPath));
  return pending.length > 0 ? { kind: "paused", pending } : { kind: "ready" };
}

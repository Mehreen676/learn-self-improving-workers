import { existsSync, readFileSync, appendFileSync, writeFileSync } from "node:fs";

// The approvals log. Append-only: a proposal row is written by the tool, and a decision row is
// written only by a person. Nothing in this module pays anything or changes an invoice's status.

export const APPROVALS_HEADER = ["kind", "proposal_id", "run_id", "company", "invoice_no", "reason", "decision", "decided_by", "recorded_at"] as const;

export interface ProposalRow {
  proposal_id: string;
  run_id: string;
  company: string;
  invoice_no: string;
  reason: string;
  recorded_at: string;
}

export interface DecisionRow {
  proposal_id: string;
  decision: "approved" | "rejected";
  decided_by: string;
  recorded_at: string;
}

export interface ApprovalsState {
  proposals: ProposalRow[];
  decisions: DecisionRow[];
}

// RFC 4180 quoting: wrap a field in quotes when it holds a comma, a quote or a line break.
export function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function csvLine(fields: readonly string[]): string {
  return fields.map(csvField).join(",") + "\n";
}

// Splits one CSV text into rows of fields, honouring quoted fields with commas and quotes.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length > 0) { row.push(field); if (row.some((f) => f !== "")) rows.push(row); }
  return rows;
}

export function ensureApprovalsFile(path: string): void {
  if (!existsSync(path)) writeFileSync(path, csvLine([...APPROVALS_HEADER]));
}

// Reads the log. Every row must match the header, or the log is refused as damaged.
export function readApprovals(path: string): ApprovalsState {
  if (!existsSync(path)) return { proposals: [], decisions: [] };
  const rows = parseCsv(readFileSync(path, "utf8"));
  const [header, ...body] = rows;
  if (!header || header.join(",") !== APPROVALS_HEADER.join(",")) throw new Error("approvals.csv has an unexpected header; refusing to read it");
  const state: ApprovalsState = { proposals: [], decisions: [] };
  for (const row of body) {
    if (row.length !== APPROVALS_HEADER.length) throw new Error("approvals.csv has a row with the wrong number of fields; refusing to read it");
    const r = Object.fromEntries(APPROVALS_HEADER.map((k, i) => [k, row[i]!])) as Record<(typeof APPROVALS_HEADER)[number], string>;
    if (r.kind === "proposal") {
      state.proposals.push({ proposal_id: r.proposal_id, run_id: r.run_id, company: r.company, invoice_no: r.invoice_no, reason: r.reason, recorded_at: r.recorded_at });
    } else if (r.kind === "decision") {
      if (r.decision !== "approved" && r.decision !== "rejected") throw new Error("approvals.csv has a decision that is neither approved nor rejected; refusing to read it");
      state.decisions.push({ proposal_id: r.proposal_id, decision: r.decision, decided_by: r.decided_by, recorded_at: r.recorded_at });
    } else throw new Error("approvals.csv has an unknown row kind; refusing to read it");
  }
  return state;
}

function appendRow(path: string, kind: "proposal" | "decision", values: Partial<Record<(typeof APPROVALS_HEADER)[number], string>>): void {
  ensureApprovalsFile(path);
  const line = APPROVALS_HEADER.map((k) => (k === "kind" ? kind : (values[k] ?? "")));
  appendFileSync(path, csvLine(line));
}

export function appendProposal(path: string, row: ProposalRow): void {
  appendRow(path, "proposal", row);
}

// A person records the decision. A proposal can be decided once only, and the decision must name an existing proposal.
export function recordDecision(path: string, decision: DecisionRow): void {
  const state = readApprovals(path);
  if (!state.proposals.some((p) => p.proposal_id === decision.proposal_id)) throw new Error("no such proposal; nothing was recorded");
  if (state.decisions.some((d) => d.proposal_id === decision.proposal_id)) throw new Error("this proposal already has a decision; nothing was recorded");
  appendRow(path, "decision", { proposal_id: decision.proposal_id, decision: decision.decision, decided_by: decision.decided_by, recorded_at: decision.recorded_at });
}

// The proposals a person rejected, for one company. The runner and the propose prompt both use this lookup.
export function rejectedProposalsFor(path: string, company: string): Array<{ invoice_no: string; proposal_id: string }> {
  const state = readApprovals(path);
  const rejectedIds = new Set(state.decisions.filter((d) => d.decision === "rejected").map((d) => d.proposal_id));
  return state.proposals
    .filter((p) => p.company === company && rejectedIds.has(p.proposal_id))
    .map((p) => ({ invoice_no: p.invoice_no, proposal_id: p.proposal_id }));
}

export function pendingProposals(state: ApprovalsState): ProposalRow[] {
  const decided = new Set(state.decisions.map((d) => d.proposal_id));
  return state.proposals.filter((p) => !decided.has(p.proposal_id));
}

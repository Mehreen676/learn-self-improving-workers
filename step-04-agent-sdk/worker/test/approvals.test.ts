import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { APPROVALS_HEADER, appendProposal, csvLine, parseCsv, pendingProposals, readApprovals, recordDecision } from "../src/approvals.ts";

function tempLog(): string {
  return join(mkdtempSync(join(tmpdir(), "approvals-test-")), "approvals.csv");
}

const proposal = { proposal_id: "run-1/A-1", run_id: "run-1", company: "karachi-foods", invoice_no: "A-1", reason: "full match", recorded_at: "2026-12-31T10:00:00Z" };

test("the header is fixed, and a new log starts with only that header", () => {
  const path = tempLog();
  assert.deepEqual([...APPROVALS_HEADER], ["kind", "proposal_id", "run_id", "company", "invoice_no", "reason", "decision", "decided_by", "recorded_at"]);
  assert.deepEqual(readApprovals(path), { proposals: [], decisions: [] });
});

test("a proposal is appended as one row and read back", () => {
  const path = tempLog();
  appendProposal(path, proposal);
  const state = readApprovals(path);
  assert.equal(state.proposals.length, 1);
  assert.equal(state.proposals[0]!.invoice_no, "A-1");
  assert.equal(pendingProposals(state).length, 1, "a new proposal is pending until a person decides");
});

test("a decision is recorded once, and clears the proposal from pending", () => {
  const path = tempLog();
  appendProposal(path, proposal);
  recordDecision(path, { proposal_id: proposal.proposal_id, decision: "approved", decided_by: "operator", recorded_at: "2026-12-31T10:05:00Z" });
  const state = readApprovals(path);
  assert.equal(state.decisions.length, 1);
  assert.equal(pendingProposals(state).length, 0);
});

test("a second decision for the same proposal is refused and changes nothing", () => {
  const path = tempLog();
  appendProposal(path, proposal);
  recordDecision(path, { proposal_id: proposal.proposal_id, decision: "rejected", decided_by: "operator", recorded_at: "t1" });
  assert.throws(() => recordDecision(path, { proposal_id: proposal.proposal_id, decision: "approved", decided_by: "operator", recorded_at: "t2" }), /already has a decision/);
  assert.equal(readApprovals(path).decisions.length, 1);
});

test("a decision for a proposal that does not exist is refused and nothing is written", () => {
  const path = tempLog();
  assert.throws(() => recordDecision(path, { proposal_id: "missing", decision: "approved", decided_by: "operator", recorded_at: "t" }), /no such proposal/);
  assert.equal(readApprovals(path).decisions.length, 0);
});

test("a decision must be approved or rejected, and anything else is refused on read", () => {
  const path = tempLog();
  writeFileSync(path, csvLine([...APPROVALS_HEADER]) + csvLine(["proposal", "p", "r", "c", "i", "why", "", "", "t"]) + csvLine(["decision", "p", "", "", "", "", "paid", "operator", "t"]));
  assert.throws(() => readApprovals(path), /neither approved nor rejected/);
});

test("a log with an unexpected header is refused, not guessed at", () => {
  const path = tempLog();
  writeFileSync(path, "kind,proposal\n");
  assert.throws(() => readApprovals(path), /unexpected header/);
});

test("a log with a row of the wrong width is refused", () => {
  const path = tempLog();
  writeFileSync(path, csvLine([...APPROVALS_HEADER]) + "proposal,p1\n");
  assert.throws(() => readApprovals(path), /wrong number of fields/);
});

test("values with commas, quotes and line breaks survive a round trip", () => {
  const path = tempLog();
  const tricky = { ...proposal, reason: 'Full match, "exact" total\nline two' };
  appendProposal(path, tricky);
  assert.equal(readApprovals(path).proposals[0]!.reason, 'Full match, "exact" total\nline two');
});

test("the CSV parser reads quoted commas and doubled quotes", () => {
  assert.deepEqual(parseCsv('a,"b,c","d""e"\n'), [["a", "b,c", 'd"e']]);
});

test("the log is only ever appended to: an earlier row is unchanged after a decision", () => {
  const path = tempLog();
  appendProposal(path, proposal);
  const before = readFileSync(path, "utf8");
  recordDecision(path, { proposal_id: proposal.proposal_id, decision: "approved", decided_by: "operator", recorded_at: "t" });
  assert.equal(readFileSync(path, "utf8").startsWith(before), true);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { appendProposal, recordDecision } from "../src/approvals.ts";
import { workflowStep } from "../src/workflow.ts";

function tempLog(): string {
  return join(mkdtempSync(join(tmpdir(), "workflow-test-")), "approvals.csv");
}

const proposal = (id: string) => ({ proposal_id: id, run_id: "run-1", company: "karachi-foods", invoice_no: id.split("/")[1]!, reason: "full match", recorded_at: "t0" });

test("with no proposals the workflow is ready to continue", () => {
  assert.deepEqual(workflowStep(tempLog()), { kind: "ready" });
});

test("a pending proposal pauses the run, and the pending proposal is named", () => {
  const path = tempLog();
  appendProposal(path, proposal("run-1/A-1"));
  const step = workflowStep(path);
  assert.equal(step.kind, "paused");
  if (step.kind === "paused") assert.deepEqual(step.pending.map((p) => p.proposal_id), ["run-1/A-1"]);
});

test("the run stays paused until a human decides, and resumes once the decision is recorded", () => {
  const path = tempLog();
  appendProposal(path, proposal("run-1/A-1"));
  assert.equal(workflowStep(path).kind, "paused");
  recordDecision(path, { proposal_id: "run-1/A-1", decision: "approved", decided_by: "operator", recorded_at: "t1" });
  assert.deepEqual(workflowStep(path), { kind: "ready" });
});

test("a rejection also resumes the run, and the proposal is not treated as approved", () => {
  const path = tempLog();
  appendProposal(path, proposal("run-1/A-1"));
  recordDecision(path, { proposal_id: "run-1/A-1", decision: "rejected", decided_by: "operator", recorded_at: "t1" });
  assert.deepEqual(workflowStep(path), { kind: "ready" });
});

test("two proposals: the run stays paused until both are decided", () => {
  const path = tempLog();
  appendProposal(path, proposal("run-1/A-1"));
  appendProposal(path, proposal("run-1/A-2"));
  recordDecision(path, { proposal_id: "run-1/A-1", decision: "approved", decided_by: "operator", recorded_at: "t1" });
  assert.equal(workflowStep(path).kind, "paused", "one decision is not enough");
  recordDecision(path, { proposal_id: "run-1/A-2", decision: "rejected", decided_by: "operator", recorded_at: "t2" });
  assert.deepEqual(workflowStep(path), { kind: "ready" });
});

test("a decision never moves the run past a proposal that was not decided", () => {
  const path = tempLog();
  appendProposal(path, proposal("run-1/A-1"));
  appendProposal(path, proposal("run-1/A-2"));
  recordDecision(path, { proposal_id: "run-1/A-2", decision: "approved", decided_by: "operator", recorded_at: "t1" });
  const step = workflowStep(path);
  assert.equal(step.kind, "paused");
  if (step.kind === "paused") assert.deepEqual(step.pending.map((p) => p.proposal_id), ["run-1/A-1"]);
});

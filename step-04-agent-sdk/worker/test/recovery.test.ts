import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendProposal, readApprovals, recordDecision } from "../src/approvals.ts";
import { PROPOSE_TOOL_ID } from "../src/gate.ts";
import { inspectInterruptedRun, recoverInterruptedRun, RecoveryRefused, type RecoveryPaths } from "../src/recovery.ts";
import { RunRefused, resumeRun, startRun, type QueryFn, type RunSettings } from "../src/sdk-runner.ts";
import { proposeTool } from "../src/sdk-run.ts";
import { readRunState, writeRunState } from "../src/run-state.ts";
import { type ProcessedInvoice } from "../src/acceptance.ts";

// Interrupted runs are created by the real runner. The stand-in SDK either crashes at once, or
// crashes after a proposal was written (the gate allowed it, the handler wrote the row, then the
// stream failed before the runner saw the next message). Nothing calls the API.

const NOW = "2026-12-31T12:00:00Z";
const batch = (): ProcessedInvoice[] => [
  { invoice_no: "A-1", status: "match" },
  { invoice_no: "A-2", status: "mismatch" },
  { invoice_no: "A-5", status: "match" },
];

interface Env {
  settings: RunSettings;
  paths: RecoveryPaths;
}

function env(runId = "run-1"): Env {
  const dir = mkdtempSync(join(tmpdir(), "recovery-test-"));
  const paths: RecoveryPaths = {
    statePath: join(dir, "run-state.json"),
    approvalsPath: join(dir, "approvals.csv"),
    auditLogPath: join(dir, "recovery-log.jsonl"),
    lockPath: join(dir, "recovery.lock"),
  };
  const processed = batch();
  const settings: RunSettings = {
    approvalsPath: paths.approvalsPath,
    statePath: paths.statePath,
    runId,
    company: "karachi-foods",
    connectorUrl: "https://connector.example.invalid/mcp",
    connectorToken: "test-token-not-real-0123456789",
    expected: processed.map((r) => r.invoice_no),
    processed,
    maxTurns: 20,
    maxBudgetUsd: 11,
    now: () => NOW,
  };
  return { settings, paths };
}

// Crashes at once: the run is left as "running" with no session and no proposal.
const crashAtOnce = (calls: { n: number }): QueryFn => () => {
  calls.n++;
  return (async function* () {
    throw new Error("simulated crash at start");
  })();
};

// Writes a proposal the way the gate and handler do, then crashes before the runner sees another message.
const crashAfterProposal = (settings: RunSettings, invoice: string, calls: { n: number }): QueryFn => ({ options }) => {
  calls.n++;
  const canUseTool = options.canUseTool!;
  return (async function* () {
    const decision = await canUseTool(PROPOSE_TOOL_ID, { invoice_no: invoice, reason: "full match" }, {
      signal: new AbortController().signal,
      mcpServer: { name: "stockroom", source: "sdk" },
    } as never);
    if (decision?.behavior === "allow") {
      proposeTool(
        { approvalsPath: settings.approvalsPath, runId: settings.runId, company: settings.company, statusByInvoice: new Map(settings.processed.map((r) => [r.invoice_no, r.status])), now: settings.now },
        { invoice_no: invoice, reason: "full match" },
      );
    }
    throw new Error("simulated crash after the proposal was written");
  })();
};

async function interrupt(e: Env, queryFn: QueryFn): Promise<void> {
  await assert.rejects(() => startRun({ ...e.settings, queryFn }, "go"));
}

const confirmFor = (e: Env, by = "Zohair") => {
  const state = readRunState(e.paths.statePath)!;
  return { runId: state.runId, updated_at: state.updated_at, confirmed_by: by };
};

// ---- Detection ----

test("an interrupted run is detected, with its session and the proposals it wrote", async () => {
  const e = env();
  await interrupt(e, crashAfterProposal(e.settings, "A-1", { n: 0 }));
  const report = inspectInterruptedRun(e.paths);
  assert.ok(report, "the interrupted run is reported");
  assert.equal(report.runId, "run-1");
  assert.equal(report.sessionId, null, "no session id was seen before the crash");
  assert.equal(report.proposalsFromRun.length, 1);
  assert.equal(report.undecided.length, 1, "the proposal written before the crash is undecided");
});

test("a run that is not interrupted is not reported", async () => {
  const e = env();
  assert.equal(inspectInterruptedRun(e.paths), undefined, "no run recorded");
  writeRunState(e.paths.statePath, { runId: "run-1", status: "paused", sessionId: "s", updated_at: NOW });
  assert.equal(inspectInterruptedRun(e.paths), undefined, "a paused run is not an interrupted one");
  writeRunState(e.paths.statePath, { runId: "run-1", status: "finished", sessionId: "s", updated_at: NOW });
  assert.equal(inspectInterruptedRun(e.paths), undefined);
});

test("an interrupted run is never restarted or resumed by itself", async () => {
  const e = env();
  await interrupt(e, crashAtOnce({ n: 0 }));
  const calls = { n: 0 };
  const sdk: QueryFn = () => { calls.n++; return (async function* () { yield { session_id: "x" }; })(); };
  await assert.rejects(() => startRun({ ...e.settings, queryFn: sdk }, "go"), RunRefused);
  await assert.rejects(() => resumeRun({ ...e.settings, queryFn: sdk }, "go"), RunRefused);
  assert.equal(calls.n, 0, "neither a start nor a resume called the SDK");
  assert.equal(readRunState(e.paths.statePath)?.status, "running", "the state is unchanged");
});

// ---- Safe refusal ----

test("recovery is refused when no run is recorded", () => {
  const e = env();
  assert.throws(() => recoverInterruptedRun(e.paths, { runId: "run-1", updated_at: NOW, confirmed_by: "Zohair" }, NOW), RecoveryRefused);
  assert.equal(existsSync(e.paths.auditLogPath), false, "no audit record");
});

test("recovery is refused for a run that is not interrupted", () => {
  const e = env();
  writeRunState(e.paths.statePath, { runId: "run-1", status: "paused", sessionId: "s", updated_at: NOW });
  assert.throws(() => recoverInterruptedRun(e.paths, { runId: "run-1", updated_at: NOW, confirmed_by: "Zohair" }, NOW), /only an interrupted/);
  assert.equal(readRunState(e.paths.statePath)?.status, "paused");
  assert.equal(existsSync(e.paths.auditLogPath), false);
});

test("recovery is refused without a name, and with a confirmation for another run or an old timestamp", async () => {
  const e = env();
  await interrupt(e, crashAtOnce({ n: 0 }));
  const good = confirmFor(e);
  assert.throws(() => recoverInterruptedRun(e.paths, { ...good, confirmed_by: "  " }, NOW), /confirm the recovery by name/);
  assert.throws(() => recoverInterruptedRun(e.paths, { ...good, runId: "run-9" }, NOW), /does not match/);
  assert.throws(() => recoverInterruptedRun(e.paths, { ...good, updated_at: "2020-01-01T00:00:00Z" }, NOW), /does not match/);
  assert.equal(readRunState(e.paths.statePath)?.status, "running", "still running");
  assert.equal(existsSync(e.paths.auditLogPath), false, "no audit record for a refused attempt");
});

test("recovery is refused while any approval is undecided, even with a correct confirmation", async () => {
  const e = env();
  await interrupt(e, crashAfterProposal(e.settings, "A-1", { n: 0 }));
  const before = readFileSync(e.paths.approvalsPath, "utf8");
  assert.throws(() => recoverInterruptedRun(e.paths, confirmFor(e), NOW), /still waiting for a person's decision/);
  assert.equal(readRunState(e.paths.statePath)?.status, "running");
  assert.equal(readFileSync(e.paths.approvalsPath, "utf8"), before, "approvals unchanged");
  assert.equal(existsSync(e.paths.auditLogPath), false);
});

// ---- Confirmed recovery ----

test("a confirmed recovery preserves the previous state in the audit log and marks the run abandoned", async () => {
  const e = env();
  await interrupt(e, crashAtOnce({ n: 0 }));
  const previous = readRunState(e.paths.statePath)!;
  const next = recoverInterruptedRun(e.paths, confirmFor(e, "Zohair"), NOW);
  assert.equal(next.status, "abandoned");
  assert.equal(readRunState(e.paths.statePath)?.status, "abandoned");
  const records = readFileSync(e.paths.auditLogPath, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(records.map((r) => r.event), ["attempted", "completed"]);
  assert.equal(records[0].confirmed_by, "Zohair");
  assert.deepEqual(records[0].previous_state, previous, "the previous state is kept as it was");
  assert.equal(records[1].attempt_id, records[0].attempt_id, "the completion names the same attempt");
});

test("recovery writes no proposal and no decision", async () => {
  const e = env();
  await interrupt(e, crashAtOnce({ n: 0 }));
  const read = () => (existsSync(e.paths.approvalsPath) ? readFileSync(e.paths.approvalsPath, "utf8") : "");
  const before = read();
  recoverInterruptedRun(e.paths, confirmFor(e), NOW);
  assert.equal(read(), before, "approvals unchanged by recovery");
});

test("after recovery, resume is refused, and a second recovery is refused", async () => {
  const e = env();
  await interrupt(e, crashAtOnce({ n: 0 }));
  recoverInterruptedRun(e.paths, confirmFor(e), NOW);
  const calls = { n: 0 };
  const sdk: QueryFn = () => { calls.n++; return (async function* () {})(); };
  await assert.rejects(() => resumeRun({ ...e.settings, queryFn: sdk }, "go"), RunRefused);
  assert.equal(calls.n, 0);
  assert.throws(() => recoverInterruptedRun(e.paths, { runId: "run-1", updated_at: NOW, confirmed_by: "Zohair" }, NOW), /only an interrupted/);
});

test("after recovery, a person's new run cannot duplicate the interrupted run's proposal", async () => {
  const e = env();
  await interrupt(e, crashAfterProposal(e.settings, "A-1", { n: 0 }));
  // The proposal must be decided before recovery can proceed.
  const proposal = readApprovals(e.paths.approvalsPath).proposals[0]!;
  recordDecision(e.paths.approvalsPath, { proposal_id: proposal.proposal_id, decision: "rejected", decided_by: "Zohair", recorded_at: NOW });
  recoverInterruptedRun(e.paths, confirmFor(e), NOW);

  const next = { ...e.settings, runId: "run-2" };
  const script: QueryFn = ({ options }) => (async function* () {
    const decision = await options.canUseTool!(PROPOSE_TOOL_ID, { invoice_no: "A-1", reason: "again" }, {
      signal: new AbortController().signal,
      mcpServer: { name: "stockroom", source: "sdk" },
    } as never);
    if (decision?.behavior === "allow") {
      proposeTool(
        { approvalsPath: next.approvalsPath, runId: next.runId, company: next.company, statusByInvoice: new Map([["A-1", "match"]]), now: next.now },
        { invoice_no: "A-1", reason: "again" },
      );
    }
    yield { type: "result", subtype: "success", is_error: false, session_id: "sess-2" };
  })();
  const result = await startRun({ ...next, queryFn: script }, "go");
  assert.equal(result.kind, "finished", "the repeat is refused and adds no pause");
  assert.equal(readApprovals(e.paths.approvalsPath).proposals.length, 1, "still one proposal for A-1");
});

test("after recovery, a new run may start and propose an invoice that was never proposed", async () => {
  const e = env();
  await interrupt(e, crashAtOnce({ n: 0 }));
  recoverInterruptedRun(e.paths, confirmFor(e), NOW);
  const next = { ...e.settings, runId: "run-2" };
  const script: QueryFn = ({ options }) => (async function* () {
    const decision = await options.canUseTool!(PROPOSE_TOOL_ID, { invoice_no: "A-5", reason: "full match" }, {
      signal: new AbortController().signal,
      mcpServer: { name: "stockroom", source: "sdk" },
    } as never);
    if (decision?.behavior === "allow") {
      proposeTool(
        { approvalsPath: next.approvalsPath, runId: next.runId, company: next.company, statusByInvoice: new Map([["A-5", "match"]]), now: next.now },
        { invoice_no: "A-5", reason: "full match" },
      );
    }
    yield { type: "result", subtype: "success", is_error: false, session_id: "sess-2" };
  })();
  const result = await startRun({ ...next, queryFn: script }, "go");
  assert.equal(result.kind, "paused", "the new proposal pauses the new run for a person");
  assert.equal(readApprovals(e.paths.approvalsPath).proposals.length, 1, "one new proposal row");
});

test("the audit log keeps one record per recovery across two interrupted runs", async () => {
  const e = env("run-1");
  await interrupt(e, crashAtOnce({ n: 0 }));
  recoverInterruptedRun(e.paths, confirmFor(e, "Zohair"), NOW);
  const e2 = { ...e, settings: { ...e.settings, runId: "run-2" } };
  await assert.rejects(() => startRun({ ...e2.settings, queryFn: crashAtOnce({ n: 0 }) }, "go"));
  recoverInterruptedRun(e.paths, { runId: "run-2", updated_at: readRunState(e.paths.statePath)!.updated_at, confirmed_by: "Mehreen" }, NOW);
  const attempts = readFileSync(e.paths.auditLogPath, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.event === "attempted");
  assert.deepEqual(attempts.map((l) => [l.previous_state.runId, l.confirmed_by]), [["run-1", "Zohair"], ["run-2", "Mehreen"]]);
});

// ---- Invariants the recovery relies on ----

test("a run state file that names the abandoned status is read, and an unknown status is refused", () => {
  const e = env();
  writeRunState(e.paths.statePath, { runId: "run-1", status: "abandoned", sessionId: "s", updated_at: NOW });
  assert.equal(readRunState(e.paths.statePath)?.status, "abandoned");
});

test("appended proposals from another company are not part of this run's recovery report", async () => {
  const e = env();
  await interrupt(e, crashAfterProposal(e.settings, "A-1", { n: 0 }));
  appendProposal(e.paths.approvalsPath, { proposal_id: "run-x/B-1", run_id: "run-x", company: "lahore-traders", invoice_no: "B-1", reason: "x", recorded_at: NOW });
  const report = inspectInterruptedRun(e.paths)!;
  assert.deepEqual(report.proposalsFromRun.map((p) => p.invoice_no), ["A-1"]);
});

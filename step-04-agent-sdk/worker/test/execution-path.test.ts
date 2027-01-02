import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendProposal, readApprovals, recordDecision } from "../src/approvals.ts";
import { decideToolUse, PROPOSE_TOOL_ID } from "../src/gate.ts";
import { proposeTool } from "../src/sdk-run.ts";
import { RunRefused, resumeRun, startRun, type QueryFn, type RunResult, type RunSettings } from "../src/sdk-runner.ts";
import { readyToPayInvoices } from "../src/workflow.ts";
import { CONNECTOR_UNAVAILABLE, REJECTED_BY_PERSON } from "../src/acceptance.ts";
import { type ProcessedInvoice } from "../src/acceptance.ts";
import { readRunState } from "../src/run-state.ts";

// These tests run the real execution path (sdk-runner.ts: batch acceptance, gate, proposal handler,
// pause and resume, run state, hand-over). Only the SDK's query is replaced. The stand-in follows the
// documented order: for each tool call it asks options.canUseTool, runs the tool only if allowed, and
// then yields a message. Nothing calls the API. The real SDK is not exercised here (see NOTES.md).

const CONNECTOR_IDS = ["list_open_invoices", "get_invoice", "get_purchase_order", "get_goods_receipt"].map(
  (t) => `mcp__ap-connector__${t}`,
);
const PROPOSE = PROPOSE_TOOL_ID;

interface ModelCall {
  tool: string;
  input: Record<string, unknown>;
}

interface Trace {
  asked: string[];
  ran: string[];
  denied: string[];
  queryCalls: number;
  options: Array<Record<string, unknown>>;
}

const freshTrace = (): Trace => ({ asked: [], ran: [], denied: [], queryCalls: 0, options: [] });

function batch(): ProcessedInvoice[] {
  return [
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-2", status: "mismatch" },
    { invoice_no: "A-3", status: "mismatch_possible_duplicate" },
    { invoice_no: "A-4", status: "needs_person" },
    { invoice_no: "A-5", status: "match" },
  ];
}

function newSettings(overrides: Partial<RunSettings> = {}): RunSettings {
  const dir = mkdtempSync(join(tmpdir(), "exec-path-"));
  const processed = batch();
  return {
    approvalsPath: join(dir, "approvals.csv"),
    statePath: join(dir, "run-state.json"),
    runId: "run-1",
    company: "karachi-foods",
    connectorUrl: "https://connector.example.invalid/mcp",
    connectorToken: "test-token-not-real-0123456789",
    expected: processed.map((r) => r.invoice_no),
    processed,
    maxTurns: 20,
    maxBudgetUsd: 11,
    now: () => "2026-12-31T00:00:00Z",
    ...overrides,
  };
}

// The stand-in SDK. `script` is what the model asks for, in order. For each call it asks the gate, and if
// the gate allows it, runs the tool (the same handler the SDK server uses) before yielding the next message.
// The final result message, shaped like the installed SDK 0.3.358 types (sdk.d.ts: SDKResultSuccess, SDKResultError).
const successResult = (session_id: string) => ({ type: "result", subtype: "success", is_error: false, session_id, num_turns: 1, result: "ok", stop_reason: "end_turn", duration_ms: 1, duration_api_ms: 1 });
export const errorResultFixture = (subtype: string, session_id = "sess-1") => ({ type: "result", subtype, is_error: true, session_id, num_turns: 20, stop_reason: null, duration_ms: 1, duration_api_ms: 1 });

// finalResult: the message the stream ends with. The default is a success result; null ends with no result at all.
function fakeSdk(script: ModelCall[], trace: Trace, settings: RunSettings, beforeCall?: () => void, sessionId = "sess-1", finalResult?: unknown | null): QueryFn {
  return ({ options }) => {
    trace.queryCalls++;
    trace.options.push(options as unknown as Record<string, unknown>);
    const canUseTool = options.canUseTool!;
    return (async function* () {
      for (const call of script) {
        beforeCall?.();
        trace.asked.push(call.tool);
        const server = call.tool.startsWith("mcp__stockroom__")
          ? { name: "stockroom", source: "sdk" }
          : call.tool.startsWith("mcp__ap-connector__")
            ? { name: "ap-connector", source: "dynamic" }
            : undefined;
        const decision = await canUseTool(call.tool, call.input, { signal: new AbortController().signal, mcpServer: server } as never);
        if (decision?.behavior === "allow") {
          trace.ran.push(call.tool);
          runAllowed(settings, call);
        } else trace.denied.push(call.tool);
        yield { session_id: sessionId };
      }
      if (finalResult !== null) yield (finalResult ?? successResult(sessionId)) as { session_id?: string };
    })();
  };
}

// What the SDK runs after the gate allows a call: the proposal handler, or the connector (stubbed here).
function runAllowed(settings: RunSettings, call: ModelCall) {
  if (call.tool !== PROPOSE) return { text: "stub connector answer", isError: false };
  return proposeTool(
    {
      approvalsPath: settings.approvalsPath,
      runId: settings.runId,
      company: settings.company,
      statusByInvoice: new Map(settings.processed.map((r) => [r.invoice_no, r.status])),
      now: settings.now,
    },
    { invoice_no: String(call.input.invoice_no), reason: String(call.input.reason ?? "") },
  );
}

const withSdk = (settings: RunSettings, script: ModelCall[], trace: Trace, beforeCall?: () => void): RunSettings => ({
  ...settings,
  queryFn: fakeSdk(script, trace, settings, beforeCall),
});

const start = (settings: RunSettings, script: ModelCall[], trace: Trace) =>
  startRun(withSdk(settings, script, trace), "triage the batch");
const resume = (settings: RunSettings, script: ModelCall[], trace: Trace) =>
  resumeRun(withSdk(settings, script, trace), "a person has decided; continue");

const fullMatch = (invoice: string): ModelCall => ({ tool: PROPOSE, input: { invoice_no: invoice, reason: "full match" } });
const decide = (settings: RunSettings, decision: "approved" | "rejected", invoice = "A-1") => {
  const proposal = readApprovals(settings.approvalsPath).proposals.find((p) => p.invoice_no === invoice)!;
  recordDecision(settings.approvalsPath, {
    proposal_id: proposal.proposal_id,
    decision,
    decided_by: "a person",
    recorded_at: "2026-12-31T01:00:00Z",
  });
};

// ---- Gate: every tool call is asked, and non-match or unknown invoices never get a proposal ----

test("all five worker tools are asked of the gate before they run", async () => {
  const settings = newSettings();
  const trace = freshTrace();
  const script = [...CONNECTOR_IDS.map((tool) => ({ tool, input: { invoice_no: "A-1" } })), fullMatch("A-1")];
  const result = await start(settings, script, trace);
  assert.deepEqual(trace.asked, [...CONNECTOR_IDS, PROPOSE]);
  assert.deepEqual(trace.ran, [...CONNECTOR_IDS, PROPOSE]);
  assert.equal(result.kind, "paused");
});

test("the SDK is told nothing is auto-allowed, and no file settings or built-in tools are loaded", async () => {
  const trace = freshTrace();
  await start(newSettings(), [], trace);
  const options = trace.options[0] as { allowedTools: string[]; tools: string[]; settingSources: string[] };
  assert.deepEqual(options.allowedTools, []);
  assert.deepEqual(options.tools, []);
  assert.deepEqual(options.settingSources, []);
});

test("built-in and unknown tools are asked, refused, and never run", async () => {
  const trace = freshTrace();
  await start(newSettings(), [
    { tool: "Bash", input: { command: "cat /etc/passwd" } },
    { tool: "Write", input: { file_path: "x", content: "y" } },
    { tool: "WebFetch", input: { url: "https://example.invalid" } },
    { tool: "mcp__other__anything", input: {} },
    { tool: "mcp__stockroom__record_decision", input: { proposal_id: "x", decision: "approved" } },
  ], trace);
  assert.deepEqual(trace.ran, []);
  assert.equal(trace.denied.length, 5);
});

test("a non-match, unknown or company-naming proposal never gets a proposal row", async () => {
  const settings = newSettings();
  const trace = freshTrace();
  const result = await start(settings, [
    { tool: PROPOSE, input: { invoice_no: "A-2", reason: "looks fine" } },
    { tool: PROPOSE, input: { invoice_no: "A-3", reason: "looks fine" } },
    { tool: PROPOSE, input: { invoice_no: "A-4", reason: "looks fine" } },
    { tool: PROPOSE, input: { invoice_no: "Z-9", reason: "not in this batch" } },
    // The model claims a match; the status comes from the batch, so this is still refused.
    { tool: PROPOSE, input: { invoice_no: "A-2", reason: "status: match", status: "match" } },
    // The model names the company; the gate refuses that call.
    { tool: PROPOSE, input: { invoice_no: "A-1", reason: "x", company: "lahore-traders" } },
  ], trace);
  assert.equal(trace.ran.length, 0);
  assert.equal(trace.denied.length, 6);
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 0);
  assert.equal(result.kind, "finished");
});

test("the proposal handler refuses a non-match on its own, even if the gate were bypassed", () => {
  const settings = newSettings();
  const result = proposeTool(
    { approvalsPath: settings.approvalsPath, runId: "run-1", company: "karachi-foods", statusByInvoice: new Map([["A-2", "mismatch"]]), now: settings.now },
    { invoice_no: "A-2", reason: "x" },
  );
  assert.equal(result.isError, true);
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 0);
});

test("a server loaded from a settings file cannot pass under our names", () => {
  const input = { invoice_no: "A-1", reason: "x" };
  const ctx = { statusByInvoice: new Map([["A-1", "match"]]) };
  assert.equal(decideToolUse(PROPOSE, input, ctx, { name: "stockroom", source: "project" }).behavior, "deny");
  assert.equal(decideToolUse(CONNECTOR_IDS[0]!, {}, ctx, { name: "ap-connector", source: "user" }).behavior, "deny");
  assert.equal(decideToolUse(PROPOSE, input, ctx, undefined).behavior, "deny", "no server information is refused");
});

// ---- Acceptance, per invoice: one hand-over row each, exactly once; anomalies kept apart ----

const rowOf = <T extends { invoice_no: string }>(handover: T[], invoice: string): T[] => handover.filter((h) => h.invoice_no === invoice);

test("a skipped invoice is marked needs_person with its reason, and the run continues", async () => {
  const settings = newSettings();
  const short = { ...settings, processed: settings.processed.filter((r) => r.invoice_no !== "A-5") };
  const result = await start(short, [], freshTrace());
  assert.equal(result.kind, "finished");
  if (result.kind !== "finished") return;
  assert.deepEqual(rowOf(result.handover, "A-5"), [{ invoice_no: "A-5", status: "needs_person", reasons: ["skipped: not processed in this run"] }]);
  assert.equal(rowOf(result.handover, "A-1")[0]?.status, "match", "the other valid invoices keep their statuses");
});

test("a skipped invoice does not stop a valid invoice from being proposed", async () => {
  const settings = newSettings();
  const short = { ...settings, processed: settings.processed.filter((r) => r.invoice_no !== "A-5") };
  const result = await start(short, [fullMatch("A-1")], freshTrace());
  assert.equal(result.kind, "paused", "A-1 was proposed while A-5 stayed needs_person");
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 1);
});

test("a repeated invoice gets exactly one needs_person row, and cannot be proposed", async () => {
  const settings = newSettings();
  const repeated = { ...settings, processed: [...settings.processed, { invoice_no: "A-1", status: "match" }] };
  const trace = freshTrace();
  const result = await start(repeated, [fullMatch("A-1")], trace);
  assert.equal(result.kind, "finished", "the proposal was refused, so nothing paused");
  assert.deepEqual(trace.denied, [PROPOSE], "the repeated invoice's proposal was denied");
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 0, "no proposal row was written");
  if (result.kind !== "finished") return;
  assert.equal(rowOf(result.handover, "A-1").length, 1, "exactly one hand-over row for A-1");
  assert.deepEqual(rowOf(result.handover, "A-1")[0], { invoice_no: "A-1", status: "needs_person", reasons: ["repeated: listed more than once in this run"] });
});

test("an unexpected invoice is recorded as an anomaly, gets no row, and cannot be proposed", async () => {
  const settings = newSettings();
  const extra = { ...settings, processed: [...settings.processed, { invoice_no: "Z-9", status: "match" }] };
  const trace = freshTrace();
  const result = await start(extra, [{ tool: PROPOSE, input: { invoice_no: "Z-9", reason: "not in the batch" } }], trace);
  assert.equal(result.kind, "finished");
  assert.deepEqual(trace.denied, [PROPOSE]);
  if (result.kind !== "finished") return;
  assert.deepEqual(result.anomalies, [{ invoice_no: "Z-9", reason: "not in the expected list" }]);
  assert.equal(rowOf(result.handover, "Z-9").length, 0, "an unexpected invoice gets no hand-over row");
});

test("a batch that changes during the run is handed over with the repeat marked, not refused", async () => {
  const base = newSettings();
  const live: ProcessedInvoice[] = [...base.processed];
  const settings: RunSettings = { ...base, processed: live };
  const trace = freshTrace();
  let calls = 0;
  const beforeCall = () => {
    calls++;
    if (calls === 2) live.push({ invoice_no: "A-1", status: "match" });
  };
  const script = [{ tool: CONNECTOR_IDS[0]!, input: {} }, { tool: CONNECTOR_IDS[1]!, input: { invoice_no: "A-1" } }];
  const result = await startRun(withSdk(settings, script, trace, beforeCall), "go");
  assert.equal(result.kind, "finished");
  assert.equal(calls, 2);
  if (result.kind !== "finished") return;
  assert.equal(rowOf(result.handover, "A-1")[0]?.status, "needs_person");
  assert.equal(readRunState(settings.statePath)?.status, "finished");
});

test("an accepted batch hands over one row per invoice, with the matcher's reasons kept", async () => {
  const settings = newSettings();
  const result = await start(settings, [{ tool: CONNECTOR_IDS[0]!, input: {} }], freshTrace());
  assert.equal(result.kind, "finished");
  if (result.kind !== "finished") return;
  assert.deepEqual(result.handover, batch().map((r) => ({ invoice_no: r.invoice_no, status: r.status, reasons: [] })));
  assert.deepEqual(result.anomalies, []);
});

test("a rejected proposal ends as needs_person with the exact reason and the approval row's id, and other valid invoices stay match", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  recordDecision(settings.approvalsPath, { proposal_id: "run-1/A-1", decision: "rejected", decided_by: "Zohair", recorded_at: "2026-12-31T01:00:00Z" });
  const result = await resume(settings, [], freshTrace());
  assert.equal(result.kind, "finished");
  if (result.kind !== "finished") return;
  assert.deepEqual(rowOf(result.handover, "A-1")[0], { invoice_no: "A-1", status: "needs_person", reasons: ["rejected by a person"], decision_ref: "run-1/A-1" });
  assert.equal(rowOf(result.handover, "A-5")[0]?.status, "match", "the other valid invoice is unaffected");
  assert.deepEqual(readyToPayInvoices(settings.approvalsPath), []);
});

test("a rejected invoice cannot be proposed again, in a later run", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  recordDecision(settings.approvalsPath, { proposal_id: "run-1/A-1", decision: "rejected", decided_by: "Zohair", recorded_at: "2026-12-31T01:00:00Z" });
  await resume(settings, [], freshTrace());
  const next = { ...settings, runId: "run-2" };
  const trace = freshTrace();
  const result = await start(next, [fullMatch("A-1")], trace);
  assert.equal(result.kind, "finished");
  assert.deepEqual(trace.denied, [PROPOSE]);
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 1, "still one proposal for A-1");
});

test("a paused run hands over nothing", async () => {
  const settings = newSettings();
  const result = await start(settings, [fullMatch("A-1")], freshTrace());
  assert.equal(result.kind, "paused");
  assert.equal("handover" in result, false);
});

// ---- Pause, resume and the run state ----

test("a pause records the session in the run state file", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1"), { tool: CONNECTOR_IDS[1]!, input: { invoice_no: "A-2" } }], freshTrace());
  const state = readRunState(settings.statePath);
  assert.equal(state?.status, "paused");
  assert.equal(state?.sessionId, "sess-1");
});

test("the next call after a pending proposal is never asked: the run paused", async () => {
  const trace = freshTrace();
  await start(newSettings(), [fullMatch("A-1"), { tool: CONNECTOR_IDS[1]!, input: { invoice_no: "A-2" } }], trace);
  assert.deepEqual(trace.asked, [PROPOSE]);
});

test("after a decision, a new process resumes the same session from the state file", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  decide(settings, "approved");
  // A new settings object, as a new process would build, with the same files.
  const fresh = { ...newSettings(), approvalsPath: settings.approvalsPath, statePath: settings.statePath };
  const trace = freshTrace();
  const result = await resume(fresh, [], trace);
  assert.equal(trace.queryCalls, 1);
  assert.equal((trace.options[0] as { resume?: string }).resume, "sess-1");
  assert.equal(result.kind, "finished");
  assert.equal(readRunState(settings.statePath)?.status, "finished");
});

test("resume is refused, with no SDK call, while a proposal is undecided", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  const trace = freshTrace();
  await assert.rejects(() => resume(settings, [], trace), RunRefused);
  assert.equal(trace.queryCalls, 0);
  assert.equal(readRunState(settings.statePath)?.status, "paused", "the run stays paused");
});

test("a new run is refused while a proposal is undecided", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  const trace = freshTrace();
  await assert.rejects(() => start(settings, [], trace), RunRefused);
  assert.equal(trace.queryCalls, 0);
});

test("resume is refused when no run is recorded", async () => {
  const settings = newSettings();
  const trace = freshTrace();
  await assert.rejects(() => resume(settings, [], trace), RunRefused);
  assert.equal(trace.queryCalls, 0);
});

test("resume is refused when the recorded run is not paused", async () => {
  const settings = newSettings();
  writeFileSync(settings.statePath, JSON.stringify({ runId: "run-1", status: "running", sessionId: "sess-1", updated_at: "x" }));
  const trace = freshTrace();
  await assert.rejects(() => resume(settings, [], trace), RunRefused);
  assert.equal(trace.queryCalls, 0);
});

test("resume is refused when the paused run has no session id", async () => {
  const settings = newSettings();
  writeFileSync(settings.statePath, JSON.stringify({ runId: "run-1", status: "paused", sessionId: null, updated_at: "x" }));
  const trace = freshTrace();
  await assert.rejects(() => resume(settings, [], trace), (e: unknown) => e instanceof RunRefused && /no session id/.test((e as Error).message));
  assert.equal(trace.queryCalls, 0);
});

test("a start is refused while a run is recorded as running (a second, overlapping start)", async () => {
  const settings = newSettings();
  writeFileSync(settings.statePath, JSON.stringify({ runId: "run-1", status: "running", sessionId: null, updated_at: "x" }));
  const trace = freshTrace();
  await assert.rejects(() => start(settings, [], trace), RunRefused);
  assert.equal(trace.queryCalls, 0);
});

test("an SDK error leaves the run recorded as running, so nothing starts or resumes on its own", async () => {
  const settings = newSettings();
  const failing: QueryFn = () => (async function* () { throw new Error("simulated SDK failure"); })();
  await assert.rejects(() => startRun({ ...settings, queryFn: failing }, "go"), /simulated SDK failure/);
  assert.equal(readRunState(settings.statePath)?.status, "running");
  const trace = freshTrace();
  await assert.rejects(() => start(settings, [], trace), RunRefused);
  assert.equal(trace.queryCalls, 0);
});

test("a second resume after the first one finished is refused and makes no SDK call", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  decide(settings, "approved");
  await resume(settings, [], freshTrace());
  const second = freshTrace();
  await assert.rejects(() => resume(settings, [], second), RunRefused);
  assert.equal(second.queryCalls, 0);
});

// ---- Retries: no duplicate proposals or decisions ----

test("a retried proposal in the same run is refused, and only one row exists", () => {
  const settings = newSettings();
  const ctx = { approvalsPath: settings.approvalsPath, runId: "run-1", company: "karachi-foods", statusByInvoice: new Map([["A-1", "match"]]), now: settings.now };
  assert.equal(proposeTool(ctx, { invoice_no: "A-1", reason: "full match" }).isError, false);
  assert.equal(proposeTool(ctx, { invoice_no: "A-1", reason: "full match" }).isError, true);
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 1);
});

test("a rejected invoice cannot be proposed again in a new run", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  decide(settings, "rejected");
  await resume(settings, [], freshTrace());
  // A new run for the same company and batch, where the model asks again.
  const next = { ...settings, runId: "run-2" };
  const trace = freshTrace();
  const result = await start(next, [fullMatch("A-1")], trace);
  assert.equal(result.kind, "finished", "the refused proposal does not pause the run");
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 1, "no second proposal row");
});

test("a repeated decision for the same proposal is refused, and only one decision exists", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  decide(settings, "approved");
  const proposal = readApprovals(settings.approvalsPath).proposals[0]!;
  assert.throws(
    () => recordDecision(settings.approvalsPath, { proposal_id: proposal.proposal_id, decision: "rejected", decided_by: "a person", recorded_at: "x" }),
    /already has a decision/,
  );
  assert.equal(readApprovals(settings.approvalsPath).decisions.length, 1);
});

// ---- Ready to pay: only approved proposals ----

test("only approved proposals appear in readyToPayInvoices", () => {
  const settings = newSettings();
  const path = settings.approvalsPath;
  const base = { status: "match", run_id: "run-1", now: "2026-12-31T00:00:00Z" };
  appendProposal(path, { proposal_id: "run-1/A-1", run_id: "run-1", company: "karachi-foods", invoice_no: "A-1", reason: "x", recorded_at: "t" });
  appendProposal(path, { proposal_id: "run-1/A-5", run_id: "run-1", company: "karachi-foods", invoice_no: "A-5", reason: "x", recorded_at: "t" });
  appendProposal(path, { proposal_id: "run-1/B-1", run_id: "run-1", company: "lahore-traders", invoice_no: "B-1", reason: "x", recorded_at: "t" });
  assert.deepEqual(readyToPayInvoices(path), [], "nothing is ready before a decision");
  recordDecision(path, { proposal_id: "run-1/A-1", decision: "approved", decided_by: "a person", recorded_at: "t" });
  recordDecision(path, { proposal_id: "run-1/B-1", decision: "rejected", decided_by: "a person", recorded_at: "t" });
  assert.deepEqual(readyToPayInvoices(path), ["A-1"], "only the approved one; A-5 is pending and B-1 is rejected");
});

test("a decision for a proposal that does not exist cannot make anything ready", () => {
  const settings = newSettings();
  assert.throws(() => recordDecision(settings.approvalsPath, { proposal_id: "run-9/A-1", decision: "approved", decided_by: "a person", recorded_at: "t" }));
  assert.deepEqual(readyToPayInvoices(settings.approvalsPath), []);
});

test("the approval log stays readable after a run, and the state file names the finished run", async () => {
  const settings = newSettings();
  await start(settings, [fullMatch("A-1")], freshTrace());
  decide(settings, "approved");
  const result: RunResult = await resume(settings, [], freshTrace());
  assert.equal(result.kind, "finished");
  assert.ok(JSON.parse(readFileSync(settings.statePath, "utf8")).status === "finished");
});

// ---- Limit stops and missing results: an incomplete run is never reported as finished (sdk-result.ts) ----

const startWithFinal = (settings: RunSettings, script: ModelCall[], trace: Trace, finalResult: unknown | null) =>
  startRun({ ...settings, queryFn: fakeSdk(script, trace, settings, undefined, "sess-1", finalResult) }, "go");

const CONNECTOR_ONLY: ModelCall[] = [{ tool: CONNECTOR_IDS[0]!, input: {} }];

test("a turn limit makes the propose run incomplete: statuses kept, the reason recorded, and the state stays running", async () => {
  const settings = newSettings();
  const result = await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), errorResultFixture("error_max_turns"));
  assert.equal(result.kind, "incomplete");
  if (result.kind !== "incomplete") return;
  assert.equal(result.reason, "run incomplete: turn limit reached");
  assert.deepEqual(rowOf(result.handover, "A-1"), [{ invoice_no: "A-1", status: "match", reasons: ["run incomplete: turn limit reached"] }]);
  assert.equal(rowOf(result.handover, "A-2")[0]?.status, "mismatch", "a mismatch keeps its status");
  assert.equal(readRunState(settings.statePath)?.status, "running", "an incomplete run stays running");
  assert.equal(readApprovals(settings.approvalsPath).proposals.length, 0, "no proposal was created");
  assert.deepEqual(readyToPayInvoices(settings.approvalsPath), []);
});

test("a budget limit makes the propose run incomplete, with the budget reason", async () => {
  const settings = newSettings();
  const result = await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), errorResultFixture("error_max_budget_usd"));
  assert.equal(result.kind, "incomplete");
  if (result.kind !== "incomplete") return;
  assert.equal(result.reason, "run incomplete: budget limit reached");
  assert.equal(rowOf(result.handover, "A-5")[0]?.reasons[0], "run incomplete: budget limit reached");
  assert.equal(readRunState(settings.statePath)?.status, "running");
});

test("any other error result is incomplete, with the no-successful-result reason", async () => {
  for (const subtype of ["error_during_execution", "error_max_structured_output_retries"]) {
    const settings = newSettings();
    const result = await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), errorResultFixture(subtype));
    assert.equal(result.kind, "incomplete", subtype);
    if (result.kind !== "incomplete") continue;
    assert.equal(result.reason, "run incomplete: no successful result from the SDK", subtype);
  }
});

test("a success result that reports is_error is incomplete", async () => {
  const settings = newSettings();
  const result = await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), { ...successResult("sess-1"), is_error: true });
  assert.equal(result.kind, "incomplete");
});

test("a stream that ends with no result message is incomplete", async () => {
  const settings = newSettings();
  const result = await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), null);
  assert.equal(result.kind, "incomplete");
  if (result.kind !== "incomplete") return;
  assert.equal(result.reason, "run incomplete: no successful result from the SDK");
  assert.equal(readRunState(settings.statePath)?.status, "running");
});

test("a successful result finishes the run, with the reasons unchanged", async () => {
  const settings = newSettings();
  const result = await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), successResult("sess-1"));
  assert.equal(result.kind, "finished");
  if (result.kind !== "finished") return;
  assert.deepEqual(rowOf(result.handover, "A-1")[0]?.reasons, []);
  assert.equal(readRunState(settings.statePath)?.status, "finished");
});

test("an incomplete run cannot be started over or resumed until a person recovers it", async () => {
  const settings = newSettings();
  await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), errorResultFixture("error_max_turns"));
  const trace = freshTrace();
  await assert.rejects(() => startWithFinal(settings, [], trace, successResult("sess-2")), RunRefused);
  assert.equal(trace.queryCalls, 0, "no new run started");
  await assert.rejects(() => resumeRun({ ...settings, queryFn: fakeSdk([], trace, settings) }, "go"), RunRefused);
  assert.equal(trace.queryCalls, 0, "no resume started");
});

// ---- Regression: Rule 7 and Rule 10 keep their exact reasons in an incomplete propose run ----

function rulesBatch(): RunSettings {
  return newSettings({
    expected: ["A-1", "A-2", "A-3", "A-5"],
    processed: [
      { invoice_no: "A-1", status: "needs_person", reasons: ["connector unavailable"] },
      { invoice_no: "A-2", status: "mismatch", reasons: ["price difference"] },
      { invoice_no: "A-3", status: "match", reasons: [] },
      { invoice_no: "A-5", status: "match", reasons: [] },
    ],
  });
}

// A-5 was proposed, and a person rejected it, before this run.
function rejectBeforeRun(settings: RunSettings): void {
  appendProposal(settings.approvalsPath, { proposal_id: "run-0/A-5", run_id: "run-0", company: "karachi-foods", invoice_no: "A-5", reason: "full match", recorded_at: "t" });
  recordDecision(settings.approvalsPath, { proposal_id: "run-0/A-5", decision: "rejected", decided_by: "Zohair", recorded_at: "t" });
}

for (const [label, final, runReason] of [
  ["a turn limit", errorResultFixture("error_max_turns"), "run incomplete: turn limit reached"],
  ["a budget limit", errorResultFixture("error_max_budget_usd"), "run incomplete: budget limit reached"],
] as const) {
  test(`Rule 7 and Rule 10 keep their exact reasons during ${label}, and other rows get the run-level reason`, async () => {
    const settings = rulesBatch();
    rejectBeforeRun(settings);
    const result = await startWithFinal(settings, CONNECTOR_ONLY, freshTrace(), final);
    assert.equal(result.kind, "incomplete");
    if (result.kind !== "incomplete") return;
    // Rule 7: the invoice-level reason is exactly "connector unavailable", with no run-level wording added.
    assert.deepEqual(rowOf(result.handover, "A-1")[0], { invoice_no: "A-1", status: "needs_person", reasons: ["connector unavailable"] });
    // Rule 10: the rejected invoice keeps "rejected by a person" exactly, and its decision_ref.
    assert.deepEqual(rowOf(result.handover, "A-5")[0], { invoice_no: "A-5", status: "needs_person", reasons: ["rejected by a person"], decision_ref: "run-0/A-5" });
    // Other rows keep their statuses and reasons, and gain the run-level reason.
    assert.deepEqual(rowOf(result.handover, "A-2")[0], { invoice_no: "A-2", status: "mismatch", reasons: ["price difference", runReason] });
    assert.deepEqual(rowOf(result.handover, "A-3")[0], { invoice_no: "A-3", status: "match", reasons: [runReason] });
    assert.equal(readRunState(settings.statePath)?.status, "running");
    assert.equal(readApprovals(settings.approvalsPath).proposals.length, 1, "no new proposal was created");
    assert.deepEqual(readyToPayInvoices(settings.approvalsPath), []);
  });
}

test("the exact Rule 7 and Rule 10 strings are unchanged", () => {
  assert.equal(CONNECTOR_UNAVAILABLE, "connector unavailable");
  assert.equal(REJECTED_BY_PERSON, "rejected by a person");
});

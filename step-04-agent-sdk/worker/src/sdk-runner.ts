import { type CanUseTool, type Options } from "@anthropic-ai/claude-agent-sdk";
import { rejectedProposalsFor, type ProposalRow } from "./approvals.ts";
import { CONNECTOR_UNAVAILABLE, REJECTED_BY_PERSON, resolveHandover, type Anomaly, type HandoverRow, type ProcessedInvoice, type RejectedDecision } from "./acceptance.ts";
import { decideToolUse } from "./gate.ts";
import { readRunState, writeRunState } from "./run-state.ts";
import { type SdkRecorder } from "./sdk-trace.ts";
import { buildSdkOptions } from "./sdk-options.ts";
import { createProposeServer, runSdkQuery } from "./sdk-run.ts";
import { ResultTracker } from "./sdk-result.ts";
import { workflowStep } from "./workflow.ts";

// The execution path. Order of checks, and why:
// 1. Each expected invoice gets exactly one hand-over row (acceptance.ts). A skipped, repeated or
//    unexpected invoice is an acceptance rejection for that invoice only; the other invoices continue.
// 2. The gate (canUseTool) decides every tool call. Statuses come from code, never from the model, and
//    only a row with status "match" and no human rejection can become a proposal.
// 3. After each message, a pending proposal stops the run. A new start or a resume is refused while
//    any proposal is undecided.
// 4. A run's state is kept in a file. A resume reads the session id from it. "running" blocks a second
//    start or resume, so a retry cannot run the same batch twice at once.
// 5. The run ends only with a successful result message (sdk-result.ts). A turn or budget limit, any other
//    error, or a stream with no result is an incomplete run: its rows keep their statuses, gain the run-level
//    reason, and the state stays "running" until a person recovers the run.
// The SDK's query is passed in, so tests run this same path without the API.

export interface QueryMessageLike {
  type?: string;
  session_id?: string;
}

export type QueryFn = (args: { prompt: string; options: Options }) => AsyncIterable<QueryMessageLike>;

export interface RunSettings {
  approvalsPath: string;
  // The run state file: "running", "paused" or "finished", plus the session id.
  statePath: string;
  runId: string;
  company: string;
  connectorUrl: string;
  connectorToken: string;
  // The invoice numbers this run must handle, from the batch.
  expected: readonly string[];
  // The matcher's rows (code), one per invoice read. Repeats and unexpected rows are handled per invoice.
  processed: readonly ProcessedInvoice[];
  maxTurns: number;
  maxBudgetUsd: number;
  now: () => string;
  // Defaults to the SDK's query. Tests pass a stand-in that follows the same permission order.
  queryFn?: QueryFn;
  // Records one span per SDK message (sdk-trace.ts). Optional.
  recorder?: SdkRecorder;
}

export type RunResult =
  | { kind: "paused"; sessionId: string | null; pending: ProposalRow[] }
  | { kind: "finished"; sessionId: string | null; handover: HandoverRow[]; anomalies: Anomaly[] }
  | { kind: "incomplete"; sessionId: string | null; reason: string; handover: HandoverRow[]; anomalies: Anomaly[] };

export class RunRefused extends Error {}

// The human rejections that apply to this company's proposals (the same lookup the propose prompt uses).
function rejectedDecisions(settings: RunSettings): RejectedDecision[] {
  return rejectedProposalsFor(settings.approvalsPath, settings.company);
}

// A row whose reason is fixed by Rule 7 or Rule 10 is never given the run-level reason.
function hasFixedReason(row: HandoverRow): boolean {
  if (row.decision_ref !== undefined) return true;
  return row.reasons.length === 1 && (row.reasons[0] === CONNECTOR_UNAVAILABLE || row.reasons[0] === REJECTED_BY_PERSON);
}

function resolution(settings: RunSettings) {
  return resolveHandover(settings.expected, settings.processed, rejectedDecisions(settings));
}

export function gateFor(statusByInvoice: ReadonlyMap<string, string>): CanUseTool {
  const ctx = { statusByInvoice };
  return async (toolName, input, options) => {
    const server = options.mcpServer ? { name: options.mcpServer.name, source: options.mcpServer.source } : undefined;
    const decision = decideToolUse(toolName, input, ctx, server);
    return decision.behavior === "allow"
      ? { behavior: "allow", updatedInput: input }
      : { behavior: "deny", message: decision.message };
  };
}

function optionsFor(settings: RunSettings, statusByInvoice: ReadonlyMap<string, string>, resume: string | undefined): Options {
  const proposeServer = createProposeServer({
    approvalsPath: settings.approvalsPath,
    runId: settings.runId,
    company: settings.company,
    statusByInvoice,
    now: settings.now,
  });
  return buildSdkOptions({
    connectorUrl: settings.connectorUrl,
    connectorToken: settings.connectorToken,
    proposeServer,
    canUseTool: gateFor(statusByInvoice),
    maxTurns: settings.maxTurns,
    maxBudgetUsd: settings.maxBudgetUsd,
    resume,
  });
}

function saveState(settings: RunSettings, status: "running" | "paused" | "finished", sessionId: string | null): void {
  writeRunState(settings.statePath, { runId: settings.runId, status, sessionId, updated_at: settings.now() });
}

// Reads messages and stops at the first point where a proposal waits for a person.
// If the SDK throws, the state stays "running", which blocks new work until a person checks it.
// If the run is incomplete, the state also stays "running": only a person's recovery can clear it.
async function consume(settings: RunSettings, prompt: string, options: Options): Promise<RunResult> {
  const query: QueryFn = settings.queryFn ?? ((args) => runSdkQuery(args.prompt, args.options) as AsyncIterable<QueryMessageLike>);
  const results = new ResultTracker();
  let sessionId: string | null = null;
  for await (const message of query({ prompt, options })) {
    settings.recorder?.record(message);
    results.observe(message);
    sessionId ??= message.session_id ?? null;
    const step = workflowStep(settings.approvalsPath);
    if (step.kind === "paused") {
      saveState(settings, "paused", sessionId);
      return { kind: "paused", sessionId, pending: step.pending };
    }
  }
  const last = workflowStep(settings.approvalsPath);
  if (last.kind === "paused") {
    saveState(settings, "paused", sessionId);
    return { kind: "paused", sessionId, pending: last.pending };
  }
  const resolved = resolution(settings);
  const outcome = results.outcome();
  if (outcome.kind === "incomplete") {
    // Statuses are kept. Rows whose reason is fixed by Rule 7 (connector unavailable) or Rule 10 (rejected by a
    // person) keep that reason exactly, and a rejected row keeps its decision_ref. Every other row gets the run-level
    // reason appended. Nothing is approved or created here.
    const handover = resolved.rows.map((row) => (hasFixedReason(row) ? row : { ...row, reasons: [...row.reasons, outcome.reason] }));
    return { kind: "incomplete", sessionId, reason: outcome.reason, handover, anomalies: resolved.anomalies };
  }
  saveState(settings, "finished", sessionId);
  return { kind: "finished", sessionId, handover: resolved.rows, anomalies: resolved.anomalies };
}

// Starts a run. Refused, with no model call, if an earlier run is not finished or recovered, or if any
// proposal is undecided. Invoices that fail the acceptance check do not stop the run.
export async function startRun(settings: RunSettings, prompt: string): Promise<RunResult> {
  const previous = readRunState(settings.statePath);
  // A new run may start after a finished run, or after a run a person recovered (abandoned). Never after
  // "running" (an interrupted or incomplete run, to be recovered first) or "paused" (to be resumed instead).
  if (previous !== undefined && previous.status !== "finished" && previous.status !== "abandoned") {
    throw new RunRefused(`the run state is "${previous.status}"; no new run starts until it is finished or recovered`);
  }
  const pending = workflowStep(settings.approvalsPath);
  if (pending.kind === "paused") throw new RunRefused(`${pending.pending.length} proposal(s) are waiting for a person's decision; no run starts`);
  saveState(settings, "running", null);
  return consume(settings, prompt, optionsFor(settings, resolution(settings).statusByInvoice, undefined));
}

// Continues the paused run recorded in the state file. Refused, with no SDK call, if there is no
// paused run, if it has no session id, or if any proposal is still undecided.
export async function resumeRun(settings: RunSettings, prompt: string): Promise<RunResult> {
  const state = readRunState(settings.statePath);
  if (state === undefined) throw new RunRefused("no run is recorded, so there is nothing to resume");
  if (state.status !== "paused") throw new RunRefused(`the run state is "${state.status}", not "paused"; nothing to resume`);
  if (state.sessionId === null) throw new RunRefused("the paused run has no session id, so it cannot be resumed");
  const pending = workflowStep(settings.approvalsPath);
  if (pending.kind === "paused") {
    throw new RunRefused(`${pending.pending.length} proposal(s) are still waiting for a person's decision; the run stays paused`);
  }
  saveState(settings, "running", state.sessionId);
  return consume(settings, prompt, optionsFor(settings, resolution(settings).statusByInvoice, state.sessionId));
}

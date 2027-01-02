import { type HookCallback, type Options } from "@anthropic-ai/claude-agent-sdk";
import { CONNECTOR_UNAVAILABLE, type ProcessedInvoice } from "./acceptance.ts";
import { CONNECTOR_TOOLS } from "./mcp-connector.ts";
import { gateFor, type QueryFn, type QueryMessageLike } from "./sdk-runner.ts";
import { createProposeServer, runSdkQuery } from "./sdk-run.ts";
import { buildSdkOptions } from "./sdk-options.ts";
import { ingestResult } from "./remote-facts.ts";
import { finalResults } from "./outcome.ts";
import { emptyFacts, type Facts } from "./tools.ts";
import { type SdkRecorder } from "./sdk-trace.ts";
import { ResultTracker, type RunOutcome } from "./sdk-result.ts";

// Step 1 of a real run: the SDK reads the batch through the connector's four read-only tools, and code
// records each result. No proposal is possible in this step: the gate has no statuses yet, so it denies
// every propose call. The batch and its statuses are then computed by the matcher (code), not by the model.

const CONNECTOR_PREFIX = "mcp__ap-connector__";

export interface CollectSettings {
  connectorUrl: string;
  connectorToken: string;
  approvalsPath: string;
  runId: string;
  company: string;
  maxTurns: number;
  maxBudgetUsd: number;
  now: () => string;
  queryFn?: QueryFn;
  recorder?: SdkRecorder;
}

export interface CollectResult {
  facts: Facts;
  // How the SDK's run ended: completed only with a successful result message (sdk-result.ts).
  outcome: RunOutcome;
  sessionId: string | null;
}

// Records a connector result into the facts. Other tools, and other hook events, are ignored.
export function ingestHook(facts: Facts): HookCallback {
  return async (input) => {
    if (input.hook_event_name !== "PostToolUse") return {};
    if (!input.tool_name.startsWith(CONNECTOR_PREFIX)) return {};
    const tool = input.tool_name.slice(CONNECTOR_PREFIX.length);
    if (!(CONNECTOR_TOOLS as readonly string[]).includes(tool)) return {};
    // A result that fails its schema is refused by ingestResult, and leaves the facts as they were.
    // The SDK may pass the MCP result object ({ content: [...] }) or its content array. Both are accepted here;
    // the exact shape is checked in a real run (see NOTES.md), and anything else is refused by ingestResult.
    const response = input.tool_response;
    const content = response !== null && typeof response === "object" && "content" in response ? (response as { content: unknown }).content : response;
    ingestResult(facts, tool, content);
    return {};
  };
}

export async function collectFacts(settings: CollectSettings, prompt: string): Promise<CollectResult> {
  const facts = emptyFacts();
  const noStatuses = new Map<string, string>();
  const options: Options = buildSdkOptions({
    connectorUrl: settings.connectorUrl,
    connectorToken: settings.connectorToken,
    proposeServer: createProposeServer({
      approvalsPath: settings.approvalsPath,
      runId: settings.runId,
      company: settings.company,
      statusByInvoice: noStatuses,
      now: settings.now,
    }),
    canUseTool: gateFor(noStatuses),
    maxTurns: settings.maxTurns,
    maxBudgetUsd: settings.maxBudgetUsd,
  });
  options.hooks = { PostToolUse: [{ hooks: [ingestHook(facts)] }] };
  const query: QueryFn = settings.queryFn ?? ((args) => runSdkQuery(args.prompt, args.options) as AsyncIterable<QueryMessageLike>);
  const results = new ResultTracker();
  let sessionId: string | null = null;
  for await (const message of query({ prompt, options })) {
    settings.recorder?.record(message);
    results.observe(message);
    sessionId ??= message.session_id ?? null;
  }
  return { facts, outcome: results.outcome(), sessionId };
}

// The batch for step 2: the invoices the list gave, and each one's status from the matcher.
// A run that did not complete marks every invoice needs_person, and records the run-level reason.
// A list that did not cover everything (a next page) also marks every invoice needs_person, as before.
export function batchFromFacts(facts: Facts, outcome: RunOutcome): { expected: string[]; processed: ProcessedInvoice[] } {
  const expected = (facts.listed ?? []).map((invoice) => invoice.invoice_no);
  const detailed = new Set((facts.invoices ?? []).map((invoice) => invoice.invoice_ref).filter((ref) => ref !== undefined));
  const unreadable = new Set((facts.listed ?? []).filter((listed) => !detailed.has(listed.invoice_ref)).map((listed) => listed.invoice_no));

  if (outcome.kind === "incomplete") {
    // The matcher's reasons are kept for readable invoices; the run-level reason is added after them.
    // An unreadable invoice keeps exactly the connector reason, as its own rule requires.
    const matcher = finalResults({ status: "stopped", markAllNeedsPerson: false, sharedCallFailure: false, acknowledgedFacts: null }, facts, new Set(), new Set());
    const reasonsByInvoice = new Map(matcher.map((r) => [r.invoice_no, [...r.reasons]]));
    const processed: ProcessedInvoice[] = expected.map((invoice_no) =>
      unreadable.has(invoice_no)
        ? { invoice_no, status: "needs_person", reasons: [CONNECTOR_UNAVAILABLE] }
        : { invoice_no, status: "needs_person", reasons: [...(reasonsByInvoice.get(invoice_no) ?? []), outcome.reason] },
    );
    return { expected, processed };
  }

  const results = finalResults(
    { status: "end_turn", markAllNeedsPerson: facts.listIncomplete, sharedCallFailure: false, acknowledgedFacts: null },
    facts,
    new Set(),
    new Set(),
  );
  // An invoice the connector could not read (no invoice detail) is not evidence of a match. It fails closed with
  // the exact reason. Every other invoice keeps the matcher's status and reasons.
  const processed: ProcessedInvoice[] = results.map((r) =>
    unreadable.has(r.invoice_no)
      ? { invoice_no: r.invoice_no, status: "needs_person", reasons: [CONNECTOR_UNAVAILABLE] }
      : { invoice_no: r.invoice_no, status: r.status, reasons: [...r.reasons] },
  );
  return { expected, processed };
}

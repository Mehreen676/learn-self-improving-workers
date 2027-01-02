import type Anthropic from "@anthropic-ai/sdk";
import { SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { MODEL } from "./config.ts";
import type { RunBudget, StopReason } from "./budget.ts";
import { costOfUsage } from "./pricing.ts";
import { callWithRetries, type AttemptRecord, type RetryPolicy } from "./retry.ts";
import {
  MCP_CLIENT_BETA,
  connectorRequestFields,
  connectorToolSpans,
  type ConnectorServerDefinition,
  type ResponseBlock,
} from "./mcp-connector.ts";
import { ingestResult, listedRefsForPo } from "./remote-facts.ts";
import { cloneFacts, type Facts } from "./tools.ts";
import {
  ATTR,
  OPERATION_CHAT,
  OPERATION_TOOL,
  PROVIDER_ANTHROPIC,
  errorTypeOf,
  type RunTrace,
} from "./trace.ts";

// The loop owns the conversation array. Every model call goes through the budget and the retry
// wrapper. The model calls only the connector's four tools, on the connector's side. This loop
// never runs a tool itself. A run ends with exactly one stop reason.

export type BetaCreateParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
export type BetaMessage = Anthropic.Beta.Messages.BetaMessage;

export interface ModelClient {
  create(params: BetaCreateParams, options?: { timeout?: number }): Promise<BetaMessage>;
}

// Approved: max_tokens 2048 (Step 01 value, kept for Step 02).
export const MAX_TOKENS = 2048;

// Consecutive failures of one tool for one invoice before that invoice is blocked (Decision 19, keyed by invoice_ref).
export const TOOL_GUARD_LIMIT = 3;

// Tools without a PO. Three consecutive failures of one of these stop the entire batch (Decision 27).
export const GLOBAL_GUARD_TOOLS: ReadonlySet<string> = new Set(["list_open_invoices"]);

// The error.type of a failed connector call, by outcome.
const SERVER_ERROR_TYPE: Record<"error" | "missing_result" | "not_allowed", string> = {
  error: "tool_error",
  missing_result: "missing_result",
  not_allowed: "not_allowed",
};

export interface RunOptions {
  client: ModelClient;
  // The one connector server for this run, with the service token for its company.
  server: ConnectorServerDefinition;
  system: string;
  userPrompt: string;
  budget: RunBudget;
  retry: RetryPolicy;
  estimateNextCallUsd: () => number;
  sleep: (ms: number) => Promise<void>;
  // The facts the connector's results fill in.
  facts: Facts;
  // Optional tracing for this run. Without it, the loop runs untraced.
  trace?: RunTrace;
  // The input ceiling in bytes (from the limits file). A request whose serialised size is
  // larger is never sent. Each token is at least one byte, so the byte count bounds the input tokens.
  maxInputBytes?: number;
}

export interface RunResult {
  status: StopReason;
  reason: string;
  text: string;
  turns: number;
  costUsd: number;
  reservedUsd: number;
  requestIds: string[];
  attempts: AttemptRecord[];
  // POs blocked by the local flow's guard. Always empty in the connector flow.
  blockedPos: string[];
  // Invoice refs whose tool failed three times in a row (Decision 19, keyed by invoice_ref).
  blockedRefs: string[];
  // True when every invoice in the run must be Needs a person (Decisions 28 and 29).
  markAllNeedsPerson: boolean;
  // True when the batch stopped because the invoice list failed three times (Decision 27).
  listGuard: boolean;
  // True when a terminal model-call failure stopped the run: 401, 400, retry exhaustion,
  // or another non-retryable error. Budget, cost and time stops are not included.
  sharedCallFailure: boolean;
  // The facts acknowledged by the last successful model reply. Null if no reply succeeded.
  acknowledgedFacts: Facts | null;
}

function textOf(content: Anthropic.Beta.Messages.BetaContentBlock[]): string {
  return content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n")
    .trim();
}

function asBlocks(content: unknown): ResponseBlock[] {
  return content as ResponseBlock[];
}

export async function runLoop(options: RunOptions): Promise<RunResult> {
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: "user", content: options.userPrompt }];
  const requestIds: string[] = [];
  const attempts: AttemptRecord[] = [];
  // Consecutive failures, per tool and invoice ref (the list has no ref: its key is the tool name).
  const failures = new Map<string, number>();
  const blocked = new Set<string>();
  const facts = options.facts;
  // Updated at every successful reply, after that reply's results are read. Facts in it came in
  // requests that succeeded, so they are acknowledged.
  let acknowledged: Facts | null = null;

  const finish = (
    status: StopReason,
    reason: string,
    extra: { text?: string; markAllNeedsPerson?: boolean; listGuard?: boolean; sharedCallFailure?: boolean } = {},
  ): RunResult => ({
    status,
    reason,
    text: extra.text ?? "",
    turns: options.budget.turns,
    costUsd: options.budget.spentUsdSoFar,
    reservedUsd: options.budget.reservedUsd,
    requestIds,
    attempts,
    blockedPos: [],
    blockedRefs: [...blocked],
    markAllNeedsPerson: extra.markAllNeedsPerson ?? false,
    listGuard: extra.listGuard ?? false,
    sharedCallFailure: extra.sharedCallFailure ?? false,
    acknowledgedFacts: acknowledged,
  });

  // The invoice refs a failed call counts against: its own ref, or every listed invoice of its PO.
  const keysFor = (name: string, input: unknown): string[] => {
    const data = (input ?? {}) as { invoice_ref?: unknown; po_id?: unknown };
    if (name === "get_invoice" && typeof data.invoice_ref === "string") return [data.invoice_ref];
    if ((name === "get_purchase_order" || name === "get_goods_receipt") && typeof data.po_id === "string") {
      return listedRefsForPo(facts, data.po_id);
    }
    return [];
  };

  for (;;) {
    // The request for this turn, built once, so the size checked is the size sent.
    const request = {
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: options.system,
      // The connector's four tools, on one server, and no local tools (tools holds only the toolset).
      betas: [MCP_CLIENT_BETA],
      ...connectorRequestFields(options.server),
      messages,
    };
    // Input ceiling: refused before any call is made, and never retried.
    if (options.maxInputBytes !== undefined) {
      const bytes = Buffer.byteLength(JSON.stringify(request), "utf8");
      if (bytes > options.maxInputBytes) {
        return finish(
          "failed",
          `the request is ${bytes} bytes, above the input limit of ${options.maxInputBytes} bytes; no call was made`,
          { markAllNeedsPerson: true },
        );
      }
    }
    const outcome = await callWithRetries(
      async (timeoutMs, attempt) => {
        // One span per attempt (Decision 13). A failed attempt keeps its span, with its error.
        const span = options.trace?.startChild(`${OPERATION_CHAT} ${MODEL}`, SpanKind.CLIENT, {
          [ATTR.operationName]: OPERATION_CHAT,
          [ATTR.providerName]: PROVIDER_ANTHROPIC,
          [ATTR.requestModel]: MODEL,
          [ATTR.attempt]: attempt,
        });
        try {
          const response = await options.client.create(request, { timeout: timeoutMs });
          const requestId = (response as { _request_id?: string | null })._request_id ?? null;
          const costUsd = costOfUsage(MODEL, response.usage);
          const cacheRead = response.usage.cache_read_input_tokens ?? 0;
          const cacheWrite = response.usage.cache_creation_input_tokens ?? 0;
          span?.setAttributes({
            [ATTR.responseModel]: response.model,
            [ATTR.responseId]: response.id,
            // Anthropic reports cache tokens apart from input_tokens; the convention adds them back.
            [ATTR.inputTokens]: response.usage.input_tokens + cacheRead + cacheWrite,
            [ATTR.outputTokens]: response.usage.output_tokens,
            [ATTR.cacheReadTokens]: cacheRead,
            [ATTR.cacheWriteTokens]: cacheWrite,
            [ATTR.finishReasons]: response.stop_reason ? [response.stop_reason] : [],
            [ATTR.costUsd]: costUsd,
            [ATTR.attemptOutcome]: "ok",
          });
          if (requestId) span?.setAttribute(ATTR.requestId, requestId);
          span?.setStatus({ code: SpanStatusCode.OK });
          span?.end();
          return { value: response, requestId, costUsd };
        } catch (error) {
          const requestId = (error as { requestID?: string | null }).requestID ?? null;
          span?.setAttributes({ [ATTR.errorType]: errorTypeOf(error), [ATTR.attemptOutcome]: "error" });
          if (requestId) span?.setAttribute(ATTR.requestId, requestId);
          span?.setStatus({ code: SpanStatusCode.ERROR });
          span?.end();
          throw error;
        }
      },
      {
        budget: options.budget,
        policy: options.retry,
        estimateNextCallUsd: options.estimateNextCallUsd,
        sleep: options.sleep,
      },
    );
    attempts.push(...outcome.attempts);
    if (!outcome.ok) {
      // "failed" is a terminal model-call failure. Budget, cost and time stops are not.
      return finish(outcome.stop, outcome.reason, { sharedCallFailure: outcome.stop === "failed" });
    }

    const response = outcome.value;
    const requestId = (response as { _request_id?: string | null })._request_id ?? null;
    if (requestId) requestIds.push(requestId);
    options.budget.countTurn();

    // The reply is kept exactly as the platform returned it: server tool blocks and their
    // results included. A paused turn is sent back with this same content.
    messages.push({ role: "assistant", content: response.content } as unknown as Anthropic.Beta.Messages.BetaMessageParam);

    // Local tools never run. A client tool_use block is a request the worker cannot carry out.
    if (response.content.some((block) => block.type === "tool_use")) {
      return finish("failed", "the model asked for a local tool; no local tool may run in this worker", {
        markAllNeedsPerson: true,
      });
    }

    // Server-side calls: one span each, with its outcome from the connector's result.
    const blocks = asBlocks(response.content);
    const spans = connectorToolSpans(blocks);
    const callBlocks = blocks.filter((block) => block.type === "mcp_tool_use");
    const resultFor = new Map(blocks.filter((b) => b.type === "mcp_tool_result").map((b) => [b.tool_use_id ?? "", b]));
    let missingResult = false;
    for (let i = 0; i < spans.length; i++) {
      const record = spans[i]!;
      const call = callBlocks[i]!;
      const span = options.trace?.startChild(`${OPERATION_TOOL} ${record.toolName}`, SpanKind.CLIENT, {
        [ATTR.operationName]: OPERATION_TOOL,
        [ATTR.toolName]: record.toolName,
        [ATTR.toolCallId]: record.toolUseId,
        [ATTR.toolInputSummary]: record.inputSummary,
      });
      const ok = record.outcome === "ok";
      span?.setAttributes({
        [ATTR.toolOutcome]: record.outcome,
        ...(ok ? {} : { [ATTR.errorType]: SERVER_ERROR_TYPE[record.outcome as Exclude<typeof record.outcome, "ok">] }),
      });
      span?.setStatus({ code: ok ? SpanStatusCode.OK : SpanStatusCode.ERROR });
      span?.end();

      if (record.outcome === "not_allowed") {
        return finish("failed", `the connector returned a call outside the allow list (${record.toolName}); human review required`, {
          markAllNeedsPerson: true,
        });
      }
      if (record.outcome === "missing_result") {
        missingResult = true;
        continue;
      }

      const keys = keysFor(record.toolName, call.input);
      // A call for a blocked invoice is not read: its result cannot change that invoice's result.
      if (keys.length > 0 && keys.every((key) => blocked.has(key))) continue;

      const result = resultFor.get(record.toolUseId);
      if (!result || result.is_error === true) {
        // The connector answered with an error: count it, and block the invoices it concerns.
        if (GLOBAL_GUARD_TOOLS.has(record.toolName)) {
          const count = (failures.get(record.toolName) ?? 0) + 1;
          failures.set(record.toolName, count);
          if (count >= TOOL_GUARD_LIMIT) {
            return finish("failed", `${record.toolName} failed ${TOOL_GUARD_LIMIT} times in a row; the batch was stopped`, {
              listGuard: true,
            });
          }
        } else {
          for (const key of keys) {
            const count = (failures.get(`${record.toolName}:${key}`) ?? 0) + 1;
            failures.set(`${record.toolName}:${key}`, count);
            if (count >= TOOL_GUARD_LIMIT) {
              // PO-specific guard (Decision 19), keyed by invoice_ref: those invoices are Needs a person.
              blocked.add(key);
              failures.set(`${record.toolName}:${key}`, 0);
            }
          }
        }
        continue;
      }

      // A successful result: read its facts. A result that does not fit is not used, and counts as a failure.
      const read = ingestResult(facts, record.toolName, result.content);
      if (!read.ok) {
        for (const key of keys) {
          const count = (failures.get(`${record.toolName}:${key}`) ?? 0) + 1;
          failures.set(`${record.toolName}:${key}`, count);
          if (count >= TOOL_GUARD_LIMIT) blocked.add(key);
        }
        continue;
      }
      failures.set(record.toolName, 0);
      for (const key of keys) failures.set(`${record.toolName}:${key}`, 0);
    }

    // The facts from this successful reply are acknowledged: they came in a request that succeeded.
    acknowledged = cloneFacts(facts);

    switch (response.stop_reason) {
      case "end_turn": {
        if (missingResult) {
          return finish("failed", "a connector call returned no result; human review required", { markAllNeedsPerson: true });
        }
        if (facts.listIncomplete) {
          return finish("failed", "the invoice list has more than one page; paging is not implemented, so the run is not trusted", {
            markAllNeedsPerson: true,
          });
        }
        return finish("finished", "", { text: textOf(response.content) });
      }
      case "pause_turn":
        // The server paused a long turn. The reply is already kept; send the same conversation,
        // with the same server and toolset, to let it continue.
        break;
      case "tool_use":
        // Without a local tool call, the connector flow never stops here by design. Not handled.
        return finish("failed", "stop reason tool_use without a local tool call is not handled; human review required", {
          markAllNeedsPerson: true,
        });
      case "max_tokens":
        return finish("failed", "the reply was cut at max_tokens; the run is not trusted", { markAllNeedsPerson: true });
      case "refusal":
        return finish("model_declined", "the model declined this request", { markAllNeedsPerson: true });
      case "stop_sequence":
        return finish("failed", "stop_sequence stopped the reply; human review required", { markAllNeedsPerson: true });
      case "model_context_window_exceeded":
        return finish("failed", "the model context window was exceeded; human review required", { markAllNeedsPerson: true });
      default:
        // Any other or missing stop reason is unexpected: treated as failed, with human review.
        return finish("failed", `stop reason ${response.stop_reason ?? "none"} is not handled; human review required`, {
          markAllNeedsPerson: true,
        });
    }
  }
}


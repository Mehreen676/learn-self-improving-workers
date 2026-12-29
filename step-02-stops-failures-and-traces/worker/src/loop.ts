import type Anthropic from "@anthropic-ai/sdk";
import { SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { MODEL } from "./config.ts";
import type { RunBudget, StopReason } from "./budget.ts";
import { costOfUsage } from "./pricing.ts";
import { callWithRetries, type AttemptRecord, type RetryPolicy } from "./retry.ts";
import { cloneFacts, emptyFacts, type Facts, type ToolRunner } from "./tools.ts";
import {
  ATTR,
  OPERATION_CHAT,
  OPERATION_TOOL,
  PROVIDER_ANTHROPIC,
  TOOL_TYPE_FUNCTION,
  errorTypeOf,
  summarizeToolInput,
  type RunTrace,
} from "./trace.ts";

// The loop owns the conversation array. Every model call goes through the budget
// and the retry wrapper. A run ends with exactly one stop reason.

export interface ModelClient {
  create(
    params: Anthropic.MessageCreateParamsNonStreaming,
    options?: { timeout?: number },
  ): Promise<Anthropic.Message>;
}

// Approved: max_tokens 2048 (Step 01 value, kept for Step 02).
export const MAX_TOKENS = 2048;

// Consecutive failures of one PO-specific tool before its invoice is blocked (Decision 19).
export const TOOL_GUARD_LIMIT = 3;

// Tools without a PO. Three consecutive failures of one of these stop the entire batch (Decision 27).
export const GLOBAL_GUARD_TOOLS: ReadonlySet<string> = new Set(["list_open_invoices"]);

export interface RunOptions {
  client: ModelClient;
  tools: Anthropic.Tool[];
  run: ToolRunner;
  system: string;
  userPrompt: string;
  budget: RunBudget;
  retry: RetryPolicy;
  estimateNextCallUsd: () => number;
  sleep: (ms: number) => Promise<void>;
  // The facts the tools fill in. Needed to know which facts were acknowledged by a successful reply.
  facts?: Facts;
  // Optional tracing for this run. Without it, the loop runs untraced.
  trace?: RunTrace;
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
  // POs whose tools failed three times in a row. Their invoices are Needs a person.
  blockedPos: string[];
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

function textOf(content: Anthropic.ContentBlock[]): string {
  return content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n")
    .trim();
}

export async function runLoop(options: RunOptions): Promise<RunResult> {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: options.userPrompt }];
  const requestIds: string[] = [];
  const attempts: AttemptRecord[] = [];
  const failures = new Map<string, number>();
  const blocked = new Set<string>();
  const facts = options.facts ?? emptyFacts();
  // Updated at every successful reply, before that reply's tools run. Facts in it were
  // sent in requests that succeeded, so they are acknowledged.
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
    blockedPos: [...blocked],
    markAllNeedsPerson: extra.markAllNeedsPerson ?? false,
    listGuard: extra.listGuard ?? false,
    sharedCallFailure: extra.sharedCallFailure ?? false,
    acknowledgedFacts: acknowledged,
  });

  for (;;) {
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
          const response = await options.client.create(
            {
              model: MODEL,
              max_tokens: MAX_TOKENS,
              system: options.system,
              tools: options.tools,
              messages,
            },
            { timeout: timeoutMs },
          );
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
    acknowledged = cloneFacts(facts);

    // Keep the model's reply exactly as it came, tool_use blocks included.
    messages.push({ role: "assistant", content: response.content });

    switch (response.stop_reason) {
      case "end_turn":
        return finish("finished", "", { text: textOf(response.content) });
      case "tool_use": {
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of response.content) {
          if (block.type !== "tool_use") continue;
          const po = typeof (block.input as { po_id?: unknown } | null)?.po_id === "string"
            ? (block.input as { po_id: string }).po_id
            : undefined;

          const span = options.trace?.startChild(`${OPERATION_TOOL} ${block.name}`, SpanKind.INTERNAL, {
            [ATTR.operationName]: OPERATION_TOOL,
            [ATTR.toolName]: block.name,
            [ATTR.toolCallId]: block.id,
            [ATTR.toolType]: TOOL_TYPE_FUNCTION,
            [ATTR.toolInputSummary]: summarizeToolInput(block.input),
          });

          if (po && blocked.has(po)) {
            span?.setAttributes({ [ATTR.toolOutcome]: "blocked" });
            span?.setStatus({ code: SpanStatusCode.ERROR });
            span?.end();
            results.push({
              type: "tool_result",
              tool_use_id: block.id,
              content: `PO ${po} is blocked after repeated tool failures. Do not retry it.`,
              is_error: true,
            });
            continue;
          }

          let toolOutcome;
          try {
            toolOutcome = options.run(block.name, block.input);
          } catch (error) {
            toolOutcome = { ok: false as const, error: error instanceof Error ? error.message : "tool threw" };
          }

          if (toolOutcome.ok) {
            failures.set(block.name, 0);
            span?.setAttributes({ [ATTR.toolOutcome]: "ok" });
            span?.setStatus({ code: SpanStatusCode.OK });
            span?.end();
            results.push({ type: "tool_result", tool_use_id: block.id, content: toolOutcome.content });
            continue;
          }

          const count = (failures.get(block.name) ?? 0) + 1;
          failures.set(block.name, count);
          span?.setAttributes({ [ATTR.toolOutcome]: "error", [ATTR.errorType]: "tool_error" });
          span?.setStatus({ code: SpanStatusCode.ERROR });
          span?.end();

          // Global guard (Decision 27): the invoice list has no PO, so its failures stop the batch.
          if (!po && GLOBAL_GUARD_TOOLS.has(block.name) && count >= TOOL_GUARD_LIMIT) {
            return finish(
              "failed",
              `${block.name} failed ${TOOL_GUARD_LIMIT} times in a row; the batch was stopped`,
              { listGuard: true },
            );
          }

          // PO-specific guard (Decision 19): this PO's invoice is blocked.
          if (po && count >= TOOL_GUARD_LIMIT) {
            blocked.add(po);
            failures.set(block.name, 0);
          }
          results.push({ type: "tool_result", tool_use_id: block.id, content: toolOutcome.error, is_error: true });
        }
        messages.push({ role: "user", content: results });
        break;
      }
      case "pause_turn":
        // The reply is already kept. Send the same conversation again.
        break;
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

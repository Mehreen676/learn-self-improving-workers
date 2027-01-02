// Classifies how an SDK run ended, from its final result message. Types and subtype names are those of the
// installed Claude Agent SDK 0.3.358 (node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts):
//   SDKResultMessage = SDKResultSuccess | SDKResultError (type: 'result')
//   SDKResultSuccess: subtype 'success'; is_error is a boolean.
//   SDKResultError: subtype 'error_during_execution' | 'error_max_turns' | 'error_max_budget_usd'
//                   | 'error_max_structured_output_retries'.
// Only a successful, non-error result counts as completed. Every other outcome fails closed: a limit stop is
// incomplete, and so is any error result, any unrecognised result, and a stream that ends without a result.

export const TURN_LIMIT_REASON = "run incomplete: turn limit reached";
export const BUDGET_LIMIT_REASON = "run incomplete: budget limit reached";
export const NO_RESULT_REASON = "run incomplete: no successful result from the SDK";

export type RunOutcome = { kind: "completed" } | { kind: "incomplete"; reason: string };

const COMPLETED: RunOutcome = { kind: "completed" };
const incomplete = (reason: string): RunOutcome => ({ kind: "incomplete", reason });

// Classifies one result message. Anything that is not a result message is treated as no result.
export function classifyResult(message: unknown): RunOutcome {
  if (message === null || typeof message !== "object") return incomplete(NO_RESULT_REASON);
  const m = message as { type?: unknown; subtype?: unknown; is_error?: unknown };
  if (m.type !== "result") return incomplete(NO_RESULT_REASON);
  if (m.subtype === "success") return m.is_error === false ? COMPLETED : incomplete(NO_RESULT_REASON);
  if (m.subtype === "error_max_turns") return incomplete(TURN_LIMIT_REASON);
  if (m.subtype === "error_max_budget_usd") return incomplete(BUDGET_LIMIT_REASON);
  // error_during_execution, error_max_structured_output_retries, or a subtype this code does not know.
  return incomplete(NO_RESULT_REASON);
}

// Keeps the last result message of a stream. A stream that never produced one is incomplete.
export class ResultTracker {
  private last: unknown = undefined;
  private seen = false;

  observe(message: unknown): void {
    if (message !== null && typeof message === "object" && (message as { type?: unknown }).type === "result") {
      this.last = message;
      this.seen = true;
    }
  }

  outcome(): RunOutcome {
    return this.seen ? classifyResult(this.last) : incomplete(NO_RESULT_REASON);
  }
}

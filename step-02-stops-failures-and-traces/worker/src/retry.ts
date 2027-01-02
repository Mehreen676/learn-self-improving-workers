import type { RunBudget, StopReason } from "./budget.ts";

// Custom retry wrapper. The Anthropic SDK's own retries are turned off (maxRetries: 0),
// so every attempt is seen here, reserved, recorded and checked against the budget.

// The wait between attempts when the server gives no retry-after. No policy is
// implemented yet (Decision 30 is pending approval), so production supplies none and refuses to start.
export interface RetryPolicy {
  maxAttempts: number; // fixed maximum attempts per model call
  waitMs: (attempt: number) => number;
}

export interface AttemptRecord {
  attempt: number;
  outcome: "ok" | "error";
  status: number | null;
  errorType: string;
  requestId: string | null;
  waitMs: number | null;
}

export type CallOutcome<T> =
  | { ok: true; value: T; attempts: AttemptRecord[] }
  | { ok: false; stop: StopReason; reason: string; attempts: AttemptRecord[] };

interface Classified {
  retry: boolean;
  status: number | null;
  errorType: string;
  requestId: string | null;
  retryAfterMs: number | null;
}

type HeaderLike = { get(name: string): string | null } | undefined | null;

function readHeader(headers: HeaderLike, name: string): string | null {
  return headers?.get(name) ?? null;
}

// Retry-after: a number of seconds, or an HTTP date. retry-after-ms wins when present.
export function parseRetryAfterMs(headers: HeaderLike, now: number = Date.now()): number | null {
  const ms = readHeader(headers, "retry-after-ms");
  if (ms !== null && Number.isFinite(Number(ms))) return Math.max(0, Number(ms));
  const after = readHeader(headers, "retry-after");
  if (after === null) return null;
  if (Number.isFinite(Number(after))) return Math.max(0, Number(after) * 1000);
  const date = Date.parse(after);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

// Eligible: 408, 409, 429 with retry-after, 5xx (including 529), and connection errors.
// Not eligible: 429 without retry-after (a spend cap), any other 4xx, and anything else.
// x-should-retry: "false" always stops a retry. "true" never makes an error eligible:
// it is only read after the status rules above have already said the error is eligible.
export function classifyError(error: unknown): Classified {
  const e = (error ?? {}) as {
    status?: number;
    headers?: HeaderLike;
    requestID?: string | null;
    name?: string;
    error?: { type?: string };
  };
  const status = typeof e.status === "number" ? e.status : null;
  const headers = e.headers;
  const retryAfterMs = parseRetryAfterMs(headers);
  const shouldRetry = readHeader(headers, "x-should-retry");
  const errorType = e.error?.type ?? e.name ?? "error";
  const requestId = e.requestID ?? null;

  let eligible = false;
  if (status === null) eligible = /Connection/i.test(errorType); // no response at all
  else if (status === 408 || status === 409) eligible = true;
  else if (status === 429) eligible = retryAfterMs !== null;
  else if (status >= 500) eligible = true;

  const retry = eligible && shouldRetry !== "false";
  return { retry, status, errorType, requestId, retryAfterMs };
}

export interface RetryContext {
  budget: RunBudget;
  policy: RetryPolicy;
  estimateNextCallUsd: () => number;
  sleep: (ms: number) => Promise<void>;
}

// op receives the per-request timeout. On success it returns the value, the request id
// and the actual cost, which settles the reservation for that attempt.
export async function callWithRetries<T>(
  op: (timeoutMs: number, attempt: number) => Promise<{ value: T; requestId: string | null; costUsd: number }>,
  ctx: RetryContext,
): Promise<CallOutcome<T>> {
  const attempts: AttemptRecord[] = [];
  for (let attempt = 1; ; attempt++) {
    // Checked before every attempt, including the first (turns, run time, cost with reservations).
    const estimate = ctx.estimateNextCallUsd();
    const pre = ctx.budget.preCall(estimate);
    if (pre.stop) return { ok: false, stop: pre.stop, reason: pre.reason, attempts };

    const reservation = ctx.budget.reserve(estimate);
    try {
      const result = await op(ctx.budget.requestTimeoutMs(), attempt);
      ctx.budget.settle(reservation, result.costUsd);
      attempts.push({ attempt, outcome: "ok", status: 200, errorType: "none", requestId: result.requestId, waitMs: null });
      return { ok: true, value: result.value, attempts };
    } catch (error) {
      // The reservation is NOT released: a failed attempt may still be billed (Decision 26).
      const c = classifyError(error);
      const record: AttemptRecord = {
        attempt,
        outcome: "error",
        status: c.status,
        errorType: c.errorType,
        requestId: c.requestId,
        waitMs: null,
      };
      attempts.push(record);

      // A status that is not transient (auth, invalid request, spend cap, ...) stops the batch.
      if (!c.retry) {
        return { ok: false, stop: "failed", reason: `not retried: ${c.errorType}${c.status ? ` (${c.status})` : ""}`, attempts };
      }
      if (attempt >= ctx.policy.maxAttempts) {
        return { ok: false, stop: "failed", reason: "retry attempts exhausted in a shared conversation", attempts };
      }

      // The server's retry-after wins. Otherwise the policy supplies the wait (none is approved yet).
      const waitMs = c.retryAfterMs ?? ctx.policy.waitMs(attempt);
      // No wait and no retry when the wait would pass the run deadline (approved rule).
      if (waitMs > ctx.budget.remainingMs()) {
        return {
          ok: false,
          stop: "time_limit",
          reason: "the retry wait would pass the run time limit; no wait, no retry",
          attempts,
        };
      }
      // Cost is checked before every retry, before the wait (Decision 25). Failed reservations count.
      const beforeRetry = ctx.budget.preCall(ctx.estimateNextCallUsd());
      if (beforeRetry.stop) return { ok: false, stop: beforeRetry.stop, reason: beforeRetry.reason, attempts };

      record.waitMs = waitMs;
      await ctx.sleep(waitMs);
    }
  }
}

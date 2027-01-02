import { test } from "node:test";
import assert from "node:assert/strict";
import { RunBudget } from "../src/budget.ts";
import { callWithRetries, classifyError, parseRetryAfterMs, type RetryPolicy } from "../src/retry.ts";
import { FakeClock, TEST_ONLY_ESTIMATE_USD, TEST_ONLY_LIMITS, apiError, connectionError } from "./support/fakes.ts";

// Every test uses the fake clock and TEST values. No real wait, no API call.
// The wait between attempts is a TEST VALUE supplied by the test. No backoff policy is
// implemented (Decision 30 is pending approval).

const TEST_WAIT_MS = TEST_ONLY_LIMITS.backoffBaseMs; // TEST VALUE
const policy: RetryPolicy = {
  maxAttempts: TEST_ONLY_LIMITS.retryMaxAttempts,
  waitMs: () => TEST_WAIT_MS,
};

function budget(clock: FakeClock, runTimeMs = TEST_ONLY_LIMITS.runTimeMs, costCapUsd = TEST_ONLY_LIMITS.costCapUsd): RunBudget {
  return new RunBudget({ maxTurns: 20, costCapUsd, runTimeMs, requestDeadlineMs: TEST_ONLY_LIMITS.requestDeadlineMs }, clock.read);
}

// An op that fails with each error in turn, then succeeds. The successful call costs 0.001 (TEST value).
function scripted(errors: (Error | null)[]) {
  let call = 0;
  const calls: number[] = [];
  return {
    calls,
    op: async (timeoutMs: number) => {
      calls.push(timeoutMs);
      const next = errors[call++];
      if (next) throw next;
      return { value: "ok", requestId: `req_${call}`, costUsd: 0.001 };
    },
  };
}

const estimate = () => TEST_ONLY_ESTIMATE_USD;

test("a retry that succeeds on the third attempt returns ok, with three attempts and the policy's wait between them", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(529), apiError(529), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.attempts.length, 3);
  assert.deepEqual(outcome.attempts.map((a) => a.outcome), ["error", "error", "ok"]);
  assert.deepEqual(outcome.attempts.slice(0, 2).map((a) => a.waitMs), [TEST_WAIT_MS, TEST_WAIT_MS]);
  assert.equal(s.calls.length, 3);
});

test("the policy's wait is asked for each attempt, with the attempt number", async () => {
  const clock = new FakeClock();
  const asked: number[] = [];
  const probe: RetryPolicy = { maxAttempts: 3, waitMs: (attempt) => (asked.push(attempt), 100 * attempt) }; // TEST VALUES
  const s = scripted([apiError(529), apiError(529), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy: probe, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok, true);
  assert.deepEqual(asked, [1, 2]);
  assert.deepEqual(outcome.attempts.slice(0, 2).map((a) => a.waitMs), [100, 200]);
});

test("the failed attempts keep their reservations; the successful one is settled to its actual cost", async () => {
  const clock = new FakeClock();
  const b = budget(clock);
  const s = scripted([apiError(529), apiError(529), null]);
  await callWithRetries(s.op, { budget: b, policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(b.spentUsdSoFar, 0.001, "only the successful call's actual cost is spent");
  assert.equal(b.reservedUsd, 2 * TEST_ONLY_ESTIMATE_USD, "the two failed attempts keep their reservations");
});

test("retry-after: the wait is the header's seconds, not the policy's, and it is recorded on the attempt", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(429, { "retry-after": "2" }), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.attempts[0]!.waitMs, 2_000);
});

test("retry-after longer than the remaining run time: no wait, no retry, stop with time_limit", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(429, { "retry-after": "600" }), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock, 5_000), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "time_limit");
  assert.equal(s.calls.length, 1);
  assert.equal(clock.now, 0, "the wrapper must not wait");
});

test("429 without retry-after is a spend cap: not retried, stop as failed", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(429), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
});

test("400 invalid request is not retried, and stops as failed", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(400, {}, "req_bad", "invalid_request_error"), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
  assert.equal(outcome.attempts[0]!.requestId, "req_bad");
});

test("401 authentication failure is not retried", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(401, {}, "req_auth", "authentication_error"), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
});

test("403 permission error is not retried", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(403, {}, "req_perm", "permission_error"), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
});

test("x-should-retry: false is respected even for a 500", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(500, { "x-should-retry": "false" }), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
});

test("x-should-retry: true does not make a 400 retryable", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(400, { "x-should-retry": "true" }), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
});

test("x-should-retry: true does not make a 401 retryable", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(401, { "x-should-retry": "true" }, "req_a", "authentication_error"), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
});

test("x-should-retry: true does not make a 429 without retry-after retryable (spend cap)", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(429, { "x-should-retry": "true" }), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(s.calls.length, 1);
});

test("a connection error is retried", async () => {
  const clock = new FakeClock();
  const s = scripted([connectionError(), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok, true);
});

test("fixed maximum attempts exhausted: stop as failed, with every attempt recorded", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(529), apiError(529), apiError(529)]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "failed");
  assert.equal(outcome.attempts.length, TEST_ONLY_LIMITS.retryMaxAttempts);
  assert.match(outcome.ok === false ? outcome.reason : "", /attempts exhausted/);
});

test("run-time deadline reached during retry: stop as time_limit, not failed", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(529), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock, 500), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "time_limit");
  assert.equal(s.calls.length, 1);
});

test("cost check before every retry: an estimate that no longer fits stops with cost_cap, before any wait", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(529), null]);
  // The estimate grows: 0.001 for the first attempt (fits 0.0015), 0.002 for the check before the retry (does not fit).
  const estimates = [0.001, 0.002];
  const outcome = await callWithRetries(s.op, {
    budget: budget(clock, undefined, 0.0015),
    policy,
    estimateNextCallUsd: () => estimates.shift() ?? 0.002,
    sleep: clock.sleep,
  });
  assert.equal(outcome.ok === false && outcome.stop, "cost_cap");
  assert.equal(clock.now, 0, "no wait happened before the cost stop");
  assert.equal(s.calls.length, 1);
});

test("a failed attempt's reservation counts in the pre-retry check, so retries cannot exceed the cap", async () => {
  const clock = new FakeClock();
  const s = scripted([apiError(529), null]);
  const outcome = await callWithRetries(s.op, { budget: budget(clock, undefined, 0.0015), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(outcome.ok === false && outcome.stop, "cost_cap");
  assert.equal(s.calls.length, 1);
});

test("each attempt receives the per-request timeout, the smaller of the fixed deadline and the time left", async () => {
  const clock = new FakeClock();
  const s = scripted([null]);
  await callWithRetries(s.op, { budget: budget(clock, 4_000), policy, estimateNextCallUsd: estimate, sleep: clock.sleep });
  assert.equal(s.calls[0], 4_000);
});

test("classification and helpers", () => {
  assert.equal(classifyError(apiError(408)).retry, true);
  assert.equal(classifyError(apiError(409)).retry, true);
  assert.equal(classifyError(apiError(529)).retry, true);
  assert.equal(classifyError(apiError(429, { "retry-after": "1" })).retry, true);
  assert.equal(classifyError(apiError(429)).retry, false);
  assert.equal(classifyError(apiError(404)).retry, false);
  assert.equal(classifyError(connectionError()).retry, true);
  assert.equal(parseRetryAfterMs(new Headers({ "retry-after-ms": "250" })), 250);
});

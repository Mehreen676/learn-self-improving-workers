import { test } from "node:test";
import assert from "node:assert/strict";
import { RunBudget } from "../src/budget.ts";
import { FakeClock, TEST_ONLY_LIMITS } from "./support/fakes.ts";

// TEST values only.

function budget(clock: FakeClock, overrides: Partial<{ maxTurns: number; costCapUsd: number; runTimeMs: number; requestDeadlineMs: number }> = {}): RunBudget {
  return new RunBudget(
    { ...{ maxTurns: TEST_ONLY_LIMITS.maxTurns, costCapUsd: TEST_ONLY_LIMITS.costCapUsd, runTimeMs: TEST_ONLY_LIMITS.runTimeMs, requestDeadlineMs: TEST_ONLY_LIMITS.requestDeadlineMs }, ...overrides },
    clock.read,
  );
}

test("turn limit: the check stops once the counted turns reach the maximum", () => {
  const clock = new FakeClock();
  const b = budget(clock, { maxTurns: 2 });
  assert.equal(b.preCall(0).stop, null);
  b.countTurn();
  b.countTurn();
  assert.equal(b.preCall(0).stop, "turn_limit");
});

test("cost cap: a call is allowed while settled spend plus the estimate is within the cap", () => {
  const clock = new FakeClock();
  const b = budget(clock, { costCapUsd: 0.01 });
  b.settle(b.reserve(0.008), 0.008);
  assert.equal(b.preCall(0.002).stop, null);
  assert.equal(b.preCall(0.003).stop, "cost_cap");
});

test("time limit: once the run time is used up, the check stops", () => {
  const clock = new FakeClock();
  const b = budget(clock, { runTimeMs: 1_000 });
  clock.now = 1_000;
  assert.equal(b.preCall(0).stop, "time_limit");
});

test("the per-request timeout is the smaller of the fixed deadline and the time left", () => {
  const clock = new FakeClock();
  const b = budget(clock, { runTimeMs: 3_000, requestDeadlineMs: 10_000 });
  assert.equal(b.requestTimeoutMs(), 3_000);
  clock.now = 2_500;
  assert.equal(b.requestTimeoutMs(), 500);
  const roomy = budget(new FakeClock(), { runTimeMs: 60_000, requestDeadlineMs: 10_000 });
  assert.equal(roomy.requestTimeoutMs(), 10_000);
});

test("reservation counts against the cap before the call is made", () => {
  const clock = new FakeClock();
  const b = budget(clock, { costCapUsd: 0.01 });
  b.reserve(0.008);
  assert.equal(b.reservedUsd, 0.008);
  assert.equal(b.preCall(0.003).stop, "cost_cap", "a held reservation leaves less room");
});

test("settlement replaces the reservation with the actual cost", () => {
  const clock = new FakeClock();
  const b = budget(clock, { costCapUsd: 0.01 });
  const id = b.reserve(0.008);
  b.settle(id, 0.002);
  assert.equal(b.reservedUsd, 0);
  assert.equal(b.spentUsdSoFar, 0.002);
  assert.equal(b.preCall(0.007).stop, null, "the unused part of the reservation is released by settlement");
});

test("a failed attempt keeps its reservation: failed requests are not assumed free", () => {
  const clock = new FakeClock();
  const b = budget(clock, { costCapUsd: 0.003 });
  b.reserve(0.001); // attempt 1 fails and is never settled
  b.reserve(0.001); // attempt 2 fails and is never settled
  assert.equal(b.reservedUsd, 0.002);
  assert.equal(b.spentUsdSoFar, 0);
  assert.equal(b.preCall(0.002).stop, "cost_cap", "two held failed attempts leave no room for a third");
});

test("settling an unknown reservation is refused", () => {
  const b = budget(new FakeClock());
  assert.throws(() => b.settle(999, 0), /no reservation 999/);
});

test("only settled amounts count as spend, and only counted turns as turns", () => {
  const clock = new FakeClock();
  const b = budget(clock);
  b.countTurn();
  assert.equal(b.turns, 1);
  assert.equal(b.spentUsdSoFar, 0);
  b.settle(b.reserve(0.25), 0.25);
  assert.equal(b.spentUsdSoFar, 0.25);
});

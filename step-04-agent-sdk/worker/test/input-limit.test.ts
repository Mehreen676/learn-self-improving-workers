import { test } from "node:test";
import assert from "node:assert/strict";
import { RunBudget } from "../src/budget.ts";
import { runLoop, type RunOptions } from "../src/loop.ts";
import { emptyFacts } from "../src/tools.ts";
import { FakeClock, TEST_ONLY_ESTIMATE_USD, TEST_ONLY_LIMITS, TEST_SERVER, fakeClient, message, text } from "./support/fakes.ts";

// Every test here uses the fake client and TEST values. No API call is made.

function options(client: ReturnType<typeof fakeClient>, clock: FakeClock, extra: Partial<RunOptions> = {}): RunOptions {
  const l = TEST_ONLY_LIMITS;
  return {
    client,
    server: TEST_SERVER,
    system: "s",
    userPrompt: "go",
    budget: new RunBudget({ maxTurns: l.maxTurns, costCapUsd: l.costCapUsd, runTimeMs: l.runTimeMs, requestDeadlineMs: l.requestDeadlineMs }, clock.read),
    retry: { maxAttempts: l.retryMaxAttempts, waitMs: () => l.backoffBaseMs },
    estimateNextCallUsd: () => TEST_ONLY_ESTIMATE_USD,
    sleep: clock.sleep,
    facts: emptyFacts(),
    ...extra,
  };
}

// The size the loop computes for its first request: the serialised request the fake client received.
function sentBytes(client: ReturnType<typeof fakeClient>): number {
  return Buffer.byteLength(JSON.stringify(client.requests[0]!.params), "utf8");
}

test("a request above the input ceiling is never sent: no call is made, and the run fails with every invoice needing a person", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  const result = await runLoop(options(client, clock, { maxInputBytes: 100 }));
  assert.equal(client.requests.length, 0, "no request reached the model");
  assert.equal(result.status, "failed");
  assert.equal(result.markAllNeedsPerson, true);
  assert.match(result.reason, /above the input limit of 100 bytes; no call was made/);
});

test("a request exactly at the ceiling is sent", async () => {
  // First run without a ceiling, to learn the size of the request this run sends.
  const measureClock = new FakeClock();
  const measureClient = fakeClient([message("end_turn", [text("ok")])], measureClock);
  await runLoop(options(measureClient, measureClock));
  const size = sentBytes(measureClient);

  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  const result = await runLoop(options(client, clock, { maxInputBytes: size }));
  assert.equal(client.requests.length, 1, "the request was sent");
  assert.notEqual(result.status, "failed");
});

test("one byte over the ceiling is refused before sending", async () => {
  const measureClock = new FakeClock();
  const measureClient = fakeClient([message("end_turn", [text("ok")])], measureClock);
  await runLoop(options(measureClient, measureClock));
  const size = sentBytes(measureClient);

  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  const result = await runLoop(options(client, clock, { maxInputBytes: size - 1 }));
  assert.equal(client.requests.length, 0, "the request was not sent");
  assert.equal(result.status, "failed");
});

test("with no ceiling set, the run is unchanged and the request is sent", async () => {
  const clock = new FakeClock();
  const client = fakeClient([message("end_turn", [text("ok")])], clock);
  await runLoop(options(client, clock));
  assert.equal(client.requests.length, 1);
});

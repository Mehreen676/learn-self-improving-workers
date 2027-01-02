import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { BACKOFF_POLICY, ESTIMATE_METHOD, LimitsMissingError, backoffWaitMs, estimateCallUsd, loadProductionLimits, type RunLimits } from "../src/limits.ts";
import { costOfUsage } from "../src/pricing.ts";
import { MODEL } from "../src/config.ts";
import { MAX_TOKENS } from "../src/loop.ts";

// Test values only. These tests never read the real run-limits.json, and the numbers are not limits.
const TEST_LIMITS: RunLimits = {
  maxTurns: 20,
  costCapUsd: 1,
  runTimeSeconds: 60,
  requestDeadlineSeconds: 10,
  retryMaxAttempts: 3,
  maxInputTokensPerCall: 1000,
  backoffBaseSeconds: 5,
  costEstimateMethod: ESTIMATE_METHOD,
  backoffPolicy: BACKOFF_POLICY,
};

function tempFile(content: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "mechanisms-test-"));
  const path = join(dir, "run-limits.json");
  writeFileSync(path, JSON.stringify(content));
  return path;
}

test("the implemented method names are fixed", () => {
  assert.equal(ESTIMATE_METHOD, "pricing-ceiling-v1");
  assert.equal(BACKOFF_POLICY, "exponential-no-jitter-v1");
});

test("backoff doubles after each attempt, with no jitter: the same attempt always waits the same time", () => {
  assert.equal(backoffWaitMs(TEST_LIMITS, 1), 5000);
  assert.equal(backoffWaitMs(TEST_LIMITS, 2), 10000);
  assert.equal(backoffWaitMs(TEST_LIMITS, 3), 20000);
  assert.equal(backoffWaitMs(TEST_LIMITS, 2), backoffWaitMs(TEST_LIMITS, 2));
});

test("backoff refuses an attempt that is not a whole number from 1", () => {
  assert.throws(() => backoffWaitMs(TEST_LIMITS, 0));
  assert.throws(() => backoffWaitMs(TEST_LIMITS, 1.5));
});

test("the cost estimate is the most one call can cost: every input token at the highest input rate, plus the largest reply", () => {
  const estimate = estimateCallUsd(TEST_LIMITS);
  const worstCase = costOfUsage(MODEL, {
    input_tokens: 0,
    output_tokens: MAX_TOKENS,
    cache_creation_input_tokens: TEST_LIMITS.maxInputTokensPerCall,
  });
  assert.ok(Math.abs(estimate - worstCase) < 1e-12, "estimate equals the highest-rate cost of the ceiling plus the largest reply");
});

test("the estimate never under-counts a call whose input is within the ceiling", () => {
  const estimate = estimateCallUsd(TEST_LIMITS);
  for (const usage of [
    { input_tokens: TEST_LIMITS.maxInputTokensPerCall, output_tokens: MAX_TOKENS },
    { input_tokens: 10, output_tokens: MAX_TOKENS, cache_read_input_tokens: 500 },
    { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 500 },
  ]) {
    assert.ok(costOfUsage(MODEL, usage) <= estimate + 1e-12, `estimate covers ${JSON.stringify(usage)}`);
  }
});

test("a complete file with the implemented method names and your values is accepted", () => {
  const loaded = loadProductionLimits(tempFile(TEST_LIMITS));
  assert.equal(loaded.backoffBaseSeconds, 5);
  assert.equal(loaded.costEstimateMethod, ESTIMATE_METHOD);
});

test("a fractional input ceiling is refused, and the key is named", () => {
  const path = tempFile({ ...TEST_LIMITS, maxInputTokensPerCall: 1.5 });
  assert.throws(
    () => loadProductionLimits(path),
    (error: unknown) => error instanceof LimitsMissingError && error.missing.includes("maxInputTokensPerCall"),
  );
});

test("an unknown backoff policy name is refused, even with a complete file", () => {
  const path = tempFile({ ...TEST_LIMITS, backoffPolicy: "exponential-with-jitter-v1" });
  assert.throws(
    () => loadProductionLimits(path),
    (error: unknown) => error instanceof LimitsMissingError && error.missing.includes("backoffPolicy"),
  );
});

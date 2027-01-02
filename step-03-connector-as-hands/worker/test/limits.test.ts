import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { LimitsMissingError, REQUIRED_LIMIT_KEYS, loadProductionLimits } from "../src/limits.ts";

// These tests check the refusal. They never read the real run-limits.json.

function tempFile(content: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "limits-test-"));
  const path = join(dir, "run-limits.json");
  writeFileSync(path, JSON.stringify(content));
  return path;
}

test("no limits file: a real run refuses, and every limit is listed as missing", () => {
  const path = join(mkdtempSync(join(tmpdir(), "limits-none-")), "run-limits.json");
  assert.throws(
    () => loadProductionLimits(path),
    (error: unknown) => error instanceof LimitsMissingError && error.missing.length === REQUIRED_LIMIT_KEYS.length,
  );
});

test("the required keys are the limits, the input ceiling and the backoff base, plus the two methods", () => {
  assert.deepEqual([...REQUIRED_LIMIT_KEYS], [
    "maxTurns",
    "costCapUsd",
    "runTimeSeconds",
    "requestDeadlineSeconds",
    "retryMaxAttempts",
    "maxInputTokensPerCall",
    "backoffBaseSeconds",
    "costEstimateMethod",
    "backoffPolicy",
  ]);
});

test("a file with only some limits: the missing ones are named, and the run refuses", () => {
  const path = tempFile({ maxTurns: 20 });
  assert.throws(
    () => loadProductionLimits(path),
    (error: unknown) => error instanceof LimitsMissingError && !error.missing.includes("maxTurns") && error.missing.includes("costCapUsd"),
  );
});

test("a complete file still refuses while the cost-estimate method or backoff policy is not one that is implemented", () => {
  const path = tempFile({
    maxTurns: 20,
    costCapUsd: 1,
    runTimeSeconds: 60,
    requestDeadlineSeconds: 10,
    retryMaxAttempts: 3,
    maxInputTokensPerCall: 1000,
    backoffBaseSeconds: 5,
    costEstimateMethod: "some-method",
    backoffPolicy: "some-policy",
  });
  assert.throws(
    () => loadProductionLimits(path),
    (error: unknown) =>
      error instanceof LimitsMissingError &&
      error.missing.length === 2 &&
      error.missing.includes("costEstimateMethod") &&
      error.missing.includes("backoffPolicy"),
  );
});

test("Decision 30: a run refuses to start while no backoff policy is approved, even with every other value", () => {
  const path = tempFile({
    maxTurns: 20,
    costCapUsd: 1,
    runTimeSeconds: 60,
    requestDeadlineSeconds: 10,
    retryMaxAttempts: 3,
    costEstimateMethod: "some-method",
  });
  assert.throws(
    () => loadProductionLimits(path),
    (error: unknown) => error instanceof LimitsMissingError && error.missing.includes("backoffPolicy"),
  );
});

test("zero or negative numbers are not accepted as limits", () => {
  const path = tempFile({
    maxTurns: 0,
    costCapUsd: -1,
    runTimeSeconds: 60,
    requestDeadlineSeconds: 10,
    retryMaxAttempts: 3,
    costEstimateMethod: "some-method",
    backoffPolicy: "some-policy",
  });
  assert.throws(() => loadProductionLimits(path), (error: unknown) => error instanceof LimitsMissingError && error.missing.includes("maxTurns") && error.missing.includes("costCapUsd"));
});

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MODEL } from "./config.ts";
import { MAX_TOKENS } from "./loop.ts";
import { CACHE_PRICES, STANDARD_PRICES } from "./pricing.ts";

// Production limits have NO defaults. Every value must come from the limits
// file. If any value is missing or invalid, a real run refuses to start.
// The limits file is not part of the repo: it holds the numbers you decide.

export interface RunLimits {
  maxTurns: number; // approved: 20 (Decision 12), set in the limits file
  costCapUsd: number; // pending real usage data
  runTimeSeconds: number; // pending real usage data
  requestDeadlineSeconds: number; // fixed per-request deadline, pending
  retryMaxAttempts: number; // per model call, pending
  maxInputTokensPerCall: number; // the largest input a single call may carry, pending your approval
  backoffBaseSeconds: number; // the first wait before a retry; doubles each attempt. Pending your approval
  costEstimateMethod: string; // must be "pricing-ceiling-v1"
  backoffPolicy: string; // must be "exponential-no-jitter-v1" (Decision 30, approved)
}

export const REQUIRED_LIMIT_KEYS: (keyof RunLimits)[] = [
  "maxTurns",
  "costCapUsd",
  "runTimeSeconds",
  "requestDeadlineSeconds",
  "retryMaxAttempts",
  "maxInputTokensPerCall",
  "backoffBaseSeconds",
  "costEstimateMethod",
  "backoffPolicy",
];

// The only implemented methods. Anything else is refused.
export const ESTIMATE_METHOD = "pricing-ceiling-v1";
export const BACKOFF_POLICY = "exponential-no-jitter-v1";
const IMPLEMENTED_ESTIMATE_METHODS: string[] = [ESTIMATE_METHOD];
const IMPLEMENTED_BACKOFF_POLICIES: string[] = [BACKOFF_POLICY];

export class LimitsMissingError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Production limits are not set: ${missing.join(", ")}. No real run was started.`);
  }
}

export const LIMITS_FILE = fileURLToPath(new URL("../run-limits.json", import.meta.url));

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

// Returns the limits, or throws LimitsMissingError listing every missing or invalid key.
export function loadProductionLimits(path: string = LIMITS_FILE): RunLimits {
  if (!existsSync(path)) throw new LimitsMissingError([...REQUIRED_LIMIT_KEYS]);
  const raw = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  const missing: string[] = [];
  for (const key of REQUIRED_LIMIT_KEYS) {
    const value = raw[key];
    if (key === "costEstimateMethod") {
      if (typeof value !== "string" || !IMPLEMENTED_ESTIMATE_METHODS.includes(value)) missing.push(key);
    } else if (key === "backoffPolicy") {
      if (typeof value !== "string" || !IMPLEMENTED_BACKOFF_POLICIES.includes(value)) missing.push(key);
    } else if (key === "maxInputTokensPerCall") {
      if (!isPositiveNumber(value) || !Number.isInteger(value)) missing.push(key);
    } else if (!isPositiveNumber(value)) {
      missing.push(key);
    }
  }
  if (missing.length > 0) throw new LimitsMissingError(missing);
  return raw as unknown as RunLimits;
}

// Pricing-ceiling-v1: the most a single call can cost. Every input token is priced at the
// 1-hour cache-write rate, the highest input rate in pricing.ts, so the estimate never
// under-counts. Output is priced at the model's output rate for the largest reply allowed.
export function estimateCallUsd(limits: RunLimits): number {
  const price = STANDARD_PRICES[MODEL];
  const cache = CACHE_PRICES[MODEL];
  if (!price || !cache) throw new Error(`No price configured for model ${MODEL}.`);
  return (limits.maxInputTokensPerCall * cache.write1hPerMTok + MAX_TOKENS * price.outputPerMTok) / 1_000_000;
}

// Exponential-no-jitter (Decision 30): the wait after attempt n is base * 2^(n-1). Deterministic: no jitter.
export function backoffWaitMs(limits: RunLimits, attempt: number): number {
  if (!Number.isInteger(attempt) || attempt < 1) throw new Error("attempt must be a whole number from 1");
  return limits.backoffBaseSeconds * 1000 * 2 ** (attempt - 1);
}

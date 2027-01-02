import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Production limits have NO defaults. Every value must come from the limits
// file. If any value is missing or invalid, a real run refuses to start.
// The limits file is not part of the repo: it holds the numbers you decide.

export interface RunLimits {
  maxTurns: number; // approved: 20 (Decision 12), set in the limits file
  costCapUsd: number; // pending real usage data
  runTimeSeconds: number; // pending real usage data
  requestDeadlineSeconds: number; // fixed per-request deadline, pending
  retryMaxAttempts: number; // per model call, pending
  costEstimateMethod: string; // pending: how the next call's cost is estimated
  backoffPolicy: string; // pending approval (Decision 30): no policy is implemented
}

export const REQUIRED_LIMIT_KEYS: (keyof RunLimits)[] = [
  "maxTurns",
  "costCapUsd",
  "runTimeSeconds",
  "requestDeadlineSeconds",
  "retryMaxAttempts",
  "costEstimateMethod",
  "backoffPolicy",
];

// No cost-estimate method and no backoff policy is implemented yet, so no value is
// accepted for either. A real run therefore refuses to start until they are decided.
const IMPLEMENTED_ESTIMATE_METHODS: string[] = [];
const IMPLEMENTED_BACKOFF_POLICIES: string[] = [];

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
    } else if (!isPositiveNumber(value)) {
      missing.push(key);
    }
  }
  if (missing.length > 0) throw new LimitsMissingError(missing);
  return raw as unknown as RunLimits;
}

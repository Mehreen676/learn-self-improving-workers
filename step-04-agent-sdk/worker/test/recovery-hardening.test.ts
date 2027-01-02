import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { recordDecision } from "../src/approvals.ts";
import { PROPOSE_TOOL_ID } from "../src/gate.ts";
import {
  incompleteAttempts,
  inspectInterruptedRun,
  readAudit,
  recoverInterruptedRun,
  RecoveryRefused,
  type AttemptRecord,
  type RecoveryPaths,
} from "../src/recovery.ts";
import { startRun, type QueryFn, type RunSettings } from "../src/sdk-runner.ts";
import { proposeTool } from "../src/sdk-run.ts";
import { readRunState } from "../src/run-state.ts";
import { type ProcessedInvoice } from "../src/acceptance.ts";

// Failure and concurrency tests for recovery. Interrupted runs come from the real runner with a stand-in
// query that crashes. Nothing calls the API. The concurrency test starts separate Node processes.

const NOW = "2026-12-31T12:00:00Z";
const RECOVERED_AT = "2026-12-31T13:00:00Z";
const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));

function folder(): RecoveryPaths & { dir: string } {
  const dir = mkdtempSync(join(tmpdir(), "recovery-hard-"));
  return {
    dir,
    statePath: join(dir, "run-state.json"),
    approvalsPath: join(dir, "approvals.csv"),
    auditLogPath: join(dir, "recovery-log.jsonl"),
    lockPath: join(dir, "recovery.lock"),
  };
}

function settingsFor(paths: RecoveryPaths, runId = "run-1", queryFn?: QueryFn): RunSettings {
  const processed: ProcessedInvoice[] = [
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-2", status: "mismatch" },
  ];
  return {
    approvalsPath: paths.approvalsPath,
    statePath: paths.statePath,
    runId,
    company: "karachi-foods",
    connectorUrl: "https://connector.example.invalid/mcp",
    connectorToken: "test-token-not-real-0123456789",
    expected: processed.map((r) => r.invoice_no),
    processed,
    maxTurns: 20,
    maxBudgetUsd: 11,
    now: () => NOW,
    queryFn,
  };
}

// An interrupted run: the SDK stream fails at once, so the state is left as "running".
async function interruptedRun(paths: RecoveryPaths, runId = "run-1"): Promise<void> {
  const crash: QueryFn = () => (async function* () { throw new Error("simulated crash"); })();
  await assert.rejects(() => startRun(settingsFor(paths, runId, crash), "go"));
}

const confirm = (paths: RecoveryPaths, by = "Zohair") => {
  const state = readRunState(paths.statePath)!;
  return { runId: state.runId, updated_at: state.updated_at, confirmed_by: by };
};

const approvalsBytes = (paths: RecoveryPaths) => (existsSync(paths.approvalsPath) ? readFileSync(paths.approvalsPath, "utf8") : "");

// ---- Lock ----

test("a second holder of the lock is refused, and the refusal does not remove the other holder's lock", async () => {
  const paths = folder();
  await interruptedRun(paths);
  writeFileSync(paths.lockPath, '{"pid":1,"started_at":"x"}\n');
  assert.throws(() => recoverInterruptedRun(paths, confirm(paths), NOW), (e: unknown) => e instanceof RecoveryRefused && /another recovery holds/.test((e as Error).message));
  assert.equal(existsSync(paths.lockPath), true, "the other holder's lock is still there");
  assert.equal(readRunState(paths.statePath)?.status, "running");
  assert.equal(existsSync(paths.auditLogPath), false, "nothing was recorded");
});

test("the lock is released after a successful recovery, so a later one is not blocked by it", async () => {
  const paths = folder();
  await interruptedRun(paths);
  recoverInterruptedRun(paths, confirm(paths), NOW);
  assert.equal(existsSync(paths.lockPath), false);
});

test("the lock is released after a failed recovery as well", async () => {
  const paths = folder();
  await interruptedRun(paths);
  assert.throws(() => recoverInterruptedRun(paths, confirm(paths), NOW, { afterAttemptRecorded: () => { throw new Error("injected"); } }), /injected/);
  assert.equal(existsSync(paths.lockPath), false);
});

test("inspection reports a lock that is held", async () => {
  const paths = folder();
  await interruptedRun(paths);
  assert.equal(inspectInterruptedRun(paths)?.lockHeld, false);
  writeFileSync(paths.lockPath, "x\n");
  assert.equal(inspectInterruptedRun(paths)?.lockHeld, true);
});

test("a recovery that starts while another one is running in the same process is refused, and the first one completes", async () => {
  const paths = folder();
  await interruptedRun(paths);
  let inner: unknown;
  const first = recoverInterruptedRun(paths, confirm(paths), NOW, {
    afterAttemptRecorded: () => {
      try {
        recoverInterruptedRun(paths, confirm(paths, "Mehreen"), NOW);
      } catch (e) {
        inner = e;
      }
    },
  });
  assert.ok(inner instanceof RecoveryRefused && /another recovery holds/.test((inner as Error).message), "the overlapping attempt was refused");
  assert.equal(first.status, "abandoned");
  assert.equal(readAudit(paths.auditLogPath).filter((r) => r.event === "attempted").length, 1, "one attempt only");
});

// ---- Failures between the audit record and the state update ----

test("a failure after the attempt is recorded leaves the run running, and a retry completes it without a second attempt", async () => {
  const paths = folder();
  await interruptedRun(paths);
  const before = approvalsBytes(paths);
  assert.throws(() => recoverInterruptedRun(paths, confirm(paths), NOW, { afterAttemptRecorded: () => { throw new Error("power cut"); } }), /power cut/);

  // Not silently abandoned: the state is still "running", and the attempt is open.
  assert.equal(readRunState(paths.statePath)?.status, "running");
  assert.equal(incompleteAttempts(paths).length, 1);
  assert.equal(inspectInterruptedRun(paths)?.openAttempt, true);
  assert.equal(approvalsBytes(paths), before, "approvals unchanged");

  const next = recoverInterruptedRun(paths, confirm(paths), RECOVERED_AT);
  assert.equal(next.status, "abandoned");
  const records = readAudit(paths.auditLogPath);
  assert.deepEqual(records.map((r) => r.event), ["attempted", "completed"], "one attempt, then its completion");
  assert.equal(incompleteAttempts(paths).length, 0);
  assert.equal(approvalsBytes(paths), before, "approvals still unchanged after recovery");
});

test("a failure while writing the state file leaves the run running, and a retry after the fault is cleared completes it", async () => {
  const paths = folder();
  await interruptedRun(paths);
  // A real filesystem fault: a directory where the temporary state file must go, so the write fails.
  mkdirSync(`${paths.statePath}.tmp`);
  assert.throws(() => recoverInterruptedRun(paths, confirm(paths), NOW));
  assert.equal(readRunState(paths.statePath)?.status, "running", "the state file was not replaced");
  assert.equal(existsSync(paths.lockPath), false, "the lock was released");

  rmSync(`${paths.statePath}.tmp`, { recursive: true, force: true });
  const next = recoverInterruptedRun(paths, confirm(paths), RECOVERED_AT);
  assert.equal(next.status, "abandoned");
  const attempts = readAudit(paths.auditLogPath).filter((r) => r.event === "attempted");
  assert.equal(attempts.length, 1, "the retry reused the open attempt");
});

test("a failure after the state is abandoned but before the completion is recorded is raised, and is visible", async () => {
  const paths = folder();
  await interruptedRun(paths);
  assert.throws(() => recoverInterruptedRun(paths, confirm(paths), NOW, { afterStateWrite: () => { throw new Error("disk full"); } }), /disk full/);
  // The state file says abandoned, and the attempt has no completion. The failure is raised, not hidden.
  assert.equal(readRunState(paths.statePath)?.status, "abandoned");
  const open: AttemptRecord[] = incompleteAttempts(paths);
  assert.equal(open.length, 1, "the missing completion is visible to inspection");
  assert.equal(existsSync(paths.lockPath), false);
  // A further recovery is refused, because the run is no longer "running".
  assert.throws(() => recoverInterruptedRun(paths, confirm(paths), RECOVERED_AT), /only an interrupted/);
});

test("a damaged audit log refuses recovery, and the state is not changed", async () => {
  const paths = folder();
  await interruptedRun(paths);
  writeFileSync(paths.auditLogPath, "this is not json\n");
  assert.throws(() => recoverInterruptedRun(paths, confirm(paths), NOW), /damaged line/);
  assert.equal(readRunState(paths.statePath)?.status, "running");
});

// ---- Concurrency across processes ----

test("four processes racing to recover the same run: exactly one recovers, and the audit has one attempt", async () => {
  const paths = folder();
  await interruptedRun(paths);
  const state = readRunState(paths.statePath)!;
  const before = approvalsBytes(paths);
  const child = join(here, "support", "recover-once.ts");
  const outputs = await Promise.all(
    [1, 2, 3, 4].map((i) =>
      run(process.execPath, ["--import", "tsx", child, paths.dir, state.runId, state.updated_at, `Person ${i}`], { cwd: join(here, "..") })
        .then((r) => r.stdout.trim())
        .catch((e: { stdout?: string }) => (e.stdout ?? "REFUSED no output").trim()),
    ),
  );
  const recovered = outputs.filter((o) => o.startsWith("RECOVERED"));
  assert.equal(recovered.length, 1, `exactly one process recovered; outputs: ${JSON.stringify(outputs)}`);
  assert.ok(outputs.filter((o) => o.startsWith("REFUSED")).length === 3, "the other three were refused");
  const records = readAudit(paths.auditLogPath);
  assert.equal(records.filter((r) => r.event === "attempted").length, 1);
  assert.equal(records.filter((r) => r.event === "completed").length, 1);
  assert.equal(readRunState(paths.statePath)?.status, "abandoned");
  assert.equal(approvalsBytes(paths), before, "approvals unchanged by the race");
  assert.equal(existsSync(paths.lockPath), false, "no lock left behind");
});

// ---- Preserved approvals and proposals ----

test("recovery preserves approval and proposal rows byte for byte, including a decision made before it", async () => {
  const paths = folder();
  const proposer: QueryFn = ({ options }) => (async function* () {
    const decision = await options.canUseTool!(PROPOSE_TOOL_ID, { invoice_no: "A-1", reason: "full match" }, {
      signal: new AbortController().signal,
      mcpServer: { name: "stockroom", source: "sdk" },
    } as never);
    if (decision?.behavior === "allow") {
      proposeTool(
        { approvalsPath: paths.approvalsPath, runId: "run-1", company: "karachi-foods", statusByInvoice: new Map([["A-1", "match"]]), now: () => NOW },
        { invoice_no: "A-1", reason: "full match" },
      );
    }
    throw new Error("crash after proposal");
  })();
  await assert.rejects(() => startRun(settingsFor(paths, "run-1", proposer), "go"));
  recordDecision(paths.approvalsPath, { proposal_id: "run-1/A-1", decision: "approved", decided_by: "Zohair", recorded_at: NOW });
  const before = approvalsBytes(paths);
  recoverInterruptedRun(paths, confirm(paths), RECOVERED_AT);
  assert.equal(approvalsBytes(paths), before);
  assert.match(before, /decision,run-1\/A-1/);
});

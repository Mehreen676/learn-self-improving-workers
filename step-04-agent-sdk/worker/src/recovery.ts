import { closeSync, existsSync, fsyncSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { pendingProposals, readApprovals, type ProposalRow } from "./approvals.ts";
import { readRunState, writeRunState, type RunState } from "./run-state.ts";

// Recovery for a run left as "running" (a crash, or an SDK error, mid-run).
//
// Nothing here restarts or resumes a run. A person does three things, each explicit:
// 1. inspect: report what the run left behind (no change);
// 2. decide each undecided proposal with recordDecision (approvals.ts);
// 3. recover: a person names the exact run and timestamp they inspected.
//
// Guarantees, as far as the local filesystem allows (see NOTES.md for the limits):
// - Only one recovery runs at a time in a batch folder. It holds recovery.lock, created with an
//   exclusive open ("wx"), which fails for every second process. The lock is removed in a finally.
// - The order is: lock; checks; append an "attempted" record with the previous state; write the state
//   as "abandoned" (through a temporary file, flushed before the rename); append a "completed" record.
//   The state file is the authority. The run is abandoned only by the state write, never by an attempt.
// - If a recovery fails after its attempt was recorded and before the state write, the state is still
//   "running", and the next recovery reuses that open attempt instead of writing a second one.
// - Approvals and proposals are never written here, so a recovery cannot change or duplicate them.

export class RecoveryRefused extends Error {}

export interface RecoveryPaths {
  statePath: string;
  approvalsPath: string;
  auditLogPath: string;
  lockPath: string;
}

// Test-only failure points. Each runs at one step of the recovery, so a test can stop it there.
export interface RecoveryHooks {
  afterAttemptRecorded?: () => void;
  beforeStateWrite?: () => void;
  afterStateWrite?: () => void;
}

export interface AttemptRecord {
  event: "attempted";
  attempt_id: string;
  run_id: string;
  updated_at: string;
  confirmed_by: string;
  attempted_at: string;
  previous_state: RunState;
}

export interface CompletionRecord {
  event: "completed";
  attempt_id: string;
  completed_at: string;
}

export type AuditRecord = AttemptRecord | CompletionRecord;

export interface InterruptedRunReport {
  runId: string;
  sessionId: string | null;
  updated_at: string;
  // Proposals this run's id created before it was interrupted.
  proposalsFromRun: ProposalRow[];
  // Proposals with no decision yet. Recovery is refused while any exists.
  undecided: ProposalRow[];
  // True when a recovery is in progress, or a crashed one left its lock behind.
  lockHeld: boolean;
  // True when an earlier recovery attempt for this run was recorded but its state write did not complete.
  openAttempt: boolean;
}

export interface RecoveryConfirmation {
  // The run and timestamp the person inspected. They must match the state file exactly.
  runId: string;
  updated_at: string;
  confirmed_by: string;
}

// Reads the audit log. A damaged line is refused, not skipped, so a broken record cannot be ignored.
export function readAudit(path: string): AuditRecord[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      let record: AuditRecord;
      try {
        record = JSON.parse(line) as AuditRecord;
      } catch {
        throw new RecoveryRefused("the recovery audit log has a damaged line; refusing to read it");
      }
      if (record.event !== "attempted" && record.event !== "completed") {
        throw new RecoveryRefused("the recovery audit log has an unknown record; refusing to read it");
      }
      return record;
    });
}

// Attempts whose completion record is missing. Each one is either a recovery that failed before its
// state write (the state is still "running") or one that failed after it (the state is "abandoned").
export function incompleteAttempts(paths: RecoveryPaths): AttemptRecord[] {
  const audit = readAudit(paths.auditLogPath);
  const completed = new Set(audit.filter((r): r is CompletionRecord => r.event === "completed").map((r) => r.attempt_id));
  return audit.filter((r): r is AttemptRecord => r.event === "attempted" && !completed.has(r.attempt_id));
}

function appendRecord(path: string, record: AuditRecord): void {
  const fd = openSync(path, "a");
  try {
    writeSync(fd, JSON.stringify(record) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

// Runs fn while holding the lock. A second holder is refused; the lock is always removed on the way out.
function withLock<T>(lockPath: string, fn: () => T): T {
  let fd: number;
  try {
    fd = openSync(lockPath, "wx");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new RecoveryRefused(
        `another recovery holds ${lockPath}, or a crashed one left it behind. Check that no recovery is running, then remove that file by hand`,
      );
    }
    throw error;
  }
  try {
    writeSync(fd, JSON.stringify({ pid: process.pid, started_at: new Date().toISOString() }) + "\n");
    fsyncSync(fd);
    return fn();
  } finally {
    closeSync(fd);
    unlinkSync(lockPath);
  }
}

// Returns a report for a run left as "running", and undefined for any other state (or none).
export function inspectInterruptedRun(paths: RecoveryPaths): InterruptedRunReport | undefined {
  const state = readRunState(paths.statePath);
  if (state === undefined || state.status !== "running") return undefined;
  const approvals = readApprovals(paths.approvalsPath);
  return {
    runId: state.runId,
    sessionId: state.sessionId,
    updated_at: state.updated_at,
    proposalsFromRun: approvals.proposals.filter((p) => p.run_id === state.runId),
    undecided: pendingProposals(approvals).filter((p) => p.run_id === state.runId),
    lockHeld: existsSync(paths.lockPath),
    openAttempt: incompleteAttempts(paths).some((a) => a.run_id === state.runId && a.updated_at === state.updated_at),
  };
}

export function recoverInterruptedRun(
  paths: RecoveryPaths,
  confirmation: RecoveryConfirmation,
  now: string,
  hooks: RecoveryHooks = {},
): RunState {
  return withLock(paths.lockPath, () => {
    const state = readRunState(paths.statePath);
    if (state === undefined) throw new RecoveryRefused("no run is recorded, so there is nothing to recover");
    if (state.status !== "running") {
      throw new RecoveryRefused(`the run state is "${state.status}"; only an interrupted ("running") run can be recovered`);
    }
    if (confirmation.confirmed_by.trim() === "") throw new RecoveryRefused("a person must confirm the recovery by name");
    if (confirmation.runId !== state.runId || confirmation.updated_at !== state.updated_at) {
      throw new RecoveryRefused("the confirmation does not match the recorded run; inspect the run again and confirm it");
    }
    const undecided = pendingProposals(readApprovals(paths.approvalsPath));
    if (undecided.length > 0) {
      throw new RecoveryRefused(`${undecided.length} proposal(s) are still waiting for a person's decision; recovery is refused`);
    }

    // Reuse an open attempt for this same run and timestamp, so a retry never writes a second one.
    const open = incompleteAttempts(paths).find((a) => a.run_id === state.runId && a.updated_at === state.updated_at);
    const attempt: AttemptRecord = open ?? {
      event: "attempted",
      attempt_id: randomUUID(),
      run_id: state.runId,
      updated_at: state.updated_at,
      confirmed_by: confirmation.confirmed_by,
      attempted_at: now,
      previous_state: state,
    };
    if (!open) appendRecord(paths.auditLogPath, attempt);
    hooks.afterAttemptRecorded?.();

    // The only step that abandons the run. If it throws, the state file still says "running".
    const next: RunState = { runId: state.runId, status: "abandoned", sessionId: state.sessionId, updated_at: now };
    hooks.beforeStateWrite?.();
    writeRunState(paths.statePath, next);
    hooks.afterStateWrite?.();

    appendRecord(paths.auditLogPath, { event: "completed", attempt_id: attempt.attempt_id, completed_at: now });
    return next;
  });
}

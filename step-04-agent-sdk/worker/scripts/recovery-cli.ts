// The human steps for an interrupted run. None of these calls the API, and none resumes or starts a run.
//   inspect: npm run recover:inspect -- --dir <batch folder>
//   decide:  npm run recover:decide -- --dir <batch folder> --proposal <proposal id> --decision approved|rejected --by <your name>
//   confirm: npm run recover:confirm -- --dir <batch folder> --run <run id> --updated <updated_at> --by <your name>
// The batch folder holds run-state.json, approvals.csv and recovery-log.jsonl. "--run" and "--updated"
// must be copied exactly from the inspect output, so a confirmation for an old run cannot apply to a new one.
import { join } from "node:path";
import { recordDecision } from "../src/approvals.ts";
import { inspectInterruptedRun, recoverInterruptedRun, type RecoveryPaths } from "../src/recovery.ts";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const dir = arg("dir");
const command = process.argv[2];
if (!dir || !["inspect", "decide", "confirm"].includes(command ?? "")) {
  console.error("usage: recovery-cli.ts inspect|decide|confirm --dir <batch folder> [...]");
  process.exit(2);
}

const paths: RecoveryPaths = {
  statePath: join(dir, "run-state.json"),
  approvalsPath: join(dir, "approvals.csv"),
  auditLogPath: join(dir, "recovery-log.jsonl"),
  lockPath: join(dir, "recovery.lock"),
};

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (command === "inspect") {
  const report = inspectInterruptedRun(paths);
  if (!report) {
    console.log("No interrupted run. Nothing to recover.");
    process.exit(0);
  }
  if (report.lockHeld) console.log(`WARNING: ${paths.lockPath} exists. Another recovery may be running. Confirm will refuse until it is gone.`);
  if (report.openAttempt) console.log("NOTE: an earlier recovery attempt for this run was recorded but did not finish. Confirm again to finish it.");
  console.log('Interrupted run (state is "running"). Nothing has been changed.');
  console.log(`run:        ${report.runId}`);
  console.log(`updated_at: ${report.updated_at}`);
  console.log(`session:    ${report.sessionId ?? "none (no resume is possible)"}`);
  console.log(`proposals written by this run: ${report.proposalsFromRun.length}`);
  for (const p of report.proposalsFromRun) console.log(`  ${p.invoice_no}  ${p.proposal_id}`);
  console.log(`undecided: ${report.undecided.length}${report.undecided.length > 0 ? " (recovery is refused until each is decided)" : ""}`);
  console.log("Next: decide each undecided proposal, then confirm with this run id and updated_at, and your name.");
  process.exit(0);
}

if (command === "decide") {
  const proposal = arg("proposal");
  const decision = arg("decision");
  const by = arg("by");
  if (!proposal || !by || (decision !== "approved" && decision !== "rejected")) {
    fail("decide needs --proposal, --decision approved|rejected and --by <your name>");
  }
  try {
    recordDecision(paths.approvalsPath, { proposal_id: proposal, decision, decided_by: by, recorded_at: new Date().toISOString() });
    console.log(`Recorded: ${proposal} ${decision} by ${by}. Nothing was paid or started.`);
  } catch (error) {
    fail(`Decision refused: ${(error as Error).message}`);
  }
  process.exit(0);
}

const run = arg("run");
const updated = arg("updated");
const by = arg("by");
if (!run || !updated || !by) fail("confirm needs --run, --updated and --by, copied from the inspect output");
try {
  const next = recoverInterruptedRun(paths, { runId: run, updated_at: updated, confirmed_by: by }, new Date().toISOString());
  console.log(`Recovered. Run ${next.runId} is now "${next.status}". The previous state is in recovery-log.jsonl.`);
  console.log("No run was started. Start a new run on purpose when you are ready.");
} catch (error) {
  fail(`Recovery refused: ${(error as Error).message}`);
}

// A child process for the concurrency test: one recovery attempt, then one line of output.
// Usage: node --import tsx recover-once.ts <batch dir> <run id> <updated_at> <name>
import { join } from "node:path";
import { recoverInterruptedRun } from "../../src/recovery.ts";

const [dir, runId, updatedAt, name] = process.argv.slice(2);
if (!dir || !runId || !updatedAt || !name) {
  console.log("REFUSED usage");
  process.exit(2);
}
const paths = {
  statePath: join(dir, "run-state.json"),
  approvalsPath: join(dir, "approvals.csv"),
  auditLogPath: join(dir, "recovery-log.jsonl"),
  lockPath: join(dir, "recovery.lock"),
};
try {
  recoverInterruptedRun(paths, { runId, updated_at: updatedAt, confirmed_by: name }, "2026-12-31T13:00:00Z");
  console.log("RECOVERED");
} catch (error) {
  console.log(`REFUSED ${(error as Error).message}`);
}

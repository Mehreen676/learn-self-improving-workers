// The real SDK run for one company. It calls the Anthropic API and spends money, so it refuses to start
// unless ANTHROPIC_API_KEY, run-limits.json and the connector environment are all set.
//   collect: npm run sdk:collect -- --company karachi-foods --dir <batch folder>
//            (reads the batch through the connector; writes batch.json; proposes nothing)
//   propose: npm run sdk:propose -- --dir <batch folder>
//            (the gated run: proposals for full matches, then a pause for a person)
//   resume:  npm run sdk:resume -- --dir <batch folder>
//            (after every proposal has a decision: npm run recover:decide -- --dir <folder> --proposal <id> --decision approved|rejected --by <name>)
// A run that did not finish with a successful SDK result prints INCOMPLETE and exits with code 1. Its state
// stays "running", so a person inspects and recovers it (npm run recover:inspect / recover:confirm).
import { parseArgs } from "node:util";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadApEnv } from "../src/env.ts";
import { LimitsMissingError, loadProductionLimits, type RunLimits } from "../src/limits.ts";
import { fetchServiceToken, parseCompanyArg } from "../src/service-identity.ts";
import { batchFromFacts, collectFacts } from "../src/sdk-collect.ts";
import { resumeRun, startRun, RunRefused, type RunResult, type RunSettings } from "../src/sdk-runner.ts";
import { rejectedProposalsFor } from "../src/approvals.ts";
import { resolveHandover, type ProcessedInvoice } from "../src/acceptance.ts";
import { SdkRecorder } from "../src/sdk-trace.ts";
import { join as joinPath } from "node:path";

const { values, positionals } = parseArgs({
  options: { company: { type: "string" }, dir: { type: "string" }, proposal: { type: "string" } },
  allowPositionals: true,
});
const command = positionals[0];
const dir = values.dir;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!dir || (command !== "collect" && command !== "propose" && command !== "resume")) {
  console.error("usage: sdk-triage.ts collect --company <slug> --dir <folder> | propose --dir <folder> | resume --dir <folder>");
  process.exit(2);
}
const batchDir: string = dir;
mkdirSync(batchDir, { recursive: true });

// Refuse before any call: the key, the limits and the connector environment.
if (!process.env.ANTHROPIC_API_KEY) fail("ANTHROPIC_API_KEY is not set. No API call was made.");
let limits: RunLimits;
try {
  limits = loadProductionLimits();
} catch (error) {
  if (error instanceof LimitsMissingError) fail(`${error.message}\nNo API call was made.`);
  throw error;
}

const paths = {
  approvalsPath: join(batchDir, "approvals.csv"),
  statePath: join(dir, "run-state.json"),
  batchPath: join(dir, "batch.json"),
};
const now = () => new Date().toISOString();

async function connectorAccess(company: string): Promise<{ connectorUrl: string; connectorToken: string }> {
  const ap = loadApEnv(process.env, parseCompanyArg(["--company", company]));
  const token = await fetchServiceToken({ tokenUrl: ap.tokenUrl, resource: ap.connectorUrl, credentials: ap.credentials });
  // The token is used in memory only. It is never printed or written to a file.
  return { connectorUrl: ap.connectorUrl, connectorToken: token.accessToken };
}

function readBatch(): { company: string; expected: string[]; processed: ProcessedInvoice[] } {
  if (!existsSync(paths.batchPath)) fail("no batch.json in this folder. Run collect first.");
  return JSON.parse(readFileSync(paths.batchPath, "utf8"));
}

// Prints the outcome of a propose or resume run. Returns true when the run is incomplete.
function printResult(result: RunResult): boolean {
  if (result.kind === "paused") {
    console.log("PAUSED: proposals are waiting for a person's decision. Nothing was paid.");
    for (const p of result.pending) console.log(`  ${p.proposal_id}  ${p.invoice_no}  "${p.reason}"`);
    console.log("Decide each with: npm run recover:decide -- --dir <folder> --proposal <id> --decision approved|rejected --by <name>");
    console.log("Then resume with: npm run sdk:resume -- --dir <folder>");
    return false;
  }
  if (result.kind === "incomplete") {
    console.log(`INCOMPLETE: ${result.reason}. No proposal was approved. Nothing was paid.`);
    console.log("The run stays recorded as running. Inspect it with: npm run recover:inspect -- --dir <folder>");
    console.log("Recover it, after a person has checked it, with: npm run recover:confirm -- --dir <folder> --run <run id> --updated <updated_at> --by <name>");
    return true;
  }
  console.log(`FINISHED: ${result.handover.length} invoice(s) handed over with their statuses. Nothing was paid.`);
  return false;
}

async function main(): Promise<void> {
  if (command === "collect") {
    if (!values.company) fail("collect needs --company <slug>");
    const company = values.company;
    const access = await connectorAccess(company);
    const collectRunId = `collect-${Date.now()}`;
    const recorder = new SdkRecorder(collectRunId);
    const collected = await collectFacts(
      { ...access, recorder, approvalsPath: paths.approvalsPath, runId: collectRunId, company, maxTurns: limits.maxTurns, maxBudgetUsd: limits.costCapUsd, now },
      "Read the open invoices for this company: call list_open_invoices, then get_invoice for each invoice_ref, then get_purchase_order and get_goods_receipt for each po_id. Reply with one short sentence. Do not propose anything.",
    );
    console.log(`Trace: ${recorder.write(joinPath(batchDir, "traces"))}`);
    if (collected.facts.listed === null) fail("the invoice list was not read. No batch was written.");
    const batch = batchFromFacts(collected.facts, collected.outcome);
    // run_outcome records how the SDK run ended; an incomplete run is never recorded as completed.
    writeFileSync(paths.batchPath, JSON.stringify({ company, collected_at: now(), run_outcome: collected.outcome, ...batch }, null, 2) + "\n");
    const counts = new Map<string, number>();
    for (const row of batch.processed) counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
    console.log(`Batch written: ${batch.expected.length} invoice(s). Statuses: ${[...counts].map(([s, n]) => `${s} ${n}`).join(", ")}.`);
    if (collected.outcome.kind === "incomplete") {
      console.log(`INCOMPLETE: ${collected.outcome.reason}. Every invoice in this batch is needs_person. No proposal can be made from it.`);
      process.exit(1);
    }
    return;
  }

  const batch = readBatch();
  const access = await connectorAccess(batch.company);
  const runIdForRun = `${command}-${Date.now()}`;
  const recorder = new SdkRecorder(runIdForRun);
  const finishTrace = () => console.log(`Trace: ${recorder.write(joinPath(batchDir, "traces"))}`);
  // Only rows that resolve to "match" are offered for proposal, and a person's rejection removes an invoice from
  // the list, using the same rejection lookup as the runner. The gate stays the final authority.
  const rejected = rejectedProposalsFor(paths.approvalsPath, batch.company);
  const matchRefs = resolveHandover(batch.expected, batch.processed, rejected).rows
    .filter((row) => row.status === "match")
    .map((row) => row.invoice_no);
  const settings: RunSettings = {
    ...paths,
    runId: runIdForRun,
    recorder,
    company: batch.company,
    connectorUrl: access.connectorUrl,
    connectorToken: access.connectorToken,
    expected: batch.expected,
    processed: batch.processed,
    maxTurns: limits.maxTurns,
    maxBudgetUsd: limits.costCapUsd,
    now,
  };
  try {
    let incomplete: boolean;
    if (command === "propose") {
      const prompt = `Propose for payment only these invoices, one propose_ready_to_pay call each, with a short reason: ${matchRefs.join(", ") || "none"}. Do not propose any other invoice.`;
      incomplete = printResult(await startRun(settings, prompt));
    } else {
      incomplete = printResult(await resumeRun(settings, "A person has decided the pending proposals. Continue, and do not propose anything new."));
    }
    finishTrace();
    if (incomplete) process.exit(1);
  } catch (error) {
    if (error instanceof RunRefused) fail(`Refused: ${error.message}`);
    throw error;
  }
}

main().catch((error: unknown) => {
  // Print the message only. Errors from the SDK or the connector never include the token by design.
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

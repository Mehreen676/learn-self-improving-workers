import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RunTrace, traceFileOf, traceRun, type SpanRecord } from "./trace.ts";
import { RunBudget } from "./budget.ts";
import { LimitsMissingError, backoffWaitMs, estimateCallUsd, loadProductionLimits } from "./limits.ts";
import { PRICE_TOLERANCE_PKR, STATUS_LABELS } from "./match.ts";
import { finalResults } from "./outcome.ts";
import { anthropicClient } from "./model.ts";
import { runLoop } from "./loop.ts";
import { connectorServer } from "./mcp-connector.ts";
import { fetchServiceToken, parseCompanyArg, type ServiceCompany } from "./service-identity.ts";
import { loadApEnv, type ApEnvironment } from "./env.ts";
import { emptyFacts } from "./tools.ts";

// The model only collects facts, by calling the connector's four read-only tools. Code makes every decision.
// The model never sees the company, the token or the connector's internals: the connector's token
// fixes the company, and the prompt names no company.
const SYSTEM = [
  "You collect facts for an accounts payable triage. Do not decide whether any invoice matches.",
  "First call list_open_invoices. Then call get_invoice for every invoice, using its invoice_ref.",
  "Then call get_purchase_order and get_goods_receipt for the po_id of every invoice.",
  "When every invoice has its facts, reply with one short sentence.",
].join(" ");

// One trace file per run, written to traces/ (git-ignored by worker/.gitignore).
function writeTraceFile(slug: ServiceCompany, spans: SpanRecord[]): void {
  const tracesDir = fileURLToPath(new URL("../traces", import.meta.url));
  mkdirSync(tracesDir, { recursive: true });
  const tracePath = join(tracesDir, `${slug}-${Date.now()}.json`);
  writeFileSync(tracePath, JSON.stringify(traceFileOf(spans), null, 2), "utf8");
  console.log(`Trace: ${tracePath}`);
  console.log(`View it: npm run trace:view -- ${tracePath}`);
}

function usage(): never {
  console.error("Usage: npm run triage -- --company karachi-foods   (or lahore-traders)");
  process.exit(2);
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { company: { type: "string" } } });
  let company: ServiceCompany;
  try {
    company = parseCompanyArg(values.company === undefined ? [] : ["--company", values.company]);
  } catch {
    usage();
  }

  // Refuse first: no production limit may be defaulted.
  let limits;
  try {
    limits = loadProductionLimits();
  } catch (error) {
    if (error instanceof LimitsMissingError) {
      console.error(error.message);
      console.error("Set every value in run-limits.json (see src/limits.ts). Test values are never used here.");
      process.exit(1);
    }
    throw error;
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set. Copy .env.example to .env and paste your key there. No API call was made.");
    process.exit(1);
  }

  // The connector variables are checked before any call. Missing or placeholder values stop the run.
  let ap: ApEnvironment;
  try {
    ap = loadApEnv(process.env, company);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The connector environment is invalid.");
    console.error("No API call was made.");
    process.exit(1);
  }

  // One token for this company only. The token is never printed, logged or put in a trace.
  const token = await fetchServiceToken({ tokenUrl: ap.tokenUrl, resource: ap.connectorUrl, credentials: ap.credentials });
  const server = connectorServer({ url: ap.connectorUrl, accessToken: token.accessToken });

  const facts = emptyFacts();
  const budget = new RunBudget({
    maxTurns: limits.maxTurns,
    costCapUsd: limits.costCapUsd,
    runTimeMs: limits.runTimeSeconds * 1000,
    requestDeadlineMs: limits.requestDeadlineSeconds * 1000,
  });
  // The trace is finished and written even if the run throws; the original error still propagates.
  const trace = new RunTrace(company);
  const run = await traceRun(
    trace,
    () =>
      runLoop({
        client: anthropicClient(),
        server,
        facts,
        trace,
        system: SYSTEM,
        userPrompt: "Collect the facts for this run's invoices.",
        budget,
        retry: {
          maxAttempts: limits.retryMaxAttempts,
          // Exponential, no jitter (Decision 30, approved). The base comes from the limits file.
          waitMs: (attempt) => backoffWaitMs(limits, attempt),
        },
        // Pricing-ceiling-v1: the most one call can cost, from the verified prices in pricing.ts.
        estimateNextCallUsd: () => estimateCallUsd(limits),
        // The input ceiling, enforced in bytes before each request is sent.
        maxInputBytes: limits.maxInputTokensPerCall,
        sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      }),
    (result) => ({ stopReason: result.status, turns: result.turns, costUsd: result.costUsd }),
    // The run threw before it returned: record what the budget had counted so far.
    () => ({ stopReason: "unhandled_error", turns: budget.turns, costUsd: budget.spentUsdSoFar }),
    (spans) => writeTraceFile(company, spans),
  );

  console.log(
    `Run: ${run.status}${run.reason ? ` (${run.reason})` : ""}. Turns: ${run.turns}. Cost: USD ${run.costUsd.toFixed(6)}. Still reserved (failed attempts): USD ${run.reservedUsd.toFixed(6)}.`,
  );
  console.log(`Request ids: ${run.requestIds.length ? run.requestIds.join(", ") : "none"}`);
  if (facts.listed === null) console.log("The invoice list was not read. Nothing was decided.");
  if (run.listGuard) console.log("The invoice list failed three times in a row. The batch was stopped.");

  const results = finalResults(run, facts, new Set(run.blockedPos), new Set(run.blockedRefs));
  console.log(`\nTriage for ${company} (price tolerance PKR ${PRICE_TOLERANCE_PKR} on the final total):`);
  for (const r of results) {
    console.log(`${r.invoice_no}  ${r.supplier_id}  PKR ${r.total}  ${r.po_id}  ${STATUS_LABELS[r.status]}`);
    for (const reason of r.reasons) console.log(`    - ${reason}`);
    for (const line of r.line_differences) {
      if (line.difference !== 0) {
        console.log(`    line ${line.item}: rate ${line.invoice_rate} vs PO ${line.po_rate} on ${line.invoiced_qty}, difference PKR ${line.difference} (shown, not judged)`);
      }
    }
  }
  for (const [ref, credits] of facts.credits) {
    const invoiceNo = facts.listed?.find((invoice) => invoice.invoice_ref === ref)?.invoice_no ?? ref;
    for (const credit of credits) {
      console.log(
        `CREDIT ${credit.credit_no} against ${invoiceNo}: PKR ${credit.credit_value} (${credit.credit_status}). Awaiting human verification; not applied (Decision 6).`,
      );
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

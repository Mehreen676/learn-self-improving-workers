import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RunTrace, traceFileOf, traceRun, type SpanRecord } from "./trace.ts";
import { loadCompany } from "./data.ts";
import { RunBudget } from "./budget.ts";
import { LimitsMissingError, loadProductionLimits } from "./limits.ts";
import { PRICE_TOLERANCE_PKR, STATUS_LABELS } from "./match.ts";
import { finalResults } from "./outcome.ts";
import { anthropicClient } from "./model.ts";
import { runLoop } from "./loop.ts";
import { CompanySlug } from "./schemas.ts";
import { TOOL_DEFINITIONS, createToolRunner, emptyFacts } from "./tools.ts";

// The model only collects facts with the tools. Code makes every decision.
const SYSTEM = [
  "You collect facts for an accounts payable triage. Do not decide whether any invoice matches.",
  "First call list_open_invoices. Then call get_purchase_order and get_goods_receipt for the po_id of every invoice.",
  "When every invoice has its facts, reply with one short sentence.",
].join(" ");

// One trace file per run, written to traces/ (git-ignored by worker/.gitignore).
function writeTraceFile(slug: string, spans: SpanRecord[]): void {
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
  const parsed = CompanySlug.safeParse(values.company);
  if (!parsed.success) usage();
  const slug = parsed.data;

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

  const company = loadCompany(slug);
  const facts = emptyFacts();
  const budget = new RunBudget({
    maxTurns: limits.maxTurns,
    costCapUsd: limits.costCapUsd,
    runTimeMs: limits.runTimeSeconds * 1000,
    requestDeadlineMs: limits.requestDeadlineSeconds * 1000,
  });
  // The trace is finished and written even if the run throws; the original error still propagates.
  const trace = new RunTrace(slug);
  const run = await traceRun(
    trace,
    () =>
      runLoop({
        client: anthropicClient(),
        tools: TOOL_DEFINITIONS,
        run: createToolRunner(company, facts),
        facts,
        trace,
        system: SYSTEM,
        userPrompt: `Collect the facts for company ${slug}.`,
        budget,
        retry: {
          maxAttempts: limits.retryMaxAttempts,
          // Unreachable: loadProductionLimits refuses while no backoff policy is approved (Decision 30).
          waitMs: () => {
            throw new Error("no backoff policy is implemented");
          },
        },
        // Unreachable while no estimation method is implemented: loadProductionLimits refuses first.
        estimateNextCallUsd: () => {
          throw new Error("the cost estimation method is not implemented");
        },
        sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      }),
    (result) => ({ stopReason: result.status, turns: result.turns, costUsd: result.costUsd }),
    // The run threw before it returned: record what the budget had counted so far.
    () => ({ stopReason: "unhandled_error", turns: budget.turns, costUsd: budget.spentUsdSoFar }),
    (spans) => writeTraceFile(slug, spans),
  );

  console.log(
    `Run: ${run.status}${run.reason ? ` (${run.reason})` : ""}. Turns: ${run.turns}. Cost: USD ${run.costUsd.toFixed(6)}. Still reserved (failed attempts): USD ${run.reservedUsd.toFixed(6)}.`,
  );
  console.log(`Request ids: ${run.requestIds.length ? run.requestIds.join(", ") : "none"}`);
  if (facts.invoices === null) console.log("The invoice list was not read. Nothing was decided.");

  if (run.listGuard) console.log("The invoice list failed three times in a row. The batch was stopped.");
  const results = finalResults(run, facts, new Set(run.blockedPos));
  console.log(`\nTriage for ${slug} (price tolerance PKR ${PRICE_TOLERANCE_PKR} on the final total):`);
  for (const r of results) {
    console.log(`${r.invoice_no}  ${r.supplier_id}  PKR ${r.total}  ${r.po_id}  ${STATUS_LABELS[r.status]}`);
    for (const reason of r.reasons) console.log(`    - ${reason}`);
    for (const line of r.line_differences) {
      if (line.difference !== 0) {
        console.log(`    line ${line.item}: rate ${line.invoice_rate} vs PO ${line.po_rate} on ${line.invoiced_qty}, difference PKR ${line.difference} (shown, not judged)`);
      }
    }
  }
  for (const credit of company.credits) {
    console.log(
      `CREDIT ${credit.credit_no} against ${credit.against_invoice}: PKR ${credit.credit_value}. Awaiting human verification; not applied (Decision 6).`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

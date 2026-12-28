import { parseArgs } from "node:util";
import { loadCompany } from "./data.ts";
import { matchInvoices, PRICE_TOLERANCE_PKR, STATUS_LABELS } from "./match.ts";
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

function usage(): never {
  console.error("Usage: npm run triage -- --company karachi-foods   (or lahore-traders)");
  process.exit(2);
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { company: { type: "string" } } });
  const parsed = CompanySlug.safeParse(values.company);
  if (!parsed.success) usage();
  const slug = parsed.data;

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set. Copy .env.example to .env and paste your key there. No API call was made.");
    process.exit(1);
  }

  const company = loadCompany(slug);
  const facts = emptyFacts();
  const loop = await runLoop({
    client: anthropicClient(),
    tools: TOOL_DEFINITIONS,
    run: createToolRunner(company, facts),
    system: SYSTEM,
    userPrompt: `Collect the facts for company ${slug}.`,
  });

  console.log(
    `Loop: ${loop.outcome}${loop.outcome === "stopped" ? ` (${loop.reason})` : ""}, ${loop.turns} turn(s).`,
  );
  if (facts.invoices === null) console.log("The invoice list was not read. Nothing was decided.");

  const results = matchInvoices(facts);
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

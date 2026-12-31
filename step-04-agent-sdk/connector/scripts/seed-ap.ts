// Loads the approved AP seed for Karachi Foods and Lahore Traders (Step 03).
// Usage: npm run seed:ap -- --company karachi-foods | --company lahore-traders | --all
// Needs AP_SEED_DATABASE_URL in .env (see .env.example) and a confirmed entry in config/org-map.json.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { SEED_COMPANIES, loadApSeed, seedDatabaseFromEnv, type SeedCompany } from "../src/ap/seed-loader";

function usage(): never {
  console.error("Usage: npm run seed:ap -- --company karachi-foods   (or lahore-traders, or --all)");
  process.exit(2);
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { company: { type: "string" }, all: { type: "boolean" } } });
  let targets: SeedCompany[];
  if (values.all === true && values.company === undefined) targets = [...SEED_COMPANIES];
  else if (values.company !== undefined && values.all !== true && (SEED_COMPANIES as readonly string[]).includes(values.company)) {
    targets = [values.company as SeedCompany];
  } else usage();

  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const orgMapPath = join(root, "config", "org-map.json");
  const seedDir = join(root, "test", "fixtures", "seed");
  const orgMap = JSON.parse(readFileSync(orgMapPath, "utf8")) as unknown;

  let db;
  try {
    db = seedDatabaseFromEnv(process.env as Record<string, string | undefined>);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The seed database is not configured.");
    process.exit(1);
  }

  const loaded: SeedCompany[] = [];
  for (const company of targets) {
    try {
      const result = await loadApSeed({ db, company, orgMap, seedDir });
      loaded.push(company);
      console.log(
        `${company}: suppliers ${result.suppliers}, purchase orders ${result.purchaseOrders}, goods receipts ${result.goodsReceipts}, invoices ${result.invoices}, credits ${result.credits}, duplicate candidates ${result.duplicateCandidates}.`,
      );
    } catch (error) {
      console.error(`${company}: not loaded. ${error instanceof Error ? error.message : "The import failed."}`);
      if (loaded.length > 0) console.error(`Committed before this failure: ${loaded.join(", ")}. Each company loads in its own transaction.`);
      process.exit(1);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

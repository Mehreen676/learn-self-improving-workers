/**
 * AP seed loader (Step 03). Loads the approved synthetic seed for Karachi Foods and Lahore Traders
 * through the trusted import. Every check runs before any database write: the organisation ID must
 * be confirmed in config/org-map.json, the seed files must parse, and the database URL must be set.
 * A company loads in one transaction (trustedImport), so a failure rolls that company back. Each
 * company is its own transaction, so a run that fails on the second company keeps the first one.
 * Error messages never carry a connection string, a password or a row.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { neonExecutor } from "../db/neon";
import { apDbOver } from "./production-db";
import type { ApDb } from "./db";
import { trustedImport, type ImportResult } from "./import";
import { confirmedOrgId } from "./org-map";
import { SeedBundle } from "./schema";

export const SEED_COMPANIES = ["karachi-foods", "lahore-traders"] as const;
export type SeedCompany = (typeof SEED_COMPANIES)[number];

// The approved currency of the seed (Karachi Foods and Lahore Traders trade in PKR).
export const SEED_CURRENCY = "PKR";

// A label for the audit row, not a credential. The loader is an operator tool, not a machine client.
export const SEED_CLIENT_LABEL = "ap-seed-loader";

/** Reads one company's five seed files from the approved fixture folder, and checks them with the import schema. */
export function readSeedBundle(seedDir: string, company: SeedCompany): SeedBundle {
  const read = (name: string) => JSON.parse(readFileSync(join(seedDir, company, `${name}.json`), "utf8")) as unknown;
  return SeedBundle.parse({
    suppliers: read("suppliers"),
    purchaseOrders: read("purchase-orders"),
    goodsReceipts: read("goods-receipts"),
    invoices: read("invoices"),
    credits: read("credit-notes"),
  });
}

/**
 * Loads one company. Refuses first if its organisation ID is not confirmed, or if its seed is
 * unreadable. Refuses a company that is already loaded. Otherwise imports it in one transaction.
 */
export async function loadApSeed(options: {
  db: ApDb;
  company: SeedCompany;
  orgMap: unknown;
  seedDir: string;
}): Promise<ImportResult> {
  const orgId = confirmedOrgId(options.orgMap, options.company);
  const seed = readSeedBundle(options.seedDir, options.company);

  const existing = await options.db.withTenant(orgId, (tx) =>
    tx.query<{ n: string }>("SELECT count(*)::text AS n FROM ap_imports WHERE org_id = $1", [orgId]),
  );
  if (Number(existing[0]?.n ?? 0) > 0) {
    throw new Error(`${options.company} is already loaded. A second import is refused; nothing was changed.`);
  }

  return trustedImport(options.db, {
    orgId,
    importId: `seed-${options.company}`,
    sourceLabel: `synthetic seed: ${options.company}`,
    clientId: SEED_CLIENT_LABEL,
    config: { currency_code: SEED_CURRENCY },
    seed,
  });
}

/**
 * The database for the loader, from AP_SEED_DATABASE_URL: a local or approved PostgreSQL URL, used as
 * the connector role. Refused when unset, when still a placeholder, or when not PostgreSQL. The value
 * is never shown in a message.
 */
export function seedDatabaseFromEnv(env: Record<string, string | undefined>): ApDb {
  const value = (env.AP_SEED_DATABASE_URL ?? "").trim();
  if (value === "") throw new Error("AP_SEED_DATABASE_URL is not set (see .env.example). Nothing was loaded.");
  if (/^replace-/i.test(value)) throw new Error("AP_SEED_DATABASE_URL is still a placeholder. Nothing was loaded.");
  if (!/^postgres(ql)?:\/\//i.test(value)) {
    throw new Error("AP_SEED_DATABASE_URL is not a PostgreSQL connection string. Nothing was loaded.");
  }
  return apDbOver(neonExecutor(value));
}

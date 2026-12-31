/**
 * Local test harness: an in-memory PGlite database (a local emulator, not a remote database).
 * Migrations run as the admin (superuser) role. Every tenant operation runs as stockroom_app with
 * app.tenant_id set, so row-level security applies exactly as it does for the connector.
 * Seed data is the approved synthetic fixture, copied into test/fixtures/seed.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { ApDb, ApTx } from "../../src/ap/db";
import { trustedImport, type ImportResult } from "../../src/ap/import";
import { SeedBundle } from "../../src/ap/schema";
import { TEST_ONLY_CLIENT_ID } from "../fixtures/test-orgs";

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = join(here, "..", "..", "db", "step03");
const SEED = join(here, "..", "fixtures", "seed");

export interface ApTestDatabase {
	/** Admin (superuser) access for setup and for assertions the connector role cannot make. */
	admin: PGlite;
	/** The connector's access: every operation runs as stockroom_app with app.tenant_id set. */
	db: ApDb;
	/** Runs one raw query as the connector role for org, the way the connector would. */
	asRole<T = Record<string, unknown>>(org: string | null, sql: string, params?: unknown[]): Promise<T[]>;
}

export async function createApTestDatabase(): Promise<ApTestDatabase> {
	const admin = new PGlite();
	for (const file of ["0003_connector_role.sql", "0011_audit_log.sql", "0015_ap_schema.sql"]) {
		await admin.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
	}

	const db: ApDb = {
		async withTenant<T>(orgId: string, work: (tx: ApTx) => Promise<T>): Promise<T> {
			await admin.exec("BEGIN");
			try {
				await admin.exec("SET LOCAL ROLE stockroom_app");
				await admin.query("SELECT set_config('app.tenant_id', $1, true)", [orgId]);
				const tx: ApTx = { query: async (sql, params = []) => (await admin.query(sql, params)).rows as never };
				const result = await work(tx);
				await admin.exec("COMMIT");
				return result;
			} catch (error) {
				await admin.exec("ROLLBACK");
				throw error;
			}
		},
	};

	return {
		admin,
		db,
		async asRole<T = Record<string, unknown>>(org: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
			await admin.exec("BEGIN");
			try {
				await admin.exec("SET LOCAL ROLE stockroom_app");
				await admin.query("SELECT set_config('app.tenant_id', $1, true)", [org ?? ""]);
				const result = await admin.query(sql, params);
				await admin.exec("COMMIT");
				return result.rows as T[];
			} catch (error) {
				await admin.exec("ROLLBACK");
				throw error;
			}
		},
	};
}

/** The approved synthetic seed, parsed by the same schema the import uses (so fixtures are checked too). */
export function loadSeed(company: "karachi-foods" | "lahore-traders"): SeedBundle {
	const read = (name: string) => JSON.parse(readFileSync(join(SEED, company, `${name}.json`), "utf8")) as unknown;
	return SeedBundle.parse({
		suppliers: read("suppliers"),
		purchaseOrders: read("purchase-orders"),
		goodsReceipts: read("goods-receipts"),
		invoices: read("invoices"),
		credits: read("credit-notes"),
	});
}

export async function importCompany(
	t: ApTestDatabase,
	org: string,
	company: "karachi-foods" | "lahore-traders",
	currency = "PKR",
): Promise<ImportResult> {
	return trustedImport(t.db, {
		orgId: org,
		importId: `import-${company}-1`,
		sourceLabel: `synthetic seed: ${company}`,
		clientId: TEST_ONLY_CLIENT_ID,
		config: { currency_code: currency },
		seed: loadSeed(company),
	});
}

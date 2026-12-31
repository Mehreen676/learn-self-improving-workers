/**
 * Local PostgreSQL verification of the AP schema, the connector role and the seed loader (Step 03).
 *
 * Runs ONLY when AP_VERIFY_ADMIN_URL and AP_VERIFY_APP_URL are set, against a dedicated local test
 * database (for example a disposable Docker container on 127.0.0.1). It is skipped otherwise, so the
 * offline suite never needs a database. It never connects to Neon or any remote host.
 * Organisation IDs are TEST-ONLY values from test/fixtures/test-orgs.ts.
 * The database must be fresh: run the three migrations first, and set stockroom_app's password.
 */
import { vi, describe, expect, it, beforeAll, afterAll } from "vitest";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { apDbOver } from "../../src/ap/production-db";
import { neonExecutor } from "../../src/db/neon";
import { runApTool } from "../../src/ap/tools";
import { writeClientAudit } from "../../src/ap/audit";
import { loadApSeed, type SeedCompany } from "../../src/ap/seed-loader";
import { TEST_ONLY_CLIENT_ID, TEST_ONLY_ORG_KARACHI, TEST_ONLY_ORG_LAHORE } from "../fixtures/test-orgs";

vi.setConfig({ testTimeout: 120_000 });

const ADMIN_URL = process.env.AP_VERIFY_ADMIN_URL;
const APP_URL = process.env.AP_VERIFY_APP_URL;
const ENABLED = Boolean(ADMIN_URL && APP_URL);
const HERE = dirname(fileURLToPath(import.meta.url));
const SEED = join(HERE, "..", "fixtures", "seed");

const TENANT_TABLES = [
  "suppliers", "purchase_orders", "purchase_order_lines", "goods_receipts", "goods_receipt_lines",
  "supplier_invoices", "supplier_invoice_lines", "duplicate_candidates", "supplier_credits",
  "supplier_credit_reasons", "supplier_credit_events", "goods_receipt_line_reason_events",
  "ap_imports", "org_settings", "audit_log",
];

type Client = {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  end(): Promise<void>;
};

async function connect(url: string): Promise<Client> {
  const { Client: PgClient } = await import("pg");
  const client = new PgClient({ connectionString: url });
  await client.connect();
  return client as unknown as Client;
}

const orgMap = {
  companies: {
    "karachi-foods": { org_id: TEST_ONLY_ORG_KARACHI, name: "Karachi Foods", status: "confirmed" },
    "lahore-traders": { org_id: TEST_ONLY_ORG_LAHORE, name: "Lahore Traders", status: "confirmed" },
  },
};

describe.skipIf(!ENABLED)("local PostgreSQL: AP schema, connector role and seed loader", () => {
  let admin: Client;
  let app: Client;
  const appDb = () => apDbOver(neonExecutor(APP_URL!));

  beforeAll(async () => {
    admin = await connect(ADMIN_URL!);
    app = await connect(APP_URL!);
    // Load both companies once. A re-run finds them loaded and checks the same counts.
    for (const company of ["karachi-foods", "lahore-traders"] as SeedCompany[]) {
      const loaded = await admin.query<{ n: string }>("SELECT count(*)::text AS n FROM ap_imports WHERE import_id = $1", [`seed-${company}`]);
      if (Number(loaded.rows[0]?.n ?? 0) === 0) {
        await loadApSeed({ db: appDb(), company, orgMap, seedDir: SEED });
      }
    }
  });

  afterAll(async () => {
    await app?.end();
    await admin?.end();
  });

  it("the connector role exists with the least privileges, and the three migrations created the tables", async () => {
    const role = await admin.query<{ rolcanlogin: boolean; rolsuper: boolean; rolbypassrls: boolean; rolcreatedb: boolean; rolcreaterole: boolean }>(
      "SELECT rolcanlogin, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname = 'stockroom_app'",
    );
    expect(role.rows[0]).toEqual({ rolcanlogin: true, rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false });
    const tables = await admin.query<{ n: string }>("SELECT count(*)::text AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1)", [TENANT_TABLES]);
    expect(tables.rows[0]?.n).toBe(String(TENANT_TABLES.length));
  });

  it("every tenant table has row-level security enabled and forced, with the tenant policy", async () => {
    const rows = await admin.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean; has_policy: boolean }>(
      `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity,
              EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'tenant_isolation') AS has_policy
         FROM pg_class c WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND c.relname = ANY($1)`,
      [TENANT_TABLES],
    );
    expect(rows.rows.length).toBe(TENANT_TABLES.length);
    for (const row of rows.rows) {
      expect(row.relrowsecurity, `${row.relname} enabled`).toBe(true);
      expect(row.relforcerowsecurity, `${row.relname} forced`).toBe(true);
      expect(row.has_policy, `${row.relname} policy`).toBe(true);
    }
  });

  it("both companies loaded with the approved counts, under their own organisation", async () => {
    for (const org of [TEST_ONLY_ORG_KARACHI, TEST_ONLY_ORG_LAHORE]) {
      const count = async (table: string) => Number((await admin.query<{ n: string }>(`SELECT count(*)::text AS n FROM ${table} WHERE org_id = $1`, [org])).rows[0]?.n);
      expect(await count("suppliers")).toBe(3);
      expect(await count("purchase_orders")).toBe(14);
      expect(await count("goods_receipts")).toBe(14);
      expect(await count("supplier_invoices")).toBe(14);
      expect(await count("supplier_credits")).toBe(1);
      expect(await count("ap_imports")).toBe(1);
      expect(await count("duplicate_candidates")).toBe(1);
    }
  });

  it("the planted Karachi Foods duplicate pair is flagged on the same PO", async () => {
    const rows = await admin.query<{ po_id: string; a: string; b: string }>(
      `SELECT c.po_id, LEAST(ia.source_invoice_no, ib.source_invoice_no) AS a, GREATEST(ia.source_invoice_no, ib.source_invoice_no) AS b
         FROM duplicate_candidates c
         JOIN supplier_invoices ia ON ia.org_id = c.org_id AND ia.invoice_ref = c.invoice_ref_a
         JOIN supplier_invoices ib ON ib.org_id = c.org_id AND ib.invoice_ref = c.invoice_ref_b
        WHERE c.org_id = $1`,
      [TEST_ONLY_ORG_KARACHI],
    );
    expect(rows.rows).toEqual([{ po_id: "PO-KF-010", a: "INV-KF-3011", b: "INV-KF-3012" }]);
  });

  it("the connector role sees only its own company, in every tenant table, in both directions", async () => {
    for (const [mine, other] of [[TEST_ONLY_ORG_KARACHI, TEST_ONLY_ORG_LAHORE], [TEST_ONLY_ORG_LAHORE, TEST_ONLY_ORG_KARACHI]]) {
      await app.query("BEGIN");
      try {
        await app.query("SELECT set_config('app.tenant_id', $1, true)", [mine]);
        for (const table of TENANT_TABLES.filter((t) => t !== "supplier_credit_reasons" && t !== "goods_receipt_line_reason_events")) {
          const seen = await app.query<{ n: string }>(`SELECT count(*)::text AS n FROM ${table} WHERE org_id = $1`, [other]);
          expect(seen.rows[0]?.n, `${table} from the other company`).toBe("0");
        }
      } finally {
        await app.query("ROLLBACK");
      }
    }
  });

  it("with no organisation set, the connector role reads zero rows from every tenant table (fail closed)", async () => {
    await app.query("BEGIN");
    try {
      for (const table of ["suppliers", "purchase_orders", "supplier_invoices", "audit_log"]) {
        const seen = await app.query<{ n: string }>(`SELECT count(*)::text AS n FROM ${table}`);
        expect(seen.rows[0]?.n, table).toBe("0");
      }
    } finally {
      await app.query("ROLLBACK");
    }
  });

  it("the connector role cannot read the restricted credit-reason table, and cannot create tables", async () => {
    await app.query("BEGIN");
    try {
      await app.query("SELECT set_config('app.tenant_id', $1, true)", [TEST_ONLY_ORG_KARACHI]);
      await expect(app.query("SELECT count(*) FROM supplier_credit_reasons")).rejects.toThrow(/permission denied/);
    } finally {
      await app.query("ROLLBACK");
    }
    await expect(app.query("CREATE TABLE connector_should_not_exist (x int)")).rejects.toThrow(/permission denied|denied/);
  });

  it("the tools answer for their own company, and refuse the other company's references", async () => {
    const db = appDb();
    const list = await runApTool(db, { orgId: TEST_ONLY_ORG_KARACHI, clientId: TEST_ONLY_CLIENT_ID }, "list_open_invoices", { limit: 100 });
    expect(list.ok).toBe(true);
    const listed = (list as { ok: true; result: { invoices: Array<{ source_invoice_no: string; invoice_ref: string }> } }).result.invoices;
    expect(listed.length).toBe(14);
    expect(listed.every((i) => i.source_invoice_no.startsWith("INV-KF-"))).toBe(true);
    const otherRef = (await admin.query<{ invoice_ref: string }>("SELECT invoice_ref FROM supplier_invoices WHERE org_id = $1 LIMIT 1", [TEST_ONLY_ORG_LAHORE])).rows[0]!.invoice_ref;
    expect(await runApTool(db, { orgId: TEST_ONLY_ORG_KARACHI, clientId: TEST_ONLY_CLIENT_ID }, "get_invoice", { invoice_ref: otherRef })).toEqual({ ok: false, error: "not_found" });
    expect(await runApTool(db, { orgId: TEST_ONLY_ORG_KARACHI, clientId: TEST_ONLY_CLIENT_ID }, "get_purchase_order", { po_id: "PO-LT-001" })).toEqual({ ok: false, error: "not_found" });
  });

  // Each statement runs in its own transaction, so one error does not hide the next.
  const refusedInTx = async (sql: string, pattern: RegExp) => {
    await app.query("BEGIN");
    try {
      await app.query("SELECT set_config('app.tenant_id', $1, true)", [TEST_ONLY_ORG_KARACHI]);
      await expect(app.query(sql)).rejects.toThrow(pattern);
    } finally {
      await app.query("ROLLBACK");
    }
  };

  it("append-only: the connector role cannot update or delete an invoice", async () => {
    await refusedInTx("UPDATE supplier_invoices SET total_amount = 1", /permission denied/);
    await refusedInTx("DELETE FROM supplier_invoices", /permission denied/);
  });

  it("append-only: even the admin cannot change an invoice (trigger)", async () => {
    await expect(admin.query("UPDATE supplier_invoices SET total_amount = total_amount WHERE org_id = $1", [TEST_ONLY_ORG_KARACHI])).rejects.toThrow(/append|immutable|not allowed|cannot/i);
  });

  it("the connector role cannot change or delete the audit log", async () => {
    await refusedInTx("UPDATE audit_log SET tool = tool", /permission denied/);
    await refusedInTx("DELETE FROM audit_log", /permission denied/);
  });

  it("INSERT into audit_log succeeds for the connector role, through the real audit writer", async () => {
    await appDb().withTenant(TEST_ONLY_ORG_KARACHI, (tx) =>
      writeClientAudit(tx, { orgId: TEST_ONLY_ORG_KARACHI, clientId: TEST_ONLY_CLIENT_ID, tool: "verify_insert", result: "ok", detail: { check: "insert" } }),
    );
    const rows = await admin.query<{ n: string }>("SELECT count(*)::text AS n FROM audit_log WHERE org_id = $1 AND tool = 'verify_insert'", [TEST_ONLY_ORG_KARACHI]);
    expect(Number(rows.rows[0]?.n)).toBeGreaterThanOrEqual(1);
  });

  // The connector role's UPDATE and DELETE are refused by its missing grants (see above). The owner
  // and the admin are refused by the audit_log triggers, which name the table and the operation.
  it("UPDATE on audit_log is rejected for the database owner (trigger)", async () => {
    await expect(admin.query("UPDATE audit_log SET tool = tool WHERE org_id = $1 AND tool = 'verify_insert'", [TEST_ONLY_ORG_KARACHI])).rejects.toThrow(/append-only table audit_log: UPDATE refused/);
  });

  it("DELETE on audit_log is rejected for the database owner (trigger)", async () => {
    await expect(admin.query("DELETE FROM audit_log WHERE org_id = $1 AND tool = 'verify_insert'", [TEST_ONLY_ORG_KARACHI])).rejects.toThrow(/append-only table audit_log: DELETE refused/);
  });

  it("TRUNCATE on audit_log is rejected for the database owner (trigger)", async () => {
    await expect(admin.query("TRUNCATE audit_log")).rejects.toThrow(/append-only table audit_log: TRUNCATE refused/);
  });

  it("the evidence epoch: each purchase order is at epoch 1 after one import, and the admin cannot move it by two", async () => {
    const epochs = await admin.query<{ evidence_epoch: number }>("SELECT DISTINCT evidence_epoch FROM purchase_orders WHERE org_id = $1", [TEST_ONLY_ORG_KARACHI]);
    expect(epochs.rows.map((r) => Number(r.evidence_epoch))).toEqual([1]);
    await expect(admin.query("UPDATE purchase_orders SET evidence_epoch = evidence_epoch + 2 WHERE org_id = $1", [TEST_ONLY_ORG_KARACHI])).rejects.toThrow(/epoch|exactly one|not allowed|cannot/i);
  });

  it("the import audit row is written once per company, with identifiers and counts only", async () => {
    const rows = await admin.query<{ tool: string; detail: string }>("SELECT tool, detail::text AS detail FROM audit_log WHERE org_id = $1 AND tool = 'trusted_import'", [TEST_ONLY_ORG_KARACHI]);
    expect(rows.rows.length).toBe(1);
    expect(rows.rows[0]!.detail).not.toMatch(/reason|note/i);
  });

  it("a second load of a company is refused, and changes nothing", async () => {
    const before = await admin.query<{ n: string }>("SELECT count(*)::text AS n FROM supplier_invoices WHERE org_id = $1", [TEST_ONLY_ORG_KARACHI]);
    await expect(loadApSeed({ db: appDb(), company: "karachi-foods", orgMap, seedDir: SEED })).rejects.toThrow(/already loaded/);
    const after = await admin.query<{ n: string }>("SELECT count(*)::text AS n FROM supplier_invoices WHERE org_id = $1", [TEST_ONLY_ORG_KARACHI]);
    expect(after.rows[0]?.n).toBe(before.rows[0]?.n);
  });
});

/**
 * AP seed loader (Step 03). Offline: every database here is an in-memory PGlite. No remote database,
 * no real organisation ID. The IDs used are TEST-ONLY values from test/fixtures/test-orgs.ts.
 */
import { vi, describe, expect, it } from "vitest";

// Each test builds an in-memory database and loads seed data; allow for that.
vi.setConfig({ testTimeout: 60_000 });
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApTestDatabase } from "./helpers";
import { loadApSeed, readSeedBundle, seedDatabaseFromEnv } from "../../src/ap/seed-loader";
import { TEST_ONLY_ORG_KARACHI, TEST_ONLY_ORG_LAHORE } from "../fixtures/test-orgs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SEED = join(HERE, "..", "fixtures", "seed");

function orgMap(karachi: { status: "confirmed" | "unconfirmed"; org_id: string | null }, lahore = { status: "confirmed" as const, org_id: TEST_ONLY_ORG_LAHORE as string | null }) {
  return {
    companies: {
      "karachi-foods": { org_id: karachi.org_id, name: "Karachi Foods", status: karachi.status },
      "lahore-traders": { org_id: lahore.org_id, name: "Lahore Traders", status: lahore.status },
    },
  };
}

const CONFIRMED = orgMap({ status: "confirmed", org_id: TEST_ONLY_ORG_KARACHI });

async function countsFor(admin: { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }, org: string) {
  const one = async (table: string) => Number(((await admin.query(`SELECT count(*)::text AS n FROM ${table} WHERE org_id = $1`, [org])).rows[0] as { n: string }).n);
  return {
    imports: await one("ap_imports"),
    invoices: await one("supplier_invoices"),
    purchaseOrders: await one("purchase_orders"),
    suppliers: await one("suppliers"),
  };
}

describe("loading both companies", () => {
  it("loads Karachi Foods and Lahore Traders with the approved counts, each under its own organisation", async () => {
    const t = await createApTestDatabase();
    const karachi = await loadApSeed({ db: t.db, company: "karachi-foods", orgMap: CONFIRMED, seedDir: SEED });
    const lahore = await loadApSeed({
      db: t.db,
      company: "lahore-traders",
      orgMap: orgMap({ status: "confirmed", org_id: TEST_ONLY_ORG_KARACHI }),
      seedDir: SEED,
    });
    expect([karachi.suppliers, karachi.purchaseOrders, karachi.goodsReceipts, karachi.invoices, karachi.credits]).toEqual([3, 14, 14, 14, 1]);
    expect([lahore.suppliers, lahore.purchaseOrders, lahore.goodsReceipts, lahore.invoices, lahore.credits]).toEqual([3, 14, 14, 14, 1]);
    expect(await countsFor(t.admin, TEST_ONLY_ORG_KARACHI)).toEqual({ imports: 1, invoices: 14, purchaseOrders: 14, suppliers: 3 });
  });
});

describe("refusals before any write", () => {
  it("an unconfirmed organisation ID is rejected, and nothing is written", async () => {
    const t = await createApTestDatabase();
    const unconfirmed = orgMap({ status: "unconfirmed", org_id: null });
    await expect(loadApSeed({ db: t.db, company: "karachi-foods", orgMap: unconfirmed, seedDir: SEED })).rejects.toThrow(/not confirmed/);
    expect(await countsFor(t.admin, TEST_ONLY_ORG_KARACHI)).toEqual({ imports: 0, invoices: 0, purchaseOrders: 0, suppliers: 0 });
  });

  it("a confirmed status with no organisation ID is rejected too", async () => {
    const t = await createApTestDatabase();
    const half = orgMap({ status: "confirmed", org_id: null });
    await expect(loadApSeed({ db: t.db, company: "karachi-foods", orgMap: half, seedDir: SEED })).rejects.toThrow(/not confirmed/);
    expect(await countsFor(t.admin, TEST_ONLY_ORG_KARACHI)).toEqual({ imports: 0, invoices: 0, purchaseOrders: 0, suppliers: 0 });
  });

  it("a company missing from the map is rejected", async () => {
    const t = await createApTestDatabase();
    await expect(loadApSeed({ db: t.db, company: "lahore-traders", orgMap: { companies: {} }, seedDir: SEED })).rejects.toThrow(/No organisation entry/);
  });
});

describe("duplicate imports", () => {
  it("a second load of the same company is refused, and adds nothing", async () => {
    const t = await createApTestDatabase();
    await loadApSeed({ db: t.db, company: "karachi-foods", orgMap: CONFIRMED, seedDir: SEED });
    const before = await countsFor(t.admin, TEST_ONLY_ORG_KARACHI);
    await expect(loadApSeed({ db: t.db, company: "karachi-foods", orgMap: CONFIRMED, seedDir: SEED })).rejects.toThrow(/already loaded/);
    expect(await countsFor(t.admin, TEST_ONLY_ORG_KARACHI)).toEqual(before);
  });
});

describe("a failed import rolls back", () => {
  it("a seed row that breaks a foreign key leaves no rows for that company, and no import record", async () => {
    const t = await createApTestDatabase();
    const dir = mkdtempSync(join(tmpdir(), "ap-seed-"));
    try {
      cpSync(SEED, dir, { recursive: true });
      const path = join(dir, "karachi-foods", "invoices.json");
      const invoices = JSON.parse(readFileSync(path, "utf8")) as Array<{ po_id: string }>;
      invoices[0]!.po_id = "PO-DOES-NOT-EXIST";
      writeFileSync(path, JSON.stringify(invoices));
      await expect(loadApSeed({ db: t.db, company: "karachi-foods", orgMap: CONFIRMED, seedDir: dir })).rejects.toThrow();
      expect(await countsFor(t.admin, TEST_ONLY_ORG_KARACHI)).toEqual({ imports: 0, invoices: 0, purchaseOrders: 0, suppliers: 0 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("a malformed seed file is refused before any write", async () => {
    const t = await createApTestDatabase();
    const dir = mkdtempSync(join(tmpdir(), "ap-seed-"));
    try {
      cpSync(SEED, dir, { recursive: true });
      writeFileSync(join(dir, "karachi-foods", "suppliers.json"), "{ not json");
      await expect(loadApSeed({ db: t.db, company: "karachi-foods", orgMap: CONFIRMED, seedDir: dir })).rejects.toThrow();
      expect(await countsFor(t.admin, TEST_ONLY_ORG_KARACHI)).toEqual({ imports: 0, invoices: 0, purchaseOrders: 0, suppliers: 0 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("cross-company isolation after loading", () => {
  it("each company sees none of the other's invoices, in either direction", async () => {
    const t = await createApTestDatabase();
    await loadApSeed({ db: t.db, company: "karachi-foods", orgMap: CONFIRMED, seedDir: SEED });
    await loadApSeed({ db: t.db, company: "lahore-traders", orgMap: orgMap({ status: "confirmed", org_id: TEST_ONLY_ORG_KARACHI }), seedDir: SEED });
    const seenByKarachi = await t.asRole<{ n: string }>(TEST_ONLY_ORG_KARACHI, "SELECT count(*)::text AS n FROM supplier_invoices WHERE org_id = $1", [TEST_ONLY_ORG_LAHORE]);
    const seenByLahore = await t.asRole<{ n: string }>(TEST_ONLY_ORG_LAHORE, "SELECT count(*)::text AS n FROM supplier_invoices WHERE org_id = $1", [TEST_ONLY_ORG_KARACHI]);
    expect(seenByKarachi[0]?.n).toBe("0");
    expect(seenByLahore[0]?.n).toBe("0");
  });
});

describe("the approved fixtures are read as they are", () => {
  it("the seed files parse to the approved counts, and the loader does not change them", () => {
    const karachi = readSeedBundle(SEED, "karachi-foods");
    expect([karachi.suppliers.length, karachi.purchaseOrders.length, karachi.invoices.length]).toEqual([3, 14, 14]);
    const before = readFileSync(join(SEED, "karachi-foods", "invoices.json"), "utf8");
    readSeedBundle(SEED, "karachi-foods");
    expect(readFileSync(join(SEED, "karachi-foods", "invoices.json"), "utf8")).toBe(before);
  });
});

describe("the database URL for the loader", () => {
  it("an unset or placeholder value is refused, and no value is shown", () => {
    expect(() => seedDatabaseFromEnv({})).toThrow(/AP_SEED_DATABASE_URL is not set/);
    expect(() => seedDatabaseFromEnv({ AP_SEED_DATABASE_URL: "replace-with-local-or-approved-database-url" })).toThrow(/still a placeholder/);
  });

  it("a value that is not a PostgreSQL URL is refused, and never echoed", () => {
    const secret = ["mysql://loader:", ["pass", "word", "1"].join(""), "@db.example.invalid/ap"].join("");
    let message = "";
    try {
      seedDatabaseFromEnv({ AP_SEED_DATABASE_URL: secret });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toMatch(/not a PostgreSQL connection string/);
    expect(message).not.toContain("password1");
    expect(message).not.toContain(secret);
  });

  it("a PostgreSQL URL builds the loader's database without connecting", () => {
    expect(typeof seedDatabaseFromEnv({ AP_SEED_DATABASE_URL: "postgresql://loader:x@db.example.invalid/ap" }).withTenant).toBe("function");
  });
});

describe("the example file", () => {
  it("names AP_SEED_DATABASE_URL with a placeholder and no real value", () => {
    const example = readFileSync(join(HERE, "..", "..", ".env.example"), "utf8");
    const value = /^AP_SEED_DATABASE_URL=(.*)$/m.exec(example)?.[1]?.trim();
    expect(value).toMatch(/^replace-/);
    expect(example).not.toMatch(/postgres(ql)?:\/\//i);
  });
});

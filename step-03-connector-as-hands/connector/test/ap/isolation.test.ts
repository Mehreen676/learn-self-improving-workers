/** Tenant isolation in both directions, row-level security, fail-closed behaviour, and the append-only and epoch boundaries. */
import { vi, describe, expect, it, } from "vitest";

// Each test builds an in-memory PGlite database and applies the migrations; allow for that.
vi.setConfig({ testTimeout: 60_000 });
import { runApTool } from "../../src/ap/tools";
import { createApTestDatabase, importCompany } from "./helpers";
import { TEST_ONLY_CLIENT_ID, TEST_ONLY_ORG_KARACHI, TEST_ONLY_ORG_LAHORE } from "../fixtures/test-orgs";

const ctxK = { orgId: TEST_ONLY_ORG_KARACHI, clientId: TEST_ONLY_CLIENT_ID };
const ctxL = { orgId: TEST_ONLY_ORG_LAHORE, clientId: TEST_ONLY_CLIENT_ID };

async function ready() {
	const t = await createApTestDatabase();
	await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
	await importCompany(t, TEST_ONLY_ORG_LAHORE, "lahore-traders");
	return t;
}

async function refsFor(t: Awaited<ReturnType<typeof ready>>, org: string) {
	const rows = await t.asRole<{ invoice_ref: string }>(org, "SELECT invoice_ref FROM supplier_invoices ORDER BY invoice_ref");
	return rows.map((r) => r.invoice_ref);
}

describe("tools: Karachi Foods and Lahore Traders cannot see each other, in either direction", () => {
	it("Karachi's invoice reference returns not_found to Lahore, and Lahore's to Karachi", async () => {
		const t = await ready();
		const kRef = (await refsFor(t, TEST_ONLY_ORG_KARACHI))[0] ?? "";
		const lRef = (await refsFor(t, TEST_ONLY_ORG_LAHORE))[0] ?? "";
		expect(await runApTool(t.db, ctxL, "get_invoice", { invoice_ref: kRef })).toEqual({ ok: false, error: "not_found" });
		expect(await runApTool(t.db, ctxK, "get_invoice", { invoice_ref: lRef })).toEqual({ ok: false, error: "not_found" });
	});

	it("a Karachi PO is not found from Lahore, and a Lahore PO is not found from Karachi", async () => {
		const t = await ready();
		expect(await runApTool(t.db, ctxL, "get_purchase_order", { po_id: "PO-KF-001" })).toEqual({ ok: false, error: "not_found" });
		expect(await runApTool(t.db, ctxK, "get_purchase_order", { po_id: "PO-LT-001" })).toEqual({ ok: false, error: "not_found" });
		expect(await runApTool(t.db, ctxL, "get_goods_receipt", { po_id: "PO-KF-007" })).toEqual({ ok: false, error: "not_found" });
		expect(await runApTool(t.db, ctxK, "get_goods_receipt", { po_id: "PO-LT-007" })).toEqual({ ok: false, error: "not_found" });
	});

	it("the invoice list for each company contains only that company's invoices", async () => {
		const t = await ready();
		const k = await runApTool(t.db, ctxK, "list_open_invoices", { limit: 100 });
		const l = await runApTool(t.db, ctxL, "list_open_invoices", { limit: 100 });
		if (!k.ok || !l.ok) throw new Error("list failed");
		const kNumbers = (k.result as { invoices: Array<{ source_invoice_no: string }> }).invoices.map((i) => i.source_invoice_no);
		const lNumbers = (l.result as { invoices: Array<{ source_invoice_no: string }> }).invoices.map((i) => i.source_invoice_no);
		expect(kNumbers.every((n) => n.startsWith("INV-KF-"))).toBe(true);
		expect(lNumbers.every((n) => n.startsWith("INV-LT-"))).toBe(true);
	});
});

describe("row-level security for the connector role", () => {
	it("every table with an org_id column has RLS enabled and forced, with a tenant policy (catalog check)", async () => {
		const t = await ready();
		const { rows } = await t.admin.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean; has_policy: boolean }>(
			`SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity,
			        EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'tenant_isolation') AS has_policy
			   FROM pg_class c
			  WHERE c.relkind = 'r'
			    AND c.relnamespace = 'public'::regnamespace
			    AND EXISTS (SELECT 1 FROM information_schema.columns col
			                 WHERE col.table_schema = 'public' AND col.table_name = c.relname AND col.column_name = 'org_id')
			  ORDER BY c.relname`,
		);
		// Compared as sorted lists, so the test does not depend on the database's collation.
		expect(rows.map((r) => r.relname).sort()).toEqual([
			"ap_imports", "audit_log", "duplicate_candidates", "goods_receipt_line_reason_events", "goods_receipt_lines",
			"goods_receipts", "org_settings", "purchase_order_lines", "purchase_orders", "suppliers",
			"supplier_credit_events", "supplier_credit_reasons", "supplier_credits", "supplier_invoice_lines", "supplier_invoices",
		].sort());
		for (const r of rows) {
			expect(r.relrowsecurity, `${r.relname} RLS enabled`).toBe(true);
			expect(r.relforcerowsecurity, `${r.relname} RLS forced`).toBe(true);
			expect(r.has_policy, `${r.relname} tenant policy`).toBe(true);
		}
	});

	it("reads return no rows from the other company, on every tenant table that holds data", async () => {
		const t = await ready();
		for (const table of ["suppliers", "purchase_orders", "supplier_invoices", "goods_receipts", "supplier_credit_events", "audit_log"]) {
			const rows = await t.asRole<{ n: string }>(TEST_ONLY_ORG_KARACHI, `SELECT count(*)::text AS n FROM ${table} WHERE org_id = $1`, [TEST_ONLY_ORG_LAHORE]);
			expect(rows[0]?.n, table).toBe("0");
		}
	});

	it("with no organisation set, every tenant table reads zero rows (fail closed)", async () => {
		const t = await ready();
		for (const table of ["suppliers", "supplier_invoices", "purchase_orders", "audit_log"]) {
			const rows = await t.asRole<{ n: string }>(null, `SELECT count(*)::text AS n FROM ${table}`);
			expect(rows[0]?.n, table).toBe("0");
		}
	});

	it("a write into the other company's organisation is refused by row-level security", async () => {
		const t = await ready();
		await expect(
			t.asRole(TEST_ONLY_ORG_KARACHI, "INSERT INTO suppliers (org_id, supplier_id, name) VALUES ($1, 'S-EVIL', 'x')", [TEST_ONLY_ORG_LAHORE]),
		).rejects.toThrow(/row-level security/);
	});

	it("a supplier invoice cannot point at a supplier of the other company (composite key)", async () => {
		const t = await ready();
		const lSupplier = (await t.admin.query<{ supplier_id: string }>("SELECT supplier_id FROM suppliers WHERE org_id = $1 LIMIT 1", [TEST_ONLY_ORG_LAHORE])).rows[0]?.supplier_id ?? "";
		const kPo = (await t.admin.query<{ po_id: string }>("SELECT po_id FROM purchase_orders WHERE org_id = $1 LIMIT 1", [TEST_ONLY_ORG_KARACHI])).rows[0]?.po_id ?? "";
		await expect(
			t.asRole(TEST_ONLY_ORG_KARACHI, `INSERT INTO supplier_invoices (org_id, invoice_ref, source_invoice_no, supplier_id, po_id, invoice_date, total_amount)
			  VALUES ($1, 'x-ref', 'X-1', $2, $3, '2026-12-01', 1)`, [TEST_ONLY_ORG_KARACHI, lSupplier, kPo]),
		).rejects.toThrow();
	});

	it("the connector role cannot read the restricted credit reason table", async () => {
		const t = await ready();
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "SELECT reason_text FROM supplier_credit_reasons")).rejects.toThrow(/permission denied/);
	});

	it("the connector role cannot read reason-correction notes", async () => {
		const t = await ready();
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "SELECT note_text FROM goods_receipt_line_reason_events")).rejects.toThrow(/permission denied/);
	});

	it("the connector role cannot create tables, and is not a superuser or BYPASSRLS", async () => {
		const t = await ready();
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "CREATE TABLE sneaky (x int)")).rejects.toThrow(/permission denied/);
		const flags = await t.admin.query<{ rolsuper: boolean; rolbypassrls: boolean }>("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'stockroom_app'");
		expect(flags.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
	});
});

describe("append-only and evidence-epoch boundaries", () => {
	it("the connector role cannot update or delete an invoice", async () => {
		const t = await ready();
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "UPDATE supplier_invoices SET total_amount = 0")).rejects.toThrow(/permission denied/);
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "DELETE FROM supplier_invoices")).rejects.toThrow(/permission denied/);
	});

	it("even the admin role cannot change an append-only invoice (trigger)", async () => {
		const t = await ready();
		await expect(t.admin.query("UPDATE supplier_invoices SET total_amount = 0")).rejects.toThrow(/append-only/);
	});

	it("an evidence epoch may advance by exactly one, and nothing else on a purchase order can change", async () => {
		const t = await ready();
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "UPDATE purchase_orders SET evidence_epoch = evidence_epoch + 1 WHERE po_id = 'PO-KF-001'")).resolves.toBeDefined();
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "UPDATE purchase_orders SET evidence_epoch = evidence_epoch + 5 WHERE po_id = 'PO-KF-002'")).rejects.toThrow(/evidence_epoch by one/);
		await expect(t.asRole(TEST_ONLY_ORG_KARACHI, "UPDATE purchase_orders SET po_date = '2000-01-01' WHERE po_id = 'PO-KF-003'")).rejects.toThrow(/permission denied|evidence_epoch by one/);
	});
});

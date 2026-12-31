/** Trusted import: counts, source preservation, Decision 10 duplicates, epochs, currency, atomicity. */
import { vi, describe, expect, it, } from "vitest";

// Each test builds an in-memory PGlite database and applies the migrations; allow for that.
vi.setConfig({ testTimeout: 60_000 });
import { evidenceDigest, canonicalJson } from "../../src/ap/digest";
import { trustedImport, findDuplicatePairs, goodsSignature } from "../../src/ap/import";
import { createApTestDatabase, importCompany, loadSeed } from "./helpers";
import { TEST_ONLY_CLIENT_ID, TEST_ONLY_ORG_KARACHI, TEST_ONLY_ORG_LAHORE } from "../fixtures/test-orgs";

describe("trusted import: both companies", () => {
	it("loads the Karachi Foods seed with the expected counts", async () => {
		const t = await createApTestDatabase();
		const r = await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
		expect(r).toEqual({ suppliers: 3, purchaseOrders: 14, goodsReceipts: 14, invoices: 14, credits: 1, duplicateCandidates: 1 });
	});

	it("loads the Lahore Traders seed with the expected counts", async () => {
		const t = await createApTestDatabase();
		const r = await importCompany(t, TEST_ONLY_ORG_LAHORE, "lahore-traders");
		expect(r).toEqual({ suppliers: 3, purchaseOrders: 14, goodsReceipts: 14, invoices: 14, credits: 1, duplicateCandidates: 1 });
	});

	it("preserves source_invoice_no exactly and never sets supplier_invoice_number", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
		const rows = await t.asRole<{ source_invoice_no: string; supplier_invoice_number: string | null }>(
			TEST_ONLY_ORG_KARACHI,
			"SELECT source_invoice_no, supplier_invoice_number FROM supplier_invoices",
		);
		expect(rows).toHaveLength(14);
		expect(rows.every((r) => r.supplier_invoice_number === null)).toBe(true);
		const sourceNumbers = loadSeed("karachi-foods").invoices.map((i) => i.invoice_no).sort();
		expect(rows.map((r) => r.source_invoice_no).sort()).toEqual(sourceNumbers);
	});

	it("increments each purchase order's epoch exactly once", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
		const epochs = await t.asRole<{ evidence_epoch: string }>(TEST_ONLY_ORG_KARACHI, "SELECT evidence_epoch FROM purchase_orders");
		expect(epochs.map((e) => Number(e.evidence_epoch))).toEqual(Array(14).fill(1));
	});

	it("records the configured currency only, from explicit configuration", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods", "PKR");
		const rows = await t.asRole<{ currency_code: string }>(TEST_ONLY_ORG_KARACHI, "SELECT currency_code FROM org_settings");
		expect(rows).toEqual([{ currency_code: "PKR" }]);
	});
});

describe("Decision 10 duplicate candidates", () => {
	it("flags exactly the planted Karachi Foods pair, on the same PO and supplier", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
		const rows = await t.asRole<{ po_id: string; a: string; b: string }>(
			TEST_ONLY_ORG_KARACHI,
			`SELECT c.po_id, LEAST(ia.source_invoice_no, ib.source_invoice_no) AS a, GREATEST(ia.source_invoice_no, ib.source_invoice_no) AS b
			   FROM duplicate_candidates c
			   JOIN supplier_invoices ia ON ia.org_id = c.org_id AND ia.invoice_ref = c.invoice_ref_a
			   JOIN supplier_invoices ib ON ib.org_id = c.org_id AND ib.invoice_ref = c.invoice_ref_b`,
		);
		expect(rows).toEqual([{ po_id: "PO-KF-010", a: "INV-KF-3011", b: "INV-KF-3012" }]);
	});

	it("flags exactly the planted Lahore Traders pair", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_LAHORE, "lahore-traders");
		const rows = await t.asRole<{ po_id: string; a: string; b: string }>(
			TEST_ONLY_ORG_LAHORE,
			`SELECT c.po_id, LEAST(ia.source_invoice_no, ib.source_invoice_no) AS a, GREATEST(ia.source_invoice_no, ib.source_invoice_no) AS b
			   FROM duplicate_candidates c
			   JOIN supplier_invoices ia ON ia.org_id = c.org_id AND ia.invoice_ref = c.invoice_ref_a
			   JOIN supplier_invoices ib ON ib.org_id = c.org_id AND ib.invoice_ref = c.invoice_ref_b`,
		);
		expect(rows).toEqual([{ po_id: "PO-LT-010", a: "INV-LT-4010", b: "INV-LT-4011" }]);
	});

	it("the rule ignores line split and order, and ignores different PO or supplier", () => {
		expect(goodsSignature([{ item: "A", qty: 2 }, { item: "A", qty: 3 }])).toBe(goodsSignature([{ item: "A", qty: 5 }]));
		const pairs = findDuplicatePairs([
			{ ref: "x", supplierId: "S1", poId: "P1", lines: [{ item: "A", qty: 5 }] },
			{ ref: "y", supplierId: "S1", poId: "P2", lines: [{ item: "A", qty: 5 }] },
			{ ref: "z", supplierId: "S2", poId: "P1", lines: [{ item: "A", qty: 5 }] },
			{ ref: "w", supplierId: "S1", poId: "P1", lines: [{ item: "A", qty: 4 }] },
		]);
		expect(pairs).toEqual([]);
	});
});

describe("currency configuration is explicit and validated", () => {
	it("refuses an import with no currency", async () => {
		const t = await createApTestDatabase();
		await expect(trustedImport(t.db, { orgId: TEST_ONLY_ORG_KARACHI, importId: "i", sourceLabel: "s", clientId: TEST_ONLY_CLIENT_ID, config: {}, seed: loadSeed("karachi-foods") })).rejects.toThrow();
	});

	it("refuses a malformed currency code", async () => {
		const t = await createApTestDatabase();
		await expect(trustedImport(t.db, { orgId: TEST_ONLY_ORG_KARACHI, importId: "i", sourceLabel: "s", clientId: TEST_ONLY_CLIENT_ID, config: { currency_code: "pkr" }, seed: loadSeed("karachi-foods") })).rejects.toThrow();
	});
});

describe("import atomicity (fail closed)", () => {
	it("a seed row that breaks a foreign key rolls back the whole import", async () => {
		const t = await createApTestDatabase();
		const seed = loadSeed("karachi-foods");
		seed.invoices[0]!.po_id = "PO-DOES-NOT-EXIST";
		await expect(trustedImport(t.db, { orgId: TEST_ONLY_ORG_KARACHI, importId: "bad", sourceLabel: "s", clientId: TEST_ONLY_CLIENT_ID, config: { currency_code: "PKR" }, seed })).rejects.toThrow();
		const left = await t.asRole<{ n: string }>(TEST_ONLY_ORG_KARACHI, "SELECT count(*)::text AS n FROM suppliers");
		expect(left[0]?.n).toBe("0");
	});

	it("an audit write that fails rolls back the whole import", async () => {
		const t = await createApTestDatabase();
		await t.admin.exec("CREATE OR REPLACE FUNCTION fail_import_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit down'; END $$; CREATE TRIGGER fail_import_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION fail_import_audit();");
		await expect(importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods")).rejects.toThrow(/audit down/);
		const left = await t.asRole<{ n: string }>(TEST_ONLY_ORG_KARACHI, "SELECT count(*)::text AS n FROM supplier_invoices");
		expect(left[0]?.n).toBe("0");
	});

	it("a second import for the same company is refused and adds nothing", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
		await expect(importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods")).rejects.toThrow();
		const n = await t.asRole<{ n: string }>(TEST_ONLY_ORG_KARACHI, "SELECT count(*)::text AS n FROM supplier_invoices");
		expect(n[0]?.n).toBe("14");
	});
});

describe("credits and audit content", () => {
	it("stores the credit as pending_verification, with the reason only in the restricted table", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
		const status = await t.asRole<{ to_status: string }>(TEST_ONLY_ORG_KARACHI, "SELECT to_status FROM supplier_credit_events");
		expect(status).toEqual([{ to_status: "pending_verification" }]);
		const reason = await t.admin.query<{ reason_text: string }>("SELECT reason_text FROM supplier_credit_reasons");
		expect(reason.rows[0]?.reason_text).toBe("100 cartons damaged in transit, credited");
	});

	it("the import audit detail contains counts and identifiers only, never the credit reason", async () => {
		const t = await createApTestDatabase();
		await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
		const audit = await t.admin.query<{ detail: string; tool: string; actor_type: string }>("SELECT detail, tool, actor_type FROM audit_log WHERE tool = 'trusted_import'");
		expect(audit.rows).toHaveLength(1);
		expect(audit.rows[0]?.actor_type).toBe("client");
		expect(audit.rows[0]?.detail.includes("damaged in transit")).toBe(false);
	});
});

describe("evidence digest helper", () => {
	it("is deterministic over key order and changes when evidence changes", async () => {
		const a = await evidenceDigest({ b: 2, a: { y: 1, x: [1, 2] } });
		const b = await evidenceDigest({ a: { x: [1, 2], y: 1 }, b: 2 });
		const c = await evidenceDigest({ a: { x: [2, 1], y: 1 }, b: 2 });
		expect(a).toBe(b);
		expect(a).not.toBe(c);
		expect(canonicalJson({ b: 1, a: [true, null] })).toBe('{"a":[true,null],"b":1}');
	});
});

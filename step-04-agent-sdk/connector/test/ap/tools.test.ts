/** The four read-only AP tools: behaviour, paging, output fields, audit, and what they never return. */
import { vi, describe, expect, it, } from "vitest";

// Each test builds an in-memory PGlite database and applies the migrations; allow for that.
vi.setConfig({ testTimeout: 60_000 });
import { runApTool } from "../../src/ap/tools";
import { createApTestDatabase, importCompany, loadSeed } from "./helpers";
import { TEST_ONLY_CLIENT_ID, TEST_ONLY_ORG_KARACHI, TEST_ONLY_ORG_LAHORE } from "../fixtures/test-orgs";

const ctxK = { orgId: TEST_ONLY_ORG_KARACHI, clientId: TEST_ONLY_CLIENT_ID };
const CREDIT_REASON = "100 cartons damaged in transit, credited";

async function ready() {
	const t = await createApTestDatabase();
	await importCompany(t, TEST_ONLY_ORG_KARACHI, "karachi-foods");
	await importCompany(t, TEST_ONLY_ORG_LAHORE, "lahore-traders");
	return t;
}

describe("list_open_invoices", () => {
	it("returns every imported invoice for the company, each available for review, with source numbers preserved", async () => {
		const t = await ready();
		const out = await runApTool(t.db, ctxK, "list_open_invoices", { limit: 100 });
		expect(out.ok).toBe(true);
		if (!out.ok) return;
		const { invoices, next_cursor } = out.result as { invoices: Array<Record<string, unknown>>; next_cursor: string | null };
		expect(invoices).toHaveLength(14);
		expect(next_cursor).toBeNull();
		expect(invoices.every((i) => i.review_status === "available_for_review")).toBe(true);
		expect(invoices.every((i) => i.supplier_invoice_number === null && i.missing_supplier_invoice_number === true)).toBe(true);
		const numbers = invoices.map((i) => i.source_invoice_no as string).sort();
		expect(numbers).toEqual(loadSeed("karachi-foods").invoices.map((i) => i.invoice_no).sort());
	});

	it("pages through all invoices with an opaque cursor", async () => {
		const t = await ready();
		const seen: string[] = [];
		let cursor: string | undefined;
		for (let guard = 0; guard < 10; guard += 1) {
			const out = await runApTool(t.db, ctxK, "list_open_invoices", cursor ? { limit: 5, cursor } : { limit: 5 });
			if (!out.ok) throw new Error("unexpected refusal");
			const page = out.result as { invoices: Array<{ invoice_ref: string }>; next_cursor: string | null };
			seen.push(...page.invoices.map((i) => i.invoice_ref));
			if (!page.next_cursor) break;
			cursor = page.next_cursor;
		}
		expect(seen).toHaveLength(14);
		expect(new Set(seen).size).toBe(14);
	});

	it("refuses a malformed cursor", async () => {
		const t = await ready();
		expect(await runApTool(t.db, ctxK, "list_open_invoices", { cursor: "!!!not-a-cursor" })).toEqual({ ok: false, error: "invalid_cursor" });
	});
});

describe("get_invoice", () => {
	it("returns the invoice with its lines and totals as billed", async () => {
		const t = await ready();
		const list = await runApTool(t.db, ctxK, "list_open_invoices", { limit: 100 });
		if (!list.ok) throw new Error("list failed");
		const ref = (list.result as { invoices: Array<{ invoice_ref: string; source_invoice_no: string }> }).invoices.find((i) => i.source_invoice_no === "INV-KF-3008")?.invoice_ref;
		expect(ref).toBeDefined();
		const out = await runApTool(t.db, ctxK, "get_invoice", { invoice_ref: ref });
		expect(out.ok).toBe(true);
		if (!out.ok) return;
		const inv = out.result as { source_invoice_no: string; total_amount: number; lines: Array<{ item: string; unit_price: number }> };
		expect(inv.source_invoice_no).toBe("INV-KF-3008");
		const source = loadSeed("karachi-foods").invoices.find((i) => i.invoice_no === "INV-KF-3008") as { total: number; lines: Array<{ unit_price: number }> };
		expect(inv.total_amount).toBe(source.total);
		expect(inv.lines.map((l) => l.unit_price)).toEqual(source.lines.map((l) => l.unit_price));
	});

	it("returns not_found for an unknown reference", async () => {
		const t = await ready();
		expect(await runApTool(t.db, ctxK, "get_invoice", { invoice_ref: "00000000-no-such-invoice" })).toEqual({ ok: false, error: "not_found" });
	});

	it("shows no credit as linked while the supplier invoice number is missing (unlinked credits never reduce an invoice)", async () => {
		const t = await ready();
		const list = await runApTool(t.db, ctxK, "list_open_invoices", { limit: 100 });
		if (!list.ok) throw new Error("list failed");
		const ref = (list.result as { invoices: Array<{ invoice_ref: string; source_invoice_no: string }> }).invoices.find((i) => i.source_invoice_no === "INV-KF-3009")?.invoice_ref ?? "";
		const out = await runApTool(t.db, ctxK, "get_invoice", { invoice_ref: ref });
		if (!out.ok) throw new Error("get failed");
		expect((out.result as { credits: unknown[] }).credits).toEqual([]);
	});
});

describe("get_purchase_order and get_goods_receipt", () => {
	it("returns the PO with its lines and never the internal evidence epoch", async () => {
		const t = await ready();
		const out = await runApTool(t.db, ctxK, "get_purchase_order", { po_id: "PO-KF-008" });
		expect(out.ok).toBe(true);
		if (!out.ok) return;
		expect(JSON.stringify(out.result)).not.toContain("evidence_epoch");
		expect((out.result as { lines: Array<{ unit_price: number }> }).lines[0]?.unit_price).toBe(2600);
	});

	it("returns the short-shipment receipt exactly as recorded, with no reason code set", async () => {
		const t = await ready();
		const out = await runApTool(t.db, ctxK, "get_goods_receipt", { po_id: "PO-KF-007" });
		expect(out.ok).toBe(true);
		if (!out.ok) return;
		const receipts = (out.result as { receipts: Array<{ grn_id: string; lines: Array<{ qty_received: number; reason_code: string | null }> }> }).receipts;
		expect(receipts.map((r) => r.grn_id)).toEqual(["GRN-KF-007"]);
		expect(receipts[0]?.lines[0]).toMatchObject({ qty_received: 20, reason_code: null });
	});

	it("returns not_found for a PO with no such id", async () => {
		const t = await ready();
		expect(await runApTool(t.db, ctxK, "get_goods_receipt", { po_id: "PO-NOPE" })).toEqual({ ok: false, error: "not_found" });
	});
});

describe("contract and audit", () => {
	it("refuses any input that names a company or organisation", async () => {
		const t = await ready();
		await expect(runApTool(t.db, ctxK, "list_open_invoices", { org_id: TEST_ONLY_ORG_LAHORE })).rejects.toThrow();
		await expect(runApTool(t.db, ctxK, "get_invoice", { invoice_ref: "x", company_id: "y" })).rejects.toThrow();
		await expect(runApTool(t.db, ctxK, "get_purchase_order", { po_id: "PO-KF-001", orgId: "z" })).rejects.toThrow();
	});

	it("refuses a tool name outside the four AP tools", async () => {
		const t = await ready();
		await expect(runApTool(t.db, ctxK, "create_order", {})).rejects.toThrow(/Unknown AP tool/);
	});

	it("writes one client audit row per call, with no free text", async () => {
		const t = await ready();
		const before = await t.admin.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_log WHERE tool = 'get_invoice'");
		const list = await runApTool(t.db, ctxK, "list_open_invoices", { limit: 3 });
		if (!list.ok) throw new Error("list failed");
		await runApTool(t.db, ctxK, "get_invoice", { invoice_ref: "missing" });
		const rows = await t.admin.query<{ actor_type: string; client_id: string; tool: string; result: string; detail: string }>(
			"SELECT actor_type, client_id, tool, result, detail FROM audit_log WHERE tool IN ('list_open_invoices','get_invoice') ORDER BY audit_id",
		);
		expect(rows.rows.map((r) => r.tool)).toEqual(["list_open_invoices", "get_invoice"]);
		expect(rows.rows.every((r) => r.actor_type === "client" && r.client_id === TEST_ONLY_CLIENT_ID)).toBe(true);
		expect(rows.rows.map((r) => r.result)).toEqual(["ok", "error"]);
		expect(rows.rows.some((r) => r.detail.includes(CREDIT_REASON))).toBe(false);
		expect(before.rows[0]?.n).toBe(0);
	});

	it("no tool output ever contains a supplier's free-text credit reason", async () => {
		const t = await ready();
		const outputs = [
			await runApTool(t.db, ctxK, "list_open_invoices", { limit: 100 }),
			await runApTool(t.db, ctxK, "get_purchase_order", { po_id: "PO-KF-001" }),
			await runApTool(t.db, ctxK, "get_goods_receipt", { po_id: "PO-KF-001" }),
		];
		for (const out of outputs) expect(JSON.stringify(out).includes(CREDIT_REASON)).toBe(false);
	});
});

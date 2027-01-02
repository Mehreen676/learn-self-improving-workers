/**
 * Trusted connector import (Step 03). One transaction per company import. It writes the seed
 * data, marks Decision 10 duplicate candidates, increments each purchase order's evidence epoch
 * exactly once, records the import, and writes the audit row. Any failure rolls back everything.
 *
 * Decisions applied here:
 * - source_invoice_no is preserved exactly; supplier_invoice_number stays NULL (never mapped).
 * - Invoices with no supplier invoice number therefore remain Needs a person; nothing is invented.
 * - Currency comes only from the explicit, validated company configuration, never from the files.
 * - Credit reasons are stored in the restricted table and never written to the audit detail.
 * - Duplicate candidates: same supplier, same PO, same item, same aggregate quantity (Decision 10).
 */
import type { ApDb, ApTx } from "./db";
import { writeClientAudit } from "./audit";
import { CompanyConfig, SeedBundle } from "./schema";

export interface ImportInput {
	orgId: string;
	importId: string;
	sourceLabel: string;
	clientId: string;
	config: unknown;
	seed: unknown;
}

export interface ImportResult {
	suppliers: number;
	purchaseOrders: number;
	goodsReceipts: number;
	invoices: number;
	credits: number;
	duplicateCandidates: number;
}

/** Decision 10 signature: the aggregate quantity per item, ignoring line split and order. */
export function goodsSignature(lines: Array<{ item: string; qty: number }>): string {
	const totals = new Map<string, number>();
	for (const line of lines) totals.set(line.item, (totals.get(line.item) ?? 0) + line.qty);
	return JSON.stringify([...totals.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Pairs of invoices that Decision 10 treats as the same goods: same supplier, same PO, same signature. */
export function findDuplicatePairs(
	invoices: Array<{ ref: string; supplierId: string; poId: string; lines: Array<{ item: string; qty: number }> }>,
): Array<[string, string, string]> {
	const pairs: Array<[string, string, string]> = [];
	for (let i = 0; i < invoices.length; i += 1) {
		for (let j = i + 1; j < invoices.length; j += 1) {
			const a = invoices[i];
			const b = invoices[j];
			if (!a || !b) continue;
			if (a.supplierId !== b.supplierId || a.poId !== b.poId) continue;
			if (goodsSignature(a.lines) !== goodsSignature(b.lines)) continue;
			const [low, high] = a.ref < b.ref ? [a.ref, b.ref] : [b.ref, a.ref];
			pairs.push([low, high, a.poId]);
		}
	}
	return pairs;
}

export async function trustedImport(db: ApDb, input: ImportInput): Promise<ImportResult> {
	const config = CompanyConfig.parse(input.config);
	const seed = SeedBundle.parse(input.seed);
	const orgId = input.orgId;
	const newId = () => crypto.randomUUID();

	return db.withTenant(orgId, async (tx: ApTx) => {
		await tx.query("INSERT INTO org_settings (org_id, currency_code) VALUES ($1, $2)", [orgId, config.currency_code]);

		for (const s of seed.suppliers) {
			await tx.query("INSERT INTO suppliers (org_id, supplier_id, name, city) VALUES ($1, $2, $3, $4)", [orgId, s.supplier_id, s.name, s.city ?? null]);
		}

		for (const po of seed.purchaseOrders) {
			await tx.query("INSERT INTO purchase_orders (org_id, po_id, supplier_id, po_date, evidence_epoch) VALUES ($1, $2, $3, $4, 0)", [orgId, po.po_id, po.supplier_id, po.date]);
			for (const [index, line] of po.lines.entries()) {
				await tx.query(
					"INSERT INTO purchase_order_lines (org_id, po_id, line_no, item, ordered_qty, unit_price) VALUES ($1, $2, $3, $4, $5, $6)",
					[orgId, po.po_id, index + 1, line.item, line.qty, line.unit_price],
				);
			}
		}

		for (const grn of seed.goodsReceipts) {
			await tx.query("INSERT INTO goods_receipts (org_id, grn_id, po_id, receipt_date) VALUES ($1, $2, $3, $4)", [orgId, grn.grn_id, grn.po_id, grn.date]);
			for (const [index, line] of grn.lines.entries()) {
				await tx.query("INSERT INTO goods_receipt_lines (org_id, grn_id, line_no, item, qty_received) VALUES ($1, $2, $3, $4, $5)", [orgId, grn.grn_id, index + 1, line.item, line.qty_received]);
			}
		}

		const invoiceRefs: Array<{ ref: string; supplierId: string; poId: string; lines: Array<{ item: string; qty: number }> }> = [];
		for (const inv of seed.invoices) {
			const ref = newId();
			invoiceRefs.push({ ref, supplierId: inv.supplier_id, poId: inv.po_id, lines: inv.lines.map((l) => ({ item: l.item, qty: l.qty })) });
			// source_invoice_no is preserved exactly; supplier_invoice_number is NOT set from it.
			await tx.query(
				`INSERT INTO supplier_invoices (org_id, invoice_ref, source_invoice_no, supplier_invoice_number, supplier_id, po_id, invoice_date, total_amount)
				 VALUES ($1, $2, $3, NULL, $4, $5, $6, $7)`,
				[orgId, ref, inv.invoice_no, inv.supplier_id, inv.po_id, inv.date, inv.total],
			);
			for (const [index, line] of inv.lines.entries()) {
				await tx.query(
					"INSERT INTO supplier_invoice_lines (org_id, invoice_ref, line_no, item, qty, unit_price) VALUES ($1, $2, $3, $4, $5, $6)",
					[orgId, ref, index + 1, line.item, line.qty, line.unit_price],
				);
			}
		}

		// Each purchase order's evidence epoch advances exactly once in this import transaction.
		for (const po of seed.purchaseOrders) {
			await tx.query("UPDATE purchase_orders SET evidence_epoch = evidence_epoch + 1 WHERE org_id = $1 AND po_id = $2", [orgId, po.po_id]);
		}
		const epochRows = await tx.query<{ epoch: number | string }>(
			"SELECT evidence_epoch AS epoch FROM purchase_orders WHERE org_id = $1 ORDER BY po_id LIMIT 1",
			[orgId],
		);
		const createdEpoch = Number(epochRows[0]?.epoch ?? 1);

		const pairs = findDuplicatePairs(invoiceRefs);
		for (const [low, high, poId] of pairs) {
			await tx.query(
				`INSERT INTO duplicate_candidates (org_id, candidate_id, po_id, invoice_ref_a, invoice_ref_b, rule, created_epoch)
				 VALUES ($1, $2, $3, $4, $5, 'decision10_same_supplier_po_item_aggregate_qty', $6)`,
				[orgId, newId(), poId, low, high, createdEpoch],
			);
		}

		for (const credit of seed.credits) {
			const creditRef = newId();
			// The credit's invoice is not linked: no supplier invoice number exists to match exactly.
			await tx.query(
				`INSERT INTO supplier_credits (org_id, credit_ref, credit_no, supplier_id, credit_value, credit_date, form_layout, against_source_invoice_no, invoice_ref)
				 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL)`,
				[orgId, creditRef, credit.credit_no, credit.from_supplier, credit.credit_value, credit.date, credit.form, credit.against_invoice],
			);
			// Free-text reason: restricted table only.
			await tx.query("INSERT INTO supplier_credit_reasons (org_id, credit_ref, reason_text) VALUES ($1, $2, $3)", [orgId, creditRef, credit.reason_written_by_supplier]);
			await tx.query(
				`INSERT INTO supplier_credit_events (org_id, credit_ref, event_type, from_status, to_status, actor_type, actor_id)
				 VALUES ($1, $2, 'received', NULL, 'pending_verification', 'import', $3)`,
				[orgId, creditRef, input.clientId],
			);
		}

		await tx.query("INSERT INTO ap_imports (org_id, import_id, source_label, invoice_count) VALUES ($1, $2, $3, $4)", [orgId, input.importId, input.sourceLabel, seed.invoices.length]);

		const result: ImportResult = {
			suppliers: seed.suppliers.length,
			purchaseOrders: seed.purchaseOrders.length,
			goodsReceipts: seed.goodsReceipts.length,
			invoices: seed.invoices.length,
			credits: seed.credits.length,
			duplicateCandidates: pairs.length,
		};
		await writeClientAudit(tx, { orgId, clientId: input.clientId, tool: "trusted_import", result: "ok", detail: { import_id: input.importId, ...result } });
		return result;
	});
}

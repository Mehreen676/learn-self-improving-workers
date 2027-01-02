/**
 * The four read-only AP tools. Each takes NO company or org field. The organisation comes only
 * from the verified machine token (ctx.orgId), and every query also filters on it explicitly,
 * on top of row-level security. Credit reasons, reason-correction notes and evidence epochs are
 * never returned. Each call writes its machine audit row in the same transaction (fail closed).
 */
import type { ApDb, ApTx } from "./db";
import { writeClientAudit } from "./audit";
import {
	AP_TOOL_NAMES,
	GetGoodsReceiptInput,
	GetInvoiceInput,
	GetPurchaseOrderInput,
	ListOpenInvoicesInput,
	type ApToolName,
} from "./schema";

export interface VerifiedMachineContext {
	orgId: string;
	clientId: string;
}

export type ApToolOutcome = { ok: true; result: unknown } | { ok: false; error: "not_found" | "invalid_cursor" };

class NotFound extends Error {}
class InvalidCursor extends Error {}

const encodeCursor = (seq: number): string => Buffer.from(String(seq)).toString("base64url");

function decodeCursor(cursor: string): number {
	const text = Buffer.from(cursor, "base64url").toString("utf8");
	if (!/^\d+$/.test(text)) throw new InvalidCursor();
	return Number(text);
}

const num = (value: unknown): number => Number(value);

async function listOpenInvoices(tx: ApTx, ctx: VerifiedMachineContext, input: ReturnType<typeof ListOpenInvoicesInput.parse>) {
	let after = 0;
	if (input.cursor !== undefined) {
		try {
			after = decodeCursor(input.cursor);
		} catch {
			throw new InvalidCursor();
		}
	}
	const rows = await tx.query<Record<string, unknown>>(
		`SELECT i.invoice_ref, i.source_invoice_no, i.supplier_invoice_number, i.supplier_id, s.name AS supplier_name,
		        i.po_id, i.invoice_date, i.total_amount, i.import_seq,
		        (SELECT count(*)::int FROM supplier_invoice_lines l WHERE l.org_id = i.org_id AND l.invoice_ref = i.invoice_ref) AS line_count
		   FROM supplier_invoices i
		   JOIN suppliers s ON s.org_id = i.org_id AND s.supplier_id = i.supplier_id
		  WHERE i.org_id = $1 AND i.import_seq > $2
		  ORDER BY i.import_seq
		  LIMIT $3`,
		[ctx.orgId, after, input.limit + 1],
	);
	const hasMore = rows.length > input.limit;
	const page = rows.slice(0, input.limit);
	const invoices = page.map((r) => ({
		invoice_ref: String(r.invoice_ref),
		source_invoice_no: String(r.source_invoice_no),
		supplier_invoice_number: r.supplier_invoice_number === null ? null : String(r.supplier_invoice_number),
		missing_supplier_invoice_number: r.supplier_invoice_number === null,
		supplier_id: String(r.supplier_id),
		supplier_name: String(r.supplier_name),
		po_id: String(r.po_id),
		invoice_date: String(r.invoice_date),
		total_amount: num(r.total_amount),
		line_count: num(r.line_count),
		review_status: "available_for_review" as const,
	}));
	const last = page[page.length - 1];
	return {
		result: { invoices, next_cursor: hasMore && last ? encodeCursor(num(last.import_seq)) : null },
		audit: { count: invoices.length, invoice_numbers: invoices.map((i) => i.source_invoice_no) },
	};
}

async function getInvoice(tx: ApTx, ctx: VerifiedMachineContext, input: ReturnType<typeof GetInvoiceInput.parse>) {
	const [header] = await tx.query<Record<string, unknown>>(
		`SELECT i.invoice_ref, i.source_invoice_no, i.supplier_invoice_number, i.supplier_id, s.name AS supplier_name,
		        i.po_id, i.invoice_date, i.total_amount
		   FROM supplier_invoices i
		   JOIN suppliers s ON s.org_id = i.org_id AND s.supplier_id = i.supplier_id
		  WHERE i.org_id = $1 AND i.invoice_ref = $2`,
		[ctx.orgId, input.invoice_ref],
	);
	if (!header) throw new NotFound();
	const lines = await tx.query<Record<string, unknown>>(
		"SELECT line_no, item, qty, unit_price FROM supplier_invoice_lines WHERE org_id = $1 AND invoice_ref = $2 ORDER BY line_no",
		[ctx.orgId, input.invoice_ref],
	);
	const credits = await tx.query<Record<string, unknown>>(
		`SELECT c.credit_ref, c.credit_no, c.credit_value,
		        (SELECT e.to_status FROM supplier_credit_events e WHERE e.org_id = c.org_id AND e.credit_ref = c.credit_ref ORDER BY e.event_id DESC LIMIT 1) AS credit_status
		   FROM supplier_credits c
		  WHERE c.org_id = $1 AND c.invoice_ref = $2
		  ORDER BY c.credit_ref`,
		[ctx.orgId, input.invoice_ref],
	);
	return {
		result: {
			invoice_ref: String(header.invoice_ref),
			source_invoice_no: String(header.source_invoice_no),
			supplier_invoice_number: header.supplier_invoice_number === null ? null : String(header.supplier_invoice_number),
			missing_supplier_invoice_number: header.supplier_invoice_number === null,
			supplier_id: String(header.supplier_id),
			supplier_name: String(header.supplier_name),
			po_id: String(header.po_id),
			invoice_date: String(header.invoice_date),
			total_amount: num(header.total_amount),
			lines: lines.map((l) => ({ line_no: num(l.line_no), item: String(l.item), qty: num(l.qty), unit_price: num(l.unit_price) })),
			credits: credits.map((c) => ({ credit_ref: String(c.credit_ref), credit_no: String(c.credit_no), credit_value: num(c.credit_value), credit_status: String(c.credit_status) })),
		},
		audit: { invoice_ref: input.invoice_ref, source_invoice_no: String(header.source_invoice_no), line_count: lines.length, credit_count: credits.length },
	};
}

async function getPurchaseOrder(tx: ApTx, ctx: VerifiedMachineContext, input: ReturnType<typeof GetPurchaseOrderInput.parse>) {
	const [header] = await tx.query<Record<string, unknown>>(
		`SELECT p.po_id, p.supplier_id, s.name AS supplier_name, p.po_date
		   FROM purchase_orders p
		   JOIN suppliers s ON s.org_id = p.org_id AND s.supplier_id = p.supplier_id
		  WHERE p.org_id = $1 AND p.po_id = $2`,
		[ctx.orgId, input.po_id],
	);
	if (!header) throw new NotFound();
	const lines = await tx.query<Record<string, unknown>>(
		"SELECT line_no, item, ordered_qty, unit_price FROM purchase_order_lines WHERE org_id = $1 AND po_id = $2 ORDER BY line_no",
		[ctx.orgId, input.po_id],
	);
	// evidence_epoch is internal to the connector and is deliberately not selected.
	return {
		result: {
			po_id: String(header.po_id),
			supplier_id: String(header.supplier_id),
			supplier_name: String(header.supplier_name),
			po_date: String(header.po_date),
			lines: lines.map((l) => ({ line_no: num(l.line_no), item: String(l.item), ordered_qty: num(l.ordered_qty), unit_price: num(l.unit_price) })),
		},
		audit: { po_id: input.po_id, line_count: lines.length },
	};
}

async function getGoodsReceipt(tx: ApTx, ctx: VerifiedMachineContext, input: ReturnType<typeof GetGoodsReceiptInput.parse>) {
	const [po] = await tx.query("SELECT po_id FROM purchase_orders WHERE org_id = $1 AND po_id = $2", [ctx.orgId, input.po_id]);
	if (!po) throw new NotFound();
	const receipts = await tx.query<Record<string, unknown>>(
		"SELECT grn_id, receipt_date FROM goods_receipts WHERE org_id = $1 AND po_id = $2 ORDER BY grn_id",
		[ctx.orgId, input.po_id],
	);
	const lines = await tx.query<Record<string, unknown>>(
		`SELECT g.grn_id, g.line_no, g.item, g.qty_received
		   FROM goods_receipt_lines g
		   JOIN goods_receipts r ON r.org_id = g.org_id AND r.grn_id = g.grn_id
		  WHERE g.org_id = $1 AND r.po_id = $2
		  ORDER BY g.grn_id, g.line_no`,
		[ctx.orgId, input.po_id],
	);
	// Latest reason per receipt line: the newest event wins; a clear event means no reason.
	const reasons = await tx.query<Record<string, unknown>>(
		`SELECT DISTINCT ON (e.grn_id, e.line_no) e.grn_id, e.line_no, e.event_type, e.reason_code
		   FROM goods_receipt_line_reason_events e
		   JOIN goods_receipts r ON r.org_id = e.org_id AND r.grn_id = e.grn_id
		  WHERE e.org_id = $1 AND r.po_id = $2
		  ORDER BY e.grn_id, e.line_no, e.event_id DESC`,
		[ctx.orgId, input.po_id],
	);
	const reasonFor = new Map<string, string | null>();
	for (const r of reasons) {
		reasonFor.set(`${String(r.grn_id)}#${num(r.line_no)}`, r.event_type === "clear" || r.reason_code === null ? null : String(r.reason_code));
	}
	return {
		result: {
			po_id: input.po_id,
			receipts: receipts.map((g) => ({
				grn_id: String(g.grn_id),
				receipt_date: String(g.receipt_date),
				lines: lines
					.filter((l) => String(l.grn_id) === String(g.grn_id))
					.map((l) => ({ line_no: num(l.line_no), item: String(l.item), qty_received: num(l.qty_received), reason_code: reasonFor.get(`${String(l.grn_id)}#${num(l.line_no)}`) ?? null })),
			})),
		},
		audit: { po_id: input.po_id, receipt_count: receipts.length, line_count: lines.length },
	};
}

/** Runs one of the four AP tools. Unknown tool names and extra input fields are refused. */
export async function runApTool(db: ApDb, ctx: VerifiedMachineContext, name: string, rawInput: unknown): Promise<ApToolOutcome> {
	if (!(AP_TOOL_NAMES as readonly string[]).includes(name)) throw new Error(`Unknown AP tool: ${name}`);
	const tool = name as ApToolName;
	if (!ctx.orgId || !ctx.clientId) throw new Error("A verified machine context is required.");

	const parsed = parseInput(tool, rawInput);
	return db.withTenant(ctx.orgId, async (tx) => {
		try {
			const out = await dispatch(tool, tx, ctx, parsed);
			await writeClientAudit(tx, { orgId: ctx.orgId, clientId: ctx.clientId, tool, result: "ok", detail: out.audit });
			return { ok: true as const, result: out.result };
		} catch (error) {
			if (error instanceof NotFound) {
				await writeClientAudit(tx, { orgId: ctx.orgId, clientId: ctx.clientId, tool, result: "error", detail: { reason: "not_found" } });
				return { ok: false as const, error: "not_found" as const };
			}
			if (error instanceof InvalidCursor) {
				await writeClientAudit(tx, { orgId: ctx.orgId, clientId: ctx.clientId, tool, result: "error", detail: { reason: "invalid_cursor" } });
				return { ok: false as const, error: "invalid_cursor" as const };
			}
			throw error;
		}
	});
}

function parseInput(tool: ApToolName, raw: unknown) {
	switch (tool) {
		case "list_open_invoices":
			return ListOpenInvoicesInput.parse(raw ?? {});
		case "get_invoice":
			return GetInvoiceInput.parse(raw);
		case "get_purchase_order":
			return GetPurchaseOrderInput.parse(raw);
		case "get_goods_receipt":
			return GetGoodsReceiptInput.parse(raw);
	}
}

function dispatch(tool: ApToolName, tx: ApTx, ctx: VerifiedMachineContext, input: unknown) {
	switch (tool) {
		case "list_open_invoices":
			return listOpenInvoices(tx, ctx, input as ReturnType<typeof ListOpenInvoicesInput.parse>);
		case "get_invoice":
			return getInvoice(tx, ctx, input as ReturnType<typeof GetInvoiceInput.parse>);
		case "get_purchase_order":
			return getPurchaseOrder(tx, ctx, input as ReturnType<typeof GetPurchaseOrderInput.parse>);
		case "get_goods_receipt":
			return getGoodsReceipt(tx, ctx, input as ReturnType<typeof GetGoodsReceiptInput.parse>);
	}
}

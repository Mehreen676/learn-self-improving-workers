import { z } from "zod";
import type { GoodsReceipt, PurchaseOrder } from "./data.ts";
import type { Facts, FactInvoice, ListedInvoice } from "./tools.ts";

// Turns a successful result of the connector's tools into the facts the match rules read.
// Each result is checked by a schema first. A result that does not fit is refused, and no fact
// is taken from it. The shapes are the connector's, from its ap/tools.ts outputs.

const Amount = z.number().nonnegative();

const ListOutput = z.object({
  invoices: z.array(
    z.object({
      invoice_ref: z.string().min(1),
      source_invoice_no: z.string().min(1),
      supplier_id: z.string().min(1),
      po_id: z.string().min(1),
      invoice_date: z.string(),
      total_amount: Amount,
    }),
  ),
  next_cursor: z.string().nullable(),
});

const InvoiceOutput = z.object({
  invoice_ref: z.string().min(1),
  source_invoice_no: z.string().min(1),
  supplier_id: z.string().min(1),
  po_id: z.string().min(1),
  invoice_date: z.string(),
  total_amount: Amount,
  lines: z.array(z.object({ item: z.string(), qty: Amount, unit_price: Amount })),
  credits: z.array(
    z.object({
      credit_ref: z.string().min(1),
      credit_no: z.string(),
      credit_value: z.number(),
      credit_status: z.string(),
    }),
  ),
});

const PurchaseOrderOutput = z.object({
  po_id: z.string().min(1),
  supplier_id: z.string().min(1),
  po_date: z.string(),
  lines: z.array(z.object({ item: z.string(), ordered_qty: Amount, unit_price: Amount })),
});

const GoodsReceiptOutput = z.object({
  po_id: z.string().min(1),
  receipts: z.array(
    z.object({
      grn_id: z.string().min(1),
      receipt_date: z.string(),
      lines: z.array(z.object({ item: z.string(), qty_received: Amount })),
    }),
  ),
});

export type ConnectorToolName = "list_open_invoices" | "get_invoice" | "get_purchase_order" | "get_goods_receipt";

/** The text of a tool result: its text blocks joined, then parsed as JSON. Null if it is not JSON. */
export function resultJson(content: unknown): unknown {
  // The SDK allows a plain string as well as an array of text blocks.
  let text: string;
  if (typeof content === "string") {
    text = content;
  } else if (Array.isArray(content)) {
    text = content
      .flatMap((block) => (block && typeof block === "object" && (block as { type?: unknown }).type === "text" ? [String((block as { text?: unknown }).text ?? "")] : []))
      .join("\n");
  } else {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export type IngestOutcome = { ok: true } | { ok: false; error: string };

function refusal(error: string): IngestOutcome {
  return { ok: false, error };
}

/** The invoice refs the list gave for one PO. Used to key the PO guards by invoice_ref. */
export function listedRefsForPo(facts: Facts, poId: string): string[] {
  return (facts.listed ?? []).filter((invoice) => invoice.po_id === poId).map((invoice) => invoice.invoice_ref);
}

/**
 * Applies one successful connector result to the facts. The result is checked against the
 * tool's schema, and against the list the run already has, before any fact is set.
 */
export function ingestResult(facts: Facts, tool: string, content: unknown): IngestOutcome {
  const data = resultJson(content);
  if (data === null) return refusal("the connector's result was not JSON");

  switch (tool) {
    case "list_open_invoices": {
      const parsed = ListOutput.safeParse(data);
      if (!parsed.success) return refusal("the invoice list did not match the expected shape");
      const listed: ListedInvoice[] = parsed.data.invoices.map((invoice) => ({
        invoice_ref: invoice.invoice_ref,
        invoice_no: invoice.source_invoice_no,
        supplier_id: invoice.supplier_id,
        po_id: invoice.po_id,
        date: invoice.invoice_date,
        total: invoice.total_amount,
      }));
      facts.listed = listed;
      facts.listIncomplete = parsed.data.next_cursor !== null;
      return { ok: true };
    }

    case "get_invoice": {
      const parsed = InvoiceOutput.safeParse(data);
      if (!parsed.success) return refusal("the invoice did not match the expected shape");
      const header = parsed.data;
      if (facts.listed === null) return refusal("the invoice list has not been read, so this invoice is not part of the run");
      if (!facts.listed.some((invoice) => invoice.invoice_ref === header.invoice_ref)) {
        return refusal("the invoice is not on this run's invoice list");
      }
      const invoice: FactInvoice = {
        invoice_ref: header.invoice_ref,
        invoice_no: header.source_invoice_no,
        supplier_id: header.supplier_id,
        po_id: header.po_id,
        date: header.invoice_date,
        lines: header.lines.map((line) => ({ item: line.item, qty: line.qty, unit_price: line.unit_price })),
        total: header.total_amount,
      };
      facts.invoices = [...(facts.invoices ?? []).filter((existing) => existing.invoice_ref !== header.invoice_ref), invoice];
      facts.credits.set(
        header.invoice_ref,
        header.credits.map((credit) => ({
          credit_ref: credit.credit_ref,
          credit_no: credit.credit_no,
          credit_value: credit.credit_value,
          credit_status: credit.credit_status,
        })),
      );
      return { ok: true };
    }

    case "get_purchase_order": {
      const parsed = PurchaseOrderOutput.safeParse(data);
      if (!parsed.success) return refusal("the purchase order did not match the expected shape");
      const po: PurchaseOrder = {
        po_id: parsed.data.po_id,
        supplier_id: parsed.data.supplier_id,
        date: parsed.data.po_date,
        lines: parsed.data.lines.map((line) => ({ item: line.item, qty: line.ordered_qty, unit_price: line.unit_price })),
      };
      facts.pos.set(po.po_id, po);
      return { ok: true };
    }

    case "get_goods_receipt": {
      const parsed = GoodsReceiptOutput.safeParse(data);
      if (!parsed.success) return refusal("the goods receipt did not match the expected shape");
      const receipts = parsed.data.receipts;
      // One receipt per PO is what the rules were written for. With none, or with several, the
      // receipt is left unread, so the rules send the invoice to a person rather than guess.
      if (receipts.length !== 1) {
        facts.grns.delete(parsed.data.po_id);
        return { ok: true };
      }
      const receipt = receipts[0]!;
      const grn: GoodsReceipt = {
        grn_id: receipt.grn_id,
        po_id: parsed.data.po_id,
        date: receipt.receipt_date,
        lines: receipt.lines.map((line) => ({ item: line.item, qty_received: line.qty_received })),
      };
      facts.grns.set(parsed.data.po_id, grn);
      return { ok: true };
    }

    default:
      return refusal(`no fact is read from ${tool}`);
  }
}

import type { GoodsReceipt, Invoice, PurchaseOrder } from "./data.ts";
import type { Facts, FactInvoice } from "./tools.ts";

// The business rules come from step-01-agent-loop-by-hand/NOTES.md, Decisions 1 to 10.
// Code makes every decision here. The model only collected the facts.

// Decision 1: one fixed tolerance, on the final invoice total only.
export const PRICE_TOLERANCE_PKR = 10;

export type Status = "match" | "mismatch" | "mismatch_possible_duplicate" | "needs_person";

// The approved human-readable labels, exactly as written in NOTES.md.
export const STATUS_LABELS: Record<Status, string> = {
  match: "Match",
  mismatch: "Mismatch",
  mismatch_possible_duplicate: "Mismatch – Possible Duplicate",
  needs_person: "Needs a person",
};

export interface LineDifference {
  item: string;
  po_rate: number;
  invoice_rate: number;
  invoiced_qty: number;
  // Decision 2: shown for review only, never a tolerance of its own.
  difference: number;
}

export interface InvoiceResult {
  invoice_no: string;
  supplier_id: string;
  po_id: string;
  total: number;
  status: Status;
  reasons: string[];
  expected_total: number | null;
  price_difference: number | null;
  line_differences: LineDifference[];
  // Decision 9: outstanding = goods receipt quantity minus invoiced quantity.
  outstanding: { item: string; qty: number }[];
}

// Decision 10: same supplier, same PO, same item and same aggregate quantity.
// Line splitting and line order are ignored, so items are summed first.
function aggregate(lines: { item: string; qty: number }[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const line of lines) totals.set(line.item, (totals.get(line.item) ?? 0) + line.qty);
  return totals;
}

function goodsSignature(invoice: Invoice): string {
  const items = [...aggregate(invoice.lines)].sort(([a], [b]) => a.localeCompare(b));
  return `${invoice.supplier_id}|${invoice.po_id}|${items.map(([item, qty]) => `${item}=${qty}`).join(",")}`;
}

// Decisions 5 and 8: every invoice that shares a signature with another one is
// a possible duplicate, and both are blocked.
function duplicatesOf(invoices: Invoice[]): Map<string, string[]> {
  const bySignature = new Map<string, Invoice[]>();
  for (const invoice of invoices) {
    const key = goodsSignature(invoice);
    bySignature.set(key, [...(bySignature.get(key) ?? []), invoice]);
  }
  const result = new Map<string, string[]>();
  for (const group of bySignature.values()) {
    if (group.length < 2) continue;
    for (const invoice of group) {
      result.set(
        invoice.invoice_no,
        group.filter((other) => other.invoice_no !== invoice.invoice_no).map((other) => other.invoice_no),
      );
    }
  }
  return result;
}

function checkInvoice(
  invoice: FactInvoice,
  facts: Facts,
  duplicates: Map<string, string[]>,
  blockedPos: ReadonlySet<string>,
  blockedRefs: ReadonlySet<string>,
): InvoiceResult {
  const reasons: string[] = [];
  const outstanding: { item: string; qty: number }[] = [];
  const lineDifferences: LineDifference[] = [];
  let needsPerson = false; // the rails: never guess, say so
  let mismatch = false;

  const po: PurchaseOrder | undefined = facts.pos.get(invoice.po_id);
  const grn: GoodsReceipt | undefined = facts.grns.get(invoice.po_id);

  if (!po) {
    needsPerson = true;
    reasons.push(`purchase order ${invoice.po_id} was not read`);
  } else if (po.supplier_id !== invoice.supplier_id) {
    needsPerson = true;
    reasons.push(`invoice supplier ${invoice.supplier_id} differs from the PO supplier ${po.supplier_id}`);
  }
  if (!grn) {
    needsPerson = true;
    reasons.push(`goods receipt for ${invoice.po_id} was not read`);
  }

  const invoicedTotals = aggregate(invoice.lines);
  const sumOfLines = invoice.lines.reduce((sum, line) => sum + line.qty * line.unit_price, 0);
  if (sumOfLines !== invoice.total) {
    needsPerson = true;
    reasons.push(`invoice total ${invoice.total} does not equal its lines (${sumOfLines})`);
  }

  // Quantities, item by item, against the goods receipt (Decisions 3, 7, 9).
  if (po && grn) {
    const receivedTotals = aggregate(grn.lines.map((l) => ({ item: l.item, qty: l.qty_received })));
    for (const [item, invoicedQty] of invoicedTotals) {
      const received = receivedTotals.get(item);
      if (received === undefined) {
        needsPerson = true;
        reasons.push(`no goods receipt line for item ${item}`);
        continue;
      }
      if (invoicedQty > received) {
        mismatch = true;
        reasons.push(`over-billing: ${item} billed ${invoicedQty}, received ${received} (Decision 7)`);
      } else if (invoicedQty < received) {
        outstanding.push({ item, qty: received - invoicedQty });
        reasons.push(`partial billing: ${item} billed ${invoicedQty} of ${received} received, ${received - invoicedQty} outstanding (Decisions 3 and 9)`);
      }
    }
  }

  // Price: PO rate times the quantity actually invoiced, then one tolerance on
  // the final total (Decisions 1 and 4). Lines are shown, not judged.
  let expectedTotal: number | null = null;
  let priceDifference: number | null = null;
  if (po) {
    const rateOf = (item: string): number | undefined => po.lines.find((l) => l.item === item)?.unit_price;
    const unknown = [...invoicedTotals.keys()].filter((item) => rateOf(item) === undefined);
    // An item with two different rates on the PO has no single rate to compare with.
    const ambiguous = [...invoicedTotals.keys()].filter(
      (item) => new Set(po.lines.filter((l) => l.item === item).map((l) => l.unit_price)).size > 1,
    );
    if (ambiguous.length > 0) {
      needsPerson = true;
      reasons.push(`item(s) on PO ${po.po_id} with more than one rate: ${ambiguous.join(", ")}`);
    } else if (unknown.length > 0) {
      needsPerson = true;
      reasons.push(`item(s) not on PO ${po.po_id}: ${unknown.join(", ")}`);
    } else {
      expectedTotal = invoice.lines.reduce((sum, line) => sum + (rateOf(line.item) ?? 0) * line.qty, 0);
      priceDifference = invoice.total - expectedTotal;
      for (const line of invoice.lines) {
        const poRate = rateOf(line.item) ?? 0;
        lineDifferences.push({
          item: line.item,
          po_rate: poRate,
          invoice_rate: line.unit_price,
          invoiced_qty: line.qty,
          difference: (line.unit_price - poRate) * line.qty,
        });
      }
      if (Math.abs(priceDifference) > PRICE_TOLERANCE_PKR) {
        mismatch = true;
        reasons.push(`price: final total is ${priceDifference > 0 ? "above" : "below"} the expected PKR ${expectedTotal} by PKR ${Math.abs(priceDifference)}, over the PKR ${PRICE_TOLERANCE_PKR} tolerance`);
      } else if (priceDifference !== 0) {
        reasons.push(`price difference PKR ${priceDifference} is within the PKR ${PRICE_TOLERANCE_PKR} tolerance and is reported`);
      }
    }
  }

  // Decision 24 (tool guard, per invoice): the PO's tool failed three times in a row, so this invoice is Needs a person.
  if (blockedPos.has(invoice.po_id)) {
    needsPerson = true;
    reasons.push(`a tool failed three times in a row for ${invoice.po_id}: blocked (Decision 24)`);
  }
  // The remote flow keys its guard by invoice_ref: the same rule, for this invoice alone.
  if (invoice.invoice_ref !== undefined && blockedRefs.has(invoice.invoice_ref)) {
    needsPerson = true;
    reasons.push(`a tool failed three times in a row for invoice ${invoice.invoice_ref}: blocked (Decision 24)`);
  }

  const copies = duplicates.get(invoice.invoice_no) ?? [];
  if (copies.length > 0) reasons.push(`possible duplicate of ${copies.join(", ")}: same supplier, PO and goods (Decisions 5, 8 and 10)`);

  // Precedence: duplicate, then rail, then mismatch, then partial, then match.
  let status: Status;
  if (copies.length > 0) status = "mismatch_possible_duplicate";
  else if (needsPerson) status = "needs_person";
  else if (mismatch) status = "mismatch";
  else if (outstanding.length > 0) status = "needs_person";
  else status = "match";

  return {
    invoice_no: invoice.invoice_no,
    supplier_id: invoice.supplier_id,
    po_id: invoice.po_id,
    total: invoice.total,
    status,
    reasons,
    expected_total: expectedTotal,
    price_difference: priceDifference,
    line_differences: lineDifferences,
    outstanding,
  };
}

// Returns one result per invoice the model read. An empty list means the
// invoice list was never read.
export function matchInvoices(
  facts: Facts,
  blockedPos: ReadonlySet<string> = new Set(),
  blockedRefs: ReadonlySet<string> = new Set(),
): InvoiceResult[] {
  const invoices = facts.invoices ?? [];
  const duplicates = duplicatesOf(invoices);
  return invoices.map((invoice) => checkInvoice(invoice, facts, duplicates, blockedPos, blockedRefs));
}

// TEST ONLY. The local tool runner that Step 02 used, kept as a regression oracle: the seed tests
// check the match rules against the seed data through the same facts. It is never imported by
// src/, so no local tool can run in the worker.
import type { CompanyData } from "../../src/data.ts";
import { GetGoodsReceiptInput, GetPurchaseOrderInput, ListOpenInvoicesInput } from "../../src/schemas.ts";
import type { Facts } from "../../src/tools.ts";

export type ToolOutcome = { ok: true; content: string } | { ok: false; error: string };
export type ToolRunner = (name: string, input: unknown) => ToolOutcome;

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "invalid input";
}

export function createToolRunner(company: CompanyData, facts: Facts): ToolRunner {
  return (name, input) => {
    switch (name) {
      case "list_open_invoices": {
        const parsed = ListOpenInvoicesInput.safeParse(input);
        if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
        facts.invoices = company.invoices;
        return { ok: true, content: JSON.stringify(company.invoices) };
      }
      case "get_purchase_order": {
        const parsed = GetPurchaseOrderInput.safeParse(input);
        if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
        const po = company.pos.find((p) => p.po_id === parsed.data.po_id);
        if (!po) return { ok: false, error: `No purchase order ${parsed.data.po_id} in this company.` };
        facts.pos.set(po.po_id, po);
        return { ok: true, content: JSON.stringify(po) };
      }
      case "get_goods_receipt": {
        const parsed = GetGoodsReceiptInput.safeParse(input);
        if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
        const grn = company.grns.find((g) => g.po_id === parsed.data.po_id);
        if (!grn) return { ok: false, error: `No goods receipt for ${parsed.data.po_id} in this company.` };
        facts.grns.set(grn.po_id, grn);
        return { ok: true, content: JSON.stringify(grn) };
      }
      default:
        return { ok: false, error: `Unknown tool ${name}.` };
    }
  };
}

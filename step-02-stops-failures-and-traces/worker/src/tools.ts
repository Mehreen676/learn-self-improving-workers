import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { CompanyData, GoodsReceipt, Invoice, PurchaseOrder } from "./data.ts";
import {
  GetGoodsReceiptInput,
  GetPurchaseOrderInput,
  ListOpenInvoicesInput,
} from "./schemas.ts";

// The facts the model collected by calling the tools. Only these facts reach
// the match rules. The model never makes the match decision.
export interface Facts {
  invoices: Invoice[] | null;
  pos: Map<string, PurchaseOrder>;
  grns: Map<string, GoodsReceipt>;
}

export function emptyFacts(): Facts {
  return { invoices: null, pos: new Map(), grns: new Map() };
}

// A snapshot of the facts at one moment. Later tool results do not change it.
export function cloneFacts(facts: Facts): Facts {
  return {
    invoices: facts.invoices === null ? null : [...facts.invoices],
    pos: new Map(facts.pos),
    grns: new Map(facts.grns),
  };
}

export type ToolOutcome = { ok: true; content: string } | { ok: false; error: string };
export type ToolRunner = (name: string, input: unknown) => ToolOutcome;

// A JSON Schema generated from the Zod schema, without the $schema line the
// API does not need.
function toolJsonSchema(schema: z.ZodType): Anthropic.Tool.InputSchema {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json as Anthropic.Tool.InputSchema;
}

export const TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: "list_open_invoices",
    description:
      "Lists the supplier invoices of the company this run is for. Call it first. It takes no input.",
    input_schema: toolJsonSchema(ListOpenInvoicesInput),
    strict: true,
  },
  {
    name: "get_purchase_order",
    description:
      "Returns one purchase order of this company: its supplier and its lines (item, qty, unit_price in PKR). Use the po_id of an invoice.",
    input_schema: toolJsonSchema(GetPurchaseOrderInput),
    strict: true,
  },
  {
    name: "get_goods_receipt",
    description:
      "Returns what the warehouse received against one purchase order: item and qty_received for each line. Use the po_id of an invoice.",
    input_schema: toolJsonSchema(GetGoodsReceiptInput),
    strict: true,
  },
];

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "invalid input";
}

// Each runner answers only for the company it was built for. A PO or receipt
// that is not in this company's data comes back as "not found".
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

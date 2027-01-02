import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { CompanySlugName } from "./schemas.ts";

// The seed files are checked with Zod when they load, so a typo in the data
// fails loudly instead of quietly changing a decision.

const Pkr = z.number().int().nonnegative();

export const SupplierSchema = z
  .object({ supplier_id: z.string(), name: z.string(), city: z.string() })
  .strict();

export const PurchaseOrderSchema = z
  .object({
    po_id: z.string(),
    supplier_id: z.string(),
    date: z.string(),
    lines: z.array(z.object({ item: z.string(), qty: z.number().int().positive(), unit_price: Pkr }).strict()),
  })
  .strict();

export const GoodsReceiptSchema = z
  .object({
    grn_id: z.string(),
    po_id: z.string(),
    date: z.string(),
    lines: z.array(z.object({ item: z.string(), qty_received: z.number().int().nonnegative() }).strict()),
  })
  .strict();

export const InvoiceSchema = z
  .object({
    invoice_no: z.string(),
    supplier_id: z.string(),
    po_id: z.string(),
    date: z.string(),
    lines: z.array(z.object({ item: z.string(), qty: z.number().int().positive(), unit_price: Pkr }).strict()),
    total: Pkr,
  })
  .strict();

export const CreditNoteSchema = z
  .object({
    form: z.string(),
    credit_no: z.string(),
    from_supplier: z.string(),
    date: z.string(),
    against_invoice: z.string(),
    credit_value: Pkr,
    reason_written_by_supplier: z.string(),
  })
  .strict();

export type Supplier = z.infer<typeof SupplierSchema>;
export type PurchaseOrder = z.infer<typeof PurchaseOrderSchema>;
export type GoodsReceipt = z.infer<typeof GoodsReceiptSchema>;
export type Invoice = z.infer<typeof InvoiceSchema>;
export type CreditNote = z.infer<typeof CreditNoteSchema>;

export interface CompanyData {
  slug: CompanySlugName;
  suppliers: Supplier[];
  pos: PurchaseOrder[];
  grns: GoodsReceipt[];
  invoices: Invoice[];
  credits: CreditNote[];
}

export interface LoadOptions {
  dataDir?: string;
  onRead?: (path: string) => void;
}

const defaultDataDir = fileURLToPath(new URL("../data", import.meta.url));

// Reads only the folder of the one company asked for. The other company's
// folder is never opened.
export function loadCompany(slug: CompanySlugName, options: LoadOptions = {}): CompanyData {
  const root = join(options.dataDir ?? defaultDataDir, slug);
  const read = (file: string): unknown => {
    const path = join(root, file);
    options.onRead?.(path);
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  };
  return {
    slug,
    suppliers: z.array(SupplierSchema).parse(read("suppliers.json")),
    pos: z.array(PurchaseOrderSchema).parse(read("purchase-orders.json")),
    grns: z.array(GoodsReceiptSchema).parse(read("goods-receipts.json")),
    invoices: z.array(InvoiceSchema).parse(read("invoices.json")),
    credits: z.array(CreditNoteSchema).parse(read("credit-notes.json")),
  };
}

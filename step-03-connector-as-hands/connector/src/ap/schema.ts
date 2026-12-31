/**
 * Zod schemas: the approved seed shape, the trusted import input, currency configuration,
 * and the exact input of each of the four read-only tools. Every tool input is strict,
 * so an org_id or company field in the input is rejected, never used.
 */
import { z } from "zod";

// ---- Seed (as in the approved synthetic files) ----------------------------------------
export const SeedSupplier = z.object({ supplier_id: z.string().min(1), name: z.string().min(1), city: z.string().optional() }).strict();
export const SeedLine = z.object({ item: z.string().min(1), qty: z.number().nonnegative(), unit_price: z.number().nonnegative() }).strict();
export const SeedPurchaseOrder = z.object({ po_id: z.string().min(1), supplier_id: z.string().min(1), date: z.string().min(1), lines: z.array(SeedLine).min(1) }).strict();
export const SeedReceiptLine = z.object({ item: z.string().min(1), qty_received: z.number().nonnegative() }).strict();
export const SeedGoodsReceipt = z.object({ grn_id: z.string().min(1), po_id: z.string().min(1), date: z.string().min(1), lines: z.array(SeedReceiptLine).min(1) }).strict();
export const SeedInvoice = z.object({ invoice_no: z.string().min(1), supplier_id: z.string().min(1), po_id: z.string().min(1), date: z.string().min(1), lines: z.array(SeedLine).min(1), total: z.number().nonnegative() }).strict();
export const SeedCredit = z.object({
  form: z.string().min(1), credit_no: z.string().min(1), from_supplier: z.string().min(1), date: z.string().min(1),
  against_invoice: z.string().min(1), credit_value: z.number().nonnegative(), reason_written_by_supplier: z.string(),
}).strict();
export const SeedBundle = z.object({
  suppliers: z.array(SeedSupplier),
  purchaseOrders: z.array(SeedPurchaseOrder),
  goodsReceipts: z.array(SeedGoodsReceipt),
  invoices: z.array(SeedInvoice),
  credits: z.array(SeedCredit),
}).strict();
export type SeedBundle = z.infer<typeof SeedBundle>;

// ---- Company configuration: explicit, validated, never inferred ------------------------
export const CompanyConfig = z.object({ currency_code: z.string().regex(/^[A-Z]{3}$/) }).strict();
export type CompanyConfig = z.infer<typeof CompanyConfig>;

// ---- Read-only tool inputs ------------------------------------------------------------
export const ListOpenInvoicesInput = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(64).optional(),
}).strict();
export const GetInvoiceInput = z.object({ invoice_ref: z.string().min(1).max(128) }).strict();
export const GetPurchaseOrderInput = z.object({ po_id: z.string().min(1).max(128) }).strict();
export const GetGoodsReceiptInput = z.object({ po_id: z.string().min(1).max(128) }).strict();

export const AP_TOOL_NAMES = ["list_open_invoices", "get_invoice", "get_purchase_order", "get_goods_receipt"] as const;
export type ApToolName = (typeof AP_TOOL_NAMES)[number];

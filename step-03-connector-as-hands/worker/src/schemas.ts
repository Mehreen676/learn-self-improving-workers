import { z } from "zod";

// Every tool input is a Zod 4 schema: one source for the TypeScript type,
// the runtime check and the JSON Schema the model sees. Strict objects refuse
// any field the schema does not name.

export const COMPANY_SLUGS = ["karachi-foods", "lahore-traders"] as const;
export const CompanySlug = z.enum(COMPANY_SLUGS);
export type CompanySlugName = z.infer<typeof CompanySlug>;

export const PoId = z
  .string()
  .regex(/^PO-(KF|LT)-\d{3}$/, "must look like PO-KF-001 or PO-LT-001")
  .describe("The purchase order id from an invoice, such as PO-KF-001.");

export const ListOpenInvoicesInput = z.object({}).strict();

export const GetPurchaseOrderInput = z
  .object({ po_id: PoId })
  .strict();

export const GetGoodsReceiptInput = z
  .object({ po_id: PoId })
  .strict();

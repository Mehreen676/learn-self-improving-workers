// TEST ONLY. Connector results shaped like the connector's own outputs (ap/tools.ts), with values
// chosen so that one invoice matches its PO and goods receipt. No real identifier appears here.

export const LIST_ONE = {
  invoices: [
    {
      invoice_ref: "REF-1",
      source_invoice_no: "INV-KF-3001",
      supplier_invoice_number: null,
      missing_supplier_invoice_number: true,
      supplier_id: "S-101",
      supplier_name: "Supplier one",
      po_id: "PO-KF-001",
      invoice_date: "2026-11-07",
      total_amount: 168000,
      line_count: 1,
      review_status: "available_for_review",
    },
  ],
  next_cursor: null,
};

export const DETAIL_ONE = {
  invoice_ref: "REF-1",
  source_invoice_no: "INV-KF-3001",
  supplier_invoice_number: null,
  missing_supplier_invoice_number: true,
  supplier_id: "S-101",
  supplier_name: "Supplier one",
  po_id: "PO-KF-001",
  invoice_date: "2026-11-07",
  total_amount: 168000,
  lines: [{ line_no: 1, item: "FLOUR-50KG", qty: 40, unit_price: 4200 }],
  credits: [],
};

export const PO_ONE = {
  po_id: "PO-KF-001",
  supplier_id: "S-101",
  supplier_name: "Supplier one",
  po_date: "2026-11-02",
  lines: [{ line_no: 1, item: "FLOUR-50KG", ordered_qty: 40, unit_price: 4200 }],
};

export const GRN_ONE = {
  po_id: "PO-KF-001",
  receipts: [
    {
      grn_id: "GRN-KF-001",
      receipt_date: "2026-11-04",
      lines: [{ line_no: 1, item: "FLOUR-50KG", qty_received: 40, reason_code: null }],
    },
  ],
};

// A second invoice on its own PO, for guard tests.
export const LIST_TWO = {
  invoices: [
    ...LIST_ONE.invoices,
    {
      invoice_ref: "REF-2",
      source_invoice_no: "INV-KF-3002",
      supplier_invoice_number: null,
      missing_supplier_invoice_number: true,
      supplier_id: "S-102",
      supplier_name: "Supplier two",
      po_id: "PO-KF-002",
      invoice_date: "2026-11-08",
      total_amount: 260000,
      line_count: 1,
      review_status: "available_for_review",
    },
  ],
  next_cursor: null,
};

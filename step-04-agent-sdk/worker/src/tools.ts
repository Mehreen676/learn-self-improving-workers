import type { GoodsReceipt, Invoice, PurchaseOrder } from "./data.ts";

// The facts the connector's tool results gave the run. Only these facts reach the match rules.
// The model never makes the match decision, and no local tool runs: every fact comes from a
// successful result of the connector, through remote-facts.ts.

// An invoice's detail (from get_invoice). The invoice_ref is the connector's key for it.
export interface FactInvoice extends Invoice {
  invoice_ref?: string;
}

// An invoice from the connector's list (header only: the lines come from get_invoice).
export interface ListedInvoice {
  invoice_ref: string;
  invoice_no: string;
  supplier_id: string;
  po_id: string;
  date: string;
  total: number;
}

// A supplier credit as the connector reports it. It never reduces an invoice (Decision 6).
export interface Credit {
  credit_ref: string;
  credit_no: string;
  credit_value: number;
  credit_status: string;
}

export interface Facts {
  invoices: FactInvoice[] | null;
  pos: Map<string, PurchaseOrder>;
  grns: Map<string, GoodsReceipt>;
  // The connector's list of this company's invoices. Null if the list was never read.
  listed: ListedInvoice[] | null;
  // True when the list reported a next page: the list is then incomplete, and the run cannot finish.
  listIncomplete: boolean;
  // Credits keyed by the invoice_ref they were reported on.
  credits: Map<string, Credit[]>;
}

export function emptyFacts(): Facts {
  return { invoices: null, pos: new Map(), grns: new Map(), listed: null, listIncomplete: false, credits: new Map() };
}

// A snapshot of the facts at one moment. Later tool results do not change it.
export function cloneFacts(facts: Facts): Facts {
  return {
    invoices: facts.invoices === null ? null : facts.invoices.map((invoice) => ({ ...invoice, lines: [...invoice.lines] })),
    pos: new Map(facts.pos),
    grns: new Map(facts.grns),
    listed: facts.listed === null ? null : facts.listed.map((invoice) => ({ ...invoice })),
    listIncomplete: facts.listIncomplete,
    credits: new Map([...facts.credits].map(([ref, list]) => [ref, list.map((credit) => ({ ...credit }))])),
  };
}

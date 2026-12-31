// The acceptance check: a triage may be handed over only if every expected invoice was processed
// exactly once. A limit that stopped the run does not count as done, so this check runs on its own.

export interface ProcessedInvoice {
  invoice_no: string;
  status: string;
}

export interface AcceptanceResult {
  accepted: boolean;
  missing: string[];
  duplicated: string[];
  unexpected: string[];
  reasons: string[];
}

export function checkAcceptance(expected: readonly string[], processed: readonly ProcessedInvoice[]): AcceptanceResult {
  const expectedSet = new Set(expected);
  const counts = new Map<string, number>();
  for (const row of processed) counts.set(row.invoice_no, (counts.get(row.invoice_no) ?? 0) + 1);

  const missing = [...expectedSet].filter((invoice) => !counts.has(invoice)).sort();
  const duplicated = [...counts].filter(([invoice, n]) => expectedSet.has(invoice) && n > 1).map(([invoice]) => invoice).sort();
  const unexpected = [...counts.keys()].filter((invoice) => !expectedSet.has(invoice)).sort();

  const reasons: string[] = [];
  if (missing.length > 0) reasons.push(`skipped: ${missing.join(", ")}`);
  if (duplicated.length > 0) reasons.push(`repeated: ${duplicated.join(", ")}`);
  if (unexpected.length > 0) reasons.push(`not in the expected list: ${unexpected.join(", ")}`);
  return { accepted: reasons.length === 0, missing, duplicated, unexpected, reasons };
}

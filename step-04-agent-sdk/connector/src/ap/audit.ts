/**
 * Machine audit for AP actions. Written inside the same transaction as the action, so an audit
 * failure aborts the action (fail closed). Detail holds identifiers, counts and result status only:
 * never free text, reasons, secrets or complete tool responses.
 */
import type { ApTx } from "./db";

export interface ClientAuditRecord {
	orgId: string;
	clientId: string;
	tool: string;
	result: "ok" | "error";
	detail: Record<string, unknown>;
}

export async function writeClientAudit(tx: ApTx, record: ClientAuditRecord): Promise<void> {
	await tx.query(
		`INSERT INTO audit_log (org_id, user_id, actor_type, client_id, tool, result, detail)
		 VALUES ($1, NULL, 'client', $2, $3, $4, $5)`,
		[record.orgId, record.clientId, record.tool, record.result, JSON.stringify(record.detail)],
	);
}

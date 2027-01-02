/**
 * The MCP server for a verified MACHINE client: exactly the four read-only AP tools.
 * Used only when the token is a machine token. The organisation comes from the verified
 * identity, never from tool input. Each tool checks mcp:read before doing any work.
 * User tokens keep their existing server (see src/index.ts).
 */
import { McpServer } from "@modelcontextprotocol/server";
import { scopeError } from "../security";
import type { ApDb } from "./db";
import { GetGoodsReceiptInput, GetInvoiceInput, GetPurchaseOrderInput, ListOpenInvoicesInput } from "./schema";
import { runApTool } from "./tools";

export interface ApMachineIdentity {
	orgId: string;
	clientId: string;
	scopes: string[];
}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

function refusal(message: string) {
	return { content: [{ type: "text" as const, text: message }], isError: true };
}

export function createApMcpServer(args: { identity: ApMachineIdentity; apDb: ApDb }): McpServer {
	const server = new McpServer({ name: "lsiw-step-04-connector", version: "1.0.0" });
	const ctx = { orgId: args.identity.orgId, clientId: args.identity.clientId };

	server.registerTool(
		"list_open_invoices",
		{
			title: "List invoices available for review",
			description:
				"Lists every imported supplier invoice of this company that is available for worker review. 'Open' means available for review, not necessarily unpaid. Source invoice numbers are returned unchanged; invoices with no supplier invoice number are marked as missing it.",
			inputSchema: ListOpenInvoicesInput,
			annotations: READ_ONLY,
		},
		async (input: unknown) => runTool("list_open_invoices", input),
	);
	server.registerTool(
		"get_invoice",
		{
			title: "Get one invoice",
			description: "Returns one invoice of this company with its lines, totals and linked credits. Takes an invoice_ref from list_open_invoices.",
			inputSchema: GetInvoiceInput,
			annotations: READ_ONLY,
		},
		async (input: unknown) => runTool("get_invoice", input),
	);
	server.registerTool(
		"get_purchase_order",
		{
			title: "Get one purchase order",
			description: "Returns one purchase order of this company with its lines.",
			inputSchema: GetPurchaseOrderInput,
			annotations: READ_ONLY,
		},
		async (input: unknown) => runTool("get_purchase_order", input),
	);
	server.registerTool(
		"get_goods_receipt",
		{
			title: "Get goods receipts for a purchase order",
			description: "Returns the goods receipts of one purchase order of this company, with each line's latest reason code.",
			inputSchema: GetGoodsReceiptInput,
			annotations: READ_ONLY,
		},
		async (input: unknown) => runTool("get_goods_receipt", input),
	);

	async function runTool(name: string, input: unknown) {
		const denied = scopeError(name, args.identity.scopes);
		if (denied) return refusal(denied);
		try {
			const out = await runApTool(args.apDb, ctx, name, input);
			if (!out.ok) return { content: [{ type: "text" as const, text: JSON.stringify({ error: out.error }) }], isError: true };
			return { content: [{ type: "text" as const, text: JSON.stringify(out.result) }] };
		} catch {
			// Fail closed without leaking internals.
			return refusal("The request was refused.");
		}
	}

	return server;
}

import { CONNECTOR_TOOLS } from "./mcp-connector.ts";
import { isFullMatch } from "./propose.ts";

// The permission gate, called by the SDK before each tool call that no earlier rule decided.
// Deny by default: only the connector's four read-only tools and the proposal tool are allowed.

export const CONNECTOR_SERVER_NAME = "ap-connector";
export const PROPOSE_SERVER_NAME = "stockroom";
export const PROPOSE_TOOL_NAME = "propose_ready_to_pay";

export const CONNECTOR_TOOL_IDS: readonly string[] = CONNECTOR_TOOLS.map((t) => `mcp__${CONNECTOR_SERVER_NAME}__${t}`);
export const PROPOSE_TOOL_ID = `mcp__${PROPOSE_SERVER_NAME}__${PROPOSE_TOOL_NAME}`;
export const ALLOWED_TOOL_IDS: readonly string[] = [...CONNECTOR_TOOL_IDS, PROPOSE_TOOL_ID];

// No tool takes a company or a user from the model. A call that names one is refused.
const FORBIDDEN_INPUT_KEYS = ["company", "company_id", "org_id", "orgId", "user_id", "userId", "tenant", "tenant_id"];

export interface GateContext {
  // The triage status of each invoice in this run, keyed by invoice number.
  statusByInvoice: ReadonlyMap<string, string>;
}

export type GateDecision = { behavior: "allow" } | { behavior: "deny"; message: string };

const allow: GateDecision = { behavior: "allow" };
const deny = (message: string): GateDecision => ({ behavior: "deny", message });

export function decideToolUse(toolName: string, input: Record<string, unknown>, ctx: GateContext): GateDecision {
  if (!ALLOWED_TOOL_IDS.includes(toolName)) return deny(`${toolName} is not allowed in this worker`);
  if (Object.keys(input).some((key) => FORBIDDEN_INPUT_KEYS.includes(key))) {
    return deny("a tool may not name a company or a user; the company comes from the connector's token");
  }
  if (toolName === PROPOSE_TOOL_ID) {
    const invoice = typeof input.invoice_no === "string" ? input.invoice_no : "";
    const status = ctx.statusByInvoice.get(invoice);
    if (status === undefined) return deny("this invoice is not in the run, so it cannot be proposed");
    if (!isFullMatch(status)) return deny("only a full match may be proposed for payment");
  }
  return allow;
}

import { CONNECTOR_TOOLS } from "./mcp-connector.ts";
import { isFullMatch } from "./propose.ts";

// The permission gate. The SDK calls it (canUseTool) before every tool call that no rule allowed.
// Deny by default. Only the connector's four read-only tools and the proposal tool can pass, and
// only from the servers this worker declares. Step 04 keeps `allowedTools` empty, so these five
// calls also reach this gate (see sdk-options.ts).

export const CONNECTOR_SERVER_NAME = "ap-connector";
export const PROPOSE_SERVER_NAME = "stockroom";
export const PROPOSE_TOOL_NAME = "propose_ready_to_pay";

export const CONNECTOR_TOOL_IDS: readonly string[] = CONNECTOR_TOOLS.map((t) => `mcp__${CONNECTOR_SERVER_NAME}__${t}`);
export const PROPOSE_TOOL_ID = `mcp__${PROPOSE_SERVER_NAME}__${PROPOSE_TOOL_NAME}`;
export const ALLOWED_TOOL_IDS: readonly string[] = [...CONNECTOR_TOOL_IDS, PROPOSE_TOOL_ID];

// No tool takes a company or a user from the model. A call that names one is refused.
const FORBIDDEN_INPUT_KEYS = ["company", "company_id", "org_id", "orgId", "user_id", "userId", "tenant", "tenant_id"];

// The SDK's `mcpServer.source` says where a server came from. Names are not trusted (the SDK docs
// say to key trust on `source`). A server loaded from a settings file is never ours.
const FILE_SOURCES = ["user", "project", "local", "plugin", "managed"];

export interface GateContext {
  // The triage status of each invoice in this run, keyed by invoice number. Set by code, never by the model.
  statusByInvoice: ReadonlyMap<string, string>;
}

export interface GateServer {
  name: string;
  source: string;
}

export type GateDecision = { behavior: "allow" } | { behavior: "deny"; message: string };

const allow: GateDecision = { behavior: "allow" };
const deny = (message: string): GateDecision => ({ behavior: "deny", message });

export function decideToolUse(
  toolName: string,
  input: Record<string, unknown>,
  ctx: GateContext,
  server: GateServer | undefined,
): GateDecision {
  if (!ALLOWED_TOOL_IDS.includes(toolName)) return deny(`${toolName} is not allowed in this worker`);
  // Fail closed: an allowed tool with no server information is refused.
  if (server === undefined) return deny(`${toolName} came without its server, so it cannot be checked`);
  if (server.name === PROPOSE_SERVER_NAME && server.source !== "sdk") {
    return deny("the proposal server must be the one this worker registers in-process");
  }
  if (server.name === CONNECTOR_SERVER_NAME && FILE_SOURCES.includes(server.source)) {
    return deny("the connector server must be the one this worker declares, not one from a settings file");
  }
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

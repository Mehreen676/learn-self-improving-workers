// Step 03, step 7: the worker's request to the connector through the Messages API's MCP connector,
// and the span records for each server-side tool call. Nothing here calls the API or the connector.
//
// Request shape (Anthropic MCP connector docs, checked in this step):
// - mcp_servers holds the server definition: type "url", url, name, authorization_token.
// - tools holds one mcp_toolset for that server. default_config.enabled is false, and each of the
//   four approved tools is enabled on its own in configs.
// - The beta header is sent alone: only one MCP client beta header per request.

import { summarizeToolInput } from "./trace.ts";

/** The connector's four read-only tools. The worker allows exactly these, and no local tools. */
export const CONNECTOR_TOOLS = ["list_open_invoices", "get_invoice", "get_purchase_order", "get_goods_receipt"] as const;

/** The name the worker gives the connector server inside the request. */
export const CONNECTOR_SERVER_NAME = "ap-connector";

/** The one MCP client beta header the worker sends (Anthropic MCP connector docs, the current beta). */
export const MCP_CLIENT_BETA = "mcp-client-2026-11-21";

/** The server definition in mcp_servers. The token is sent to the platform in this definition only. */
export interface ConnectorServerDefinition {
  name: string;
  type: "url";
  url: string;
  authorization_token: string;
}

/** The one toolset in tools: nothing is enabled by default, and each approved tool is enabled by name. */
export interface ConnectorToolset {
  type: "mcp_toolset";
  mcp_server_name: string;
  default_config: { enabled: false };
  configs: Record<(typeof CONNECTOR_TOOLS)[number], { enabled: true }>;
}

function assertConnectorUrl(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("The connector URL is not a valid URL.");
  }
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) {
    throw new Error("The connector URL must use HTTPS (plain HTTP is allowed only for localhost).");
  }
}

/** The connector server the worker declares: its /mcp URL and the worker's service token. */
export function connectorServer(options: { url: string; accessToken: string }): ConnectorServerDefinition {
  assertConnectorUrl(options.url);
  if (!options.accessToken) throw new Error("The connector needs the worker's service token.");
  return {
    name: CONNECTOR_SERVER_NAME,
    type: "url",
    url: options.url,
    authorization_token: options.accessToken,
  };
}

/** The one toolset for that server: off by default, with exactly the four approved tools on. */
export function connectorToolset(): ConnectorToolset {
  const configs = {} as ConnectorToolset["configs"];
  for (const tool of CONNECTOR_TOOLS) configs[tool] = { enabled: true };
  return { type: "mcp_toolset", mcp_server_name: CONNECTOR_SERVER_NAME, default_config: { enabled: false }, configs };
}

/** The request fields that route the worker through the connector. No local tools are added. */
export function connectorRequestFields(server: ConnectorServerDefinition): {
  mcp_servers: [ConnectorServerDefinition];
  tools: [ConnectorToolset];
} {
  return { mcp_servers: [server], tools: [connectorToolset()] };
}

/** The shape of one content block in a response, as far as the spans and the loop need it. */
export interface ResponseBlock {
  type: string;
  id?: string;
  tool_use_id?: string;
  name?: string;
  server_name?: string;
  input?: unknown;
  is_error?: boolean;
  content?: unknown;
}

/** One server-side tool call, as a span record. The raw result is never included. */
export interface ConnectorToolSpan {
  toolName: string;
  serverName: string;
  toolUseId: string;
  inputSummary: string;
  outcome: "ok" | "error" | "missing_result" | "not_allowed";
}

/**
 * Pairs each mcp_tool_use block with its mcp_tool_result by id, and returns one span record per call.
 * A call with no result is "missing_result". A call to a tool that is not on the allow list, or to a
 * server that is not the connector, is "not_allowed" and is never counted as a success.
 */
export function connectorToolSpans(blocks: readonly ResponseBlock[]): ConnectorToolSpan[] {
  const results = new Map<string, ResponseBlock>();
  for (const block of blocks) {
    if (block.type === "mcp_tool_result" && block.tool_use_id) results.set(block.tool_use_id, block);
  }
  const spans: ConnectorToolSpan[] = [];
  for (const block of blocks) {
    if (block.type !== "mcp_tool_use") continue;
    const toolName = block.name ?? "";
    const serverName = block.server_name ?? "";
    const toolUseId = block.id ?? "";
    const allowed = serverName === CONNECTOR_SERVER_NAME && (CONNECTOR_TOOLS as readonly string[]).includes(toolName);
    const result = results.get(toolUseId);
    let outcome: ConnectorToolSpan["outcome"];
    if (!allowed) outcome = "not_allowed";
    else if (!result) outcome = "missing_result";
    else outcome = result.is_error === true ? "error" : "ok";
    spans.push({
      toolName,
      serverName,
      toolUseId,
      inputSummary: summarizeToolInput(block.input),
      outcome,
    });
  }
  return spans;
}

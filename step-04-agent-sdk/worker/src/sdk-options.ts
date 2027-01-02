import { BUILTIN_TOOL_NAMES, type CanUseTool, type McpSdkServerConfigWithInstance, type Options } from "@anthropic-ai/claude-agent-sdk";
import { CONNECTOR_SERVER_NAME, PROPOSE_SERVER_NAME } from "./gate.ts";

// The options for the Agent SDK. Three settings keep every tool call behind canUseTool (the gate):
// - `allowedTools` is empty. A tool in this list runs without asking canUseTool, so the five worker
//   tools are not listed here. Documented: canUseTool is called for each tool no earlier rule decided.
// - `tools: []` and `disallowedTools` remove every built-in tool from the model's context.
// - `settingSources: []` loads no user, project or local settings. Those files can add hooks and allow
//   rules, which would run tools without the gate. Documented: all sources load by default.

export interface SdkOptionsInput {
  connectorUrl: string;
  // The company token. It is placed only in the connector server's Authorization header.
  connectorToken: string;
  proposeServer: McpSdkServerConfigWithInstance;
  canUseTool: CanUseTool;
  maxTurns: number;
  maxBudgetUsd: number;
  // The session to continue after a person's decision (the session id from an earlier run).
  resume?: string;
}

export function buildSdkOptions(input: SdkOptionsInput): Options {
  return {
    tools: [],
    disallowedTools: [...BUILTIN_TOOL_NAMES],
    allowedTools: [],
    settingSources: [],
    mcpServers: {
      [CONNECTOR_SERVER_NAME]: {
        type: "http",
        url: input.connectorUrl,
        headers: { Authorization: `Bearer ${input.connectorToken}` },
      },
      [PROPOSE_SERVER_NAME]: input.proposeServer,
    },
    canUseTool: input.canUseTool,
    maxTurns: input.maxTurns,
    maxBudgetUsd: input.maxBudgetUsd,
    permissionMode: "default",
    ...(input.resume !== undefined ? { resume: input.resume } : {}),
  };
}

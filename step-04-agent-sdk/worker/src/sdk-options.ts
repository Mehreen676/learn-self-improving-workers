import { BUILTIN_TOOL_NAMES, type CanUseTool, type McpSdkServerConfigWithInstance, type Options } from "@anthropic-ai/claude-agent-sdk";
import { ALLOWED_TOOL_IDS, CONNECTOR_SERVER_NAME, PROPOSE_SERVER_NAME } from "./gate.ts";

// The options for the Agent SDK. Built-in tools are removed from the model's context (disallowedTools),
// the four connector tools and the proposal tool are auto-allowed (allowedTools), and every other call
// goes through canUseTool, which denies it. Whether the SDK also needs a `tools` restriction is not
// documented, so this step does not rely on one (see NOTES.md).

export interface SdkOptionsInput {
  connectorUrl: string;
  // The company token. It is placed only in the connector server's Authorization header.
  connectorToken: string;
  proposeServer: McpSdkServerConfigWithInstance;
  canUseTool: CanUseTool;
  maxTurns: number;
  maxBudgetUsd: number;
}

export function buildSdkOptions(input: SdkOptionsInput): Options {
  return {
    disallowedTools: [...BUILTIN_TOOL_NAMES],
    allowedTools: [...ALLOWED_TOOL_IDS],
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
  };
}

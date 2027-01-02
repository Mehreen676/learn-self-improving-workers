import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_TOOL_NAMES } from "@anthropic-ai/claude-agent-sdk";
import { buildSdkOptions } from "../src/sdk-options.ts";
import { ALLOWED_TOOL_IDS, CONNECTOR_SERVER_NAME, PROPOSE_SERVER_NAME } from "../src/gate.ts";

// A stand-in for the in-process proposal server. The options builder never inspects it.
const fakeProposeServer = { type: "sdk", name: PROPOSE_SERVER_NAME, instance: {} } as never;
const canUseTool = async () => ({ behavior: "deny" as const, message: "test" });
const TOKEN = "test-token-not-real-0123456789";

function build() {
  return buildSdkOptions({
    connectorUrl: "https://connector.example.invalid/mcp",
    connectorToken: TOKEN,
    proposeServer: fakeProposeServer,
    canUseTool,
    maxTurns: 20,
    maxBudgetUsd: 11,
  });
}

test("every built-in SDK tool is removed from the model's context", () => {
  const options = build();
  assert.ok(BUILTIN_TOOL_NAMES.length > 0, "the SDK exports its built-in tool names");
  for (const name of BUILTIN_TOOL_NAMES) assert.ok(options.disallowedTools?.includes(name), `${name} is disallowed`);
});

test("no tool is auto-allowed, so every worker tool call reaches the permission callback", () => {
  const options = build();
  assert.deepEqual(options.allowedTools, [], "allowedTools is empty");
  for (const id of ALLOWED_TOOL_IDS) assert.ok(!((options.allowedTools ?? []) as string[]).includes(id), `${id} is not auto-allowed`);
});

test("no built-in tool is in the model context: tools is empty and every built-in is disallowed", () => {
  const options = build();
  assert.deepEqual(options.tools, []);
  assert.equal(options.allowedTools?.some((name) => (BUILTIN_TOOL_NAMES as readonly string[]).includes(name)), false);
});

test("no settings file is loaded, so no hook or allow rule from a file can run a tool without the gate", () => {
  assert.deepEqual(build().settingSources, []);
});

test("a resume id is passed only when one is given", () => {
  assert.equal("resume" in build(), false);
  const resumed = buildSdkOptions({
    connectorUrl: "https://connector.example.invalid/mcp", connectorToken: TOKEN, proposeServer: fakeProposeServer,
    canUseTool, maxTurns: 20, maxBudgetUsd: 11, resume: "session-abc",
  });
  assert.equal(resumed.resume, "session-abc");
});

test("the connector is reached over HTTP with the company token only in its Authorization header", () => {
  const options = build();
  const connector = options.mcpServers?.[CONNECTOR_SERVER_NAME] as { type: string; url: string; headers: Record<string, string> };
  assert.equal(connector.type, "http");
  assert.equal(connector.url, "https://connector.example.invalid/mcp");
  assert.equal(connector.headers.Authorization, `Bearer ${TOKEN}`);
  const withoutHeaders = JSON.stringify({ ...options, mcpServers: undefined });
  assert.equal(withoutHeaders.includes(TOKEN), false, "the token appears nowhere else in the options");
});

test("the proposal tool is served by the in-process server, under its own name", () => {
  const options = build();
  assert.equal(options.mcpServers?.[PROPOSE_SERVER_NAME], fakeProposeServer);
});

test("every call that is not decided earlier goes to the permission callback", () => {
  const options = build();
  assert.equal(options.canUseTool, canUseTool);
  assert.equal(options.permissionMode, "default");
});

test("the turn limit and the cost cap are passed to the SDK", () => {
  const options = build();
  assert.equal(options.maxTurns, 20);
  assert.equal(options.maxBudgetUsd, 11);
});

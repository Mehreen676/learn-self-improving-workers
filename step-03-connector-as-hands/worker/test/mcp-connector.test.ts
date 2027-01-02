import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONNECTOR_SERVER_NAME,
  CONNECTOR_TOOLS,
  connectorRequestFields,
  connectorServer,
  connectorToolSpans,
} from "../src/mcp-connector.ts";

// TEST values only. No real token appears here.
const TEST_TOKEN = ["test", "service", "token"].join("-");
const CONNECTOR_URL = "https://connector.example.invalid/mcp";

test("the connector server carries the URL and the token, and no tool list (the toolset holds the tools)", () => {
  const server = connectorServer({ url: CONNECTOR_URL, accessToken: TEST_TOKEN });
  assert.equal(server.type, "url");
  assert.equal(server.name, CONNECTOR_SERVER_NAME);
  assert.equal(server.url, CONNECTOR_URL);
  assert.equal(server.authorization_token, TEST_TOKEN);
  assert.equal("tool_configuration" in server, false, "the obsolete tool_configuration is not part of the server");
});

test("the toolset enables exactly the four read-only tools one by one, and is off by default", () => {
  const fields = connectorRequestFields(connectorServer({ url: CONNECTOR_URL, accessToken: TEST_TOKEN }));
  const [toolset] = fields.tools;
  assert.equal(toolset.type, "mcp_toolset");
  assert.equal(toolset.mcp_server_name, CONNECTOR_SERVER_NAME);
  assert.deepEqual(toolset.default_config, { enabled: false });
  assert.deepEqual(Object.keys(toolset.configs).sort(), [...CONNECTOR_TOOLS].sort());
  assert.deepEqual([...CONNECTOR_TOOLS], ["list_open_invoices", "get_invoice", "get_purchase_order", "get_goods_receipt"]);
  for (const tool of CONNECTOR_TOOLS) assert.deepEqual(toolset.configs[tool], { enabled: true });
});

test("the request carries one connector server, one toolset, and no local tools", () => {
  const fields = connectorRequestFields(connectorServer({ url: CONNECTOR_URL, accessToken: TEST_TOKEN }));
  assert.equal(fields.mcp_servers.length, 1);
  assert.equal(fields.tools.length, 1);
});

test("the connector URL must be HTTPS, except a localhost emulator", () => {
  assert.doesNotThrow(() => connectorServer({ url: "http://localhost:8787/mcp", accessToken: TEST_TOKEN }));
  assert.throws(() => connectorServer({ url: "http://connector.example.invalid/mcp", accessToken: TEST_TOKEN }), /must use HTTPS/);
  assert.throws(() => connectorServer({ url: "not a url", accessToken: TEST_TOKEN }), /not a valid URL/);
});

test("a missing service token is refused", () => {
  assert.throws(() => connectorServer({ url: CONNECTOR_URL, accessToken: "" }), /needs the worker's service token/);
});

test("spans pair each server-side call with its result, and report success or error", () => {
  const spans = connectorToolSpans([
    { type: "mcp_tool_use", id: "t1", name: "list_open_invoices", server_name: CONNECTOR_SERVER_NAME, input: { limit: 25 } },
    { type: "mcp_tool_result", tool_use_id: "t1", is_error: false },
    { type: "mcp_tool_use", id: "t2", name: "get_invoice", server_name: CONNECTOR_SERVER_NAME, input: { invoice_ref: "x" } },
    { type: "mcp_tool_result", tool_use_id: "t2", is_error: true },
  ]);
  assert.deepEqual(
    spans.map((s) => [s.toolName, s.outcome]),
    [
      ["list_open_invoices", "ok"],
      ["get_invoice", "error"],
    ],
  );
});

test("a call with no result is a missing result, never a success", () => {
  const spans = connectorToolSpans([
    { type: "mcp_tool_use", id: "t9", name: "get_purchase_order", server_name: CONNECTOR_SERVER_NAME, input: { po_id: "PO-KF-001" } },
  ]);
  assert.equal(spans[0]?.outcome, "missing_result");
});

test("a call to a tool outside the allow list, or to another server, is not allowed", () => {
  const spans = connectorToolSpans([
    { type: "mcp_tool_use", id: "a", name: "reserve_space", server_name: CONNECTOR_SERVER_NAME, input: {} },
    { type: "mcp_tool_use", id: "b", name: "list_open_invoices", server_name: "some-other-server", input: {} },
    { type: "mcp_tool_result", tool_use_id: "a", is_error: false },
    { type: "mcp_tool_result", tool_use_id: "b", is_error: false },
  ]);
  assert.deepEqual(spans.map((s) => s.outcome), ["not_allowed", "not_allowed"]);
});

test("a span never carries the raw result, the token, or a company id from the input", () => {
  const server = connectorServer({ url: CONNECTOR_URL, accessToken: TEST_TOKEN });
  const spans = connectorToolSpans([
    {
      type: "mcp_tool_use",
      id: "t1",
      name: "get_invoice",
      server_name: CONNECTOR_SERVER_NAME,
      input: { invoice_ref: "REF-1", org_id: "TEST-ONLY-org-karachi-foods" },
    },
    { type: "mcp_tool_result", tool_use_id: "t1", is_error: false },
  ]);
  const serialised = JSON.stringify(spans);
  assert.ok(!serialised.includes(TEST_TOKEN));
  assert.ok(!serialised.includes(server.authorization_token));
  assert.ok(!serialised.includes("TEST-ONLY-org-karachi-foods"));
  assert.ok(spans[0]!.inputSummary.length <= 160);
});

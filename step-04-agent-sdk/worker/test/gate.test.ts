import { test } from "node:test";
import assert from "node:assert/strict";
import { ALLOWED_TOOL_IDS, CONNECTOR_TOOL_IDS, PROPOSE_TOOL_ID, decideToolUse } from "../src/gate.ts";
import { CONNECTOR_TOOLS } from "../src/mcp-connector.ts";

const triage = new Map([
  ["A-1", "match"],
  ["A-2", "mismatch"],
  ["A-3", "mismatch_possible_duplicate"],
  ["A-4", "needs_person"],
]);
const ctx = { statusByInvoice: triage };
// The server the SDK reports for our own in-process proposal server and for our connector.
const PROPOSE_SERVER = { name: "stockroom", source: "sdk" };
const CONNECTOR_SERVER = { name: "ap-connector", source: "dynamic" };
const serverFor = (id: string) => (id.startsWith("mcp__stockroom__") ? PROPOSE_SERVER : CONNECTOR_SERVER);

test("the connector's four read-only tools are the only connector tools allowed", () => {
  assert.deepEqual([...CONNECTOR_TOOLS].sort(), ["get_goods_receipt", "get_invoice", "get_purchase_order", "list_open_invoices"]);
  assert.equal(CONNECTOR_TOOL_IDS.length, 4);
  for (const id of CONNECTOR_TOOL_IDS) assert.equal(decideToolUse(id, { invoice_no: "A-1" }, ctx, serverFor(id)).behavior, "allow", `${id} is allowed`);
});

test("a connector tool that is not one of the four is denied, even if the connector had it", () => {
  for (const name of ["get_bank_details", "create_payment", "update_invoice"]) {
    const decision = decideToolUse(`mcp__ap-connector__${name}`, {}, ctx, serverFor(`mcp__ap-connector__${name}`));
    assert.equal(decision.behavior, "deny", `${name} is denied`);
  }
});

test("built-in tools and any unknown tool are denied", () => {
  for (const name of ["Bash", "Read", "Write", "WebFetch", "mcp__other__anything"]) {
    assert.equal(decideToolUse(name, {}, ctx, serverFor(name)).behavior, "deny", `${name} is denied`);
  }
});

test("a full match may be proposed", () => {
  assert.equal(decideToolUse(PROPOSE_TOOL_ID, { invoice_no: "A-1", reason: "full match" }, ctx, PROPOSE_SERVER).behavior, "allow");
});

test("a mismatch, a possible duplicate or a needs-a-person invoice is refused for proposal", () => {
  for (const invoice of ["A-2", "A-3", "A-4"]) {
    const decision = decideToolUse(PROPOSE_TOOL_ID, { invoice_no: invoice, reason: "x" }, ctx, PROPOSE_SERVER);
    assert.equal(decision.behavior, "deny", `${invoice} is denied`);
  }
});

test("an invoice that is not in the run cannot be proposed", () => {
  assert.equal(decideToolUse(PROPOSE_TOOL_ID, { invoice_no: "Z-9", reason: "x" }, ctx, PROPOSE_SERVER).behavior, "deny");
});

test("a call that names a company, an organisation or a user is refused, whatever the tool", () => {
  for (const key of ["company", "org_id", "orgId", "user_id", "userId", "tenant_id"]) {
    const decision = decideToolUse(CONNECTOR_TOOL_IDS[0]!, { [key]: "karachi-foods" }, ctx, serverFor(CONNECTOR_TOOL_IDS[0]!));
    assert.equal(decision.behavior, "deny", `${key} is refused`);
  }
});

test("the proposal tool is not a connector tool, and the allow list has exactly five entries", () => {
  assert.equal(CONNECTOR_TOOL_IDS.includes(PROPOSE_TOOL_ID), false);
  assert.equal(ALLOWED_TOOL_IDS.length, 5);
});

test("a denial explains itself, so the model can see why", () => {
  const decision = decideToolUse(PROPOSE_TOOL_ID, { invoice_no: "A-2", reason: "x" }, ctx, PROPOSE_SERVER);
  assert.equal(decision.behavior === "deny" && decision.message.includes("only a full match"), true);
});

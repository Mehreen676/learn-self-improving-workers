import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCompany } from "../src/data.ts";
import { emptyFacts } from "../src/tools.ts";
import { createToolRunner } from "./support/local-tools.ts";
import { CONNECTOR_TOOLS, connectorRequestFields, connectorServer } from "../src/mcp-connector.ts";

// A triage for one company reads only that company's folder, and a tool
// asked for the other company's order gets "not found".

test("a Karachi Foods run never opens a Lahore Traders file", () => {
  const opened: string[] = [];
  loadCompany("karachi-foods", { onRead: (path) => opened.push(path) });
  assert.ok(opened.length > 0);
  assert.ok(opened.every((path) => /[\\/]karachi-foods[\\/]/.test(path)), opened.join(", "));
  assert.ok(opened.every((path) => !/lahore-traders/.test(path)));
});

test("a Lahore Traders run never opens a Karachi Foods file", () => {
  const opened: string[] = [];
  loadCompany("lahore-traders", { onRead: (path) => opened.push(path) });
  assert.ok(opened.every((path) => /[\\/]lahore-traders[\\/]/.test(path)), opened.join(", "));
});

test("a Karachi run cannot read a Lahore purchase order through a tool", () => {
  const karachi = loadCompany("karachi-foods");
  const run = createToolRunner(karachi, emptyFacts());
  const outcome = run("get_purchase_order", { po_id: "PO-LT-001" });
  assert.equal(outcome.ok, false);
  assert.match(outcome.ok ? "" : outcome.error, /No purchase order PO-LT-001 in this company/);
});

test("the connector request never names a company: its tools take only the PO or invoice references, and the token alone fixes the company", () => {
  const fields = connectorRequestFields(connectorServer({ url: "https://connector.example.invalid/mcp", accessToken: ["test", "token"].join("-") }));
  const serialised = JSON.stringify(fields.tools);
  assert.ok(!/company|org_id|orgId|user_id/i.test(serialised));
  assert.deepEqual([...CONNECTOR_TOOLS], ["list_open_invoices", "get_invoice", "get_purchase_order", "get_goods_receipt"]);
});

test("a local tool input that names a company or extra field is refused (regression oracle)", () => {
  const karachi = loadCompany("karachi-foods");
  const run = createToolRunner(karachi, emptyFacts());
  const outcome = run("get_purchase_order", { po_id: "PO-KF-001", company: "lahore-traders" });
  assert.equal(outcome.ok, false);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCompany } from "../src/data.ts";
import { createToolRunner, emptyFacts } from "../src/tools.ts";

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

test("a tool input that names a company or extra field is refused", () => {
  const karachi = loadCompany("karachi-foods");
  const run = createToolRunner(karachi, emptyFacts());
  const outcome = run("get_purchase_order", { po_id: "PO-KF-001", company: "lahore-traders" });
  assert.equal(outcome.ok, false);
});

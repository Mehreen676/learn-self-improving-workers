import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAcceptance } from "../src/acceptance.ts";

const expected = ["A-1", "A-2", "A-3"];

test("every expected invoice processed exactly once is accepted", () => {
  const result = checkAcceptance(expected, [
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-2", status: "mismatch" },
    { invoice_no: "A-3", status: "needs_person" },
  ]);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.reasons, []);
});

test("a skipped invoice refuses the hand-over and is named", () => {
  const result = checkAcceptance(expected, [
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-3", status: "match" },
  ]);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.missing, ["A-2"]);
  assert.match(result.reasons.join(" "), /skipped: A-2/);
});

test("a repeated invoice refuses the hand-over and is named", () => {
  const result = checkAcceptance(expected, [
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-2", status: "mismatch" },
    { invoice_no: "A-3", status: "match" },
  ]);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.duplicated, ["A-1"]);
  assert.match(result.reasons.join(" "), /repeated: A-1/);
});

test("an invoice that was not in the expected list refuses the hand-over", () => {
  const result = checkAcceptance(expected, [
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-2", status: "match" },
    { invoice_no: "A-3", status: "match" },
    { invoice_no: "Z-9", status: "match" },
  ]);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.unexpected, ["Z-9"]);
});

test("a missing and a repeated invoice together are both reported", () => {
  const result = checkAcceptance(expected, [
    { invoice_no: "A-1", status: "match" },
    { invoice_no: "A-1", status: "match" },
  ]);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.missing, ["A-2", "A-3"]);
  assert.deepEqual(result.duplicated, ["A-1"]);
});

test("an empty run refuses when any invoice was expected, and accepts when none were", () => {
  assert.equal(checkAcceptance(expected, []).accepted, false);
  assert.equal(checkAcceptance([], []).accepted, true);
});

test("the check does not treat a limit-stopped run as done: missing invoices are refused even when every status is fine", () => {
  const result = checkAcceptance(expected, [{ invoice_no: "A-1", status: "match" }]);
  assert.equal(result.accepted, false, "a run stopped early has skipped invoices");
});

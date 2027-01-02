import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import * as propose from "../src/propose.ts";
import { ProposalRefused, isFullMatch, proposeReadyToPay } from "../src/propose.ts";
import { readApprovals } from "../src/approvals.ts";

function tempLog(): string {
  return join(mkdtempSync(join(tmpdir(), "propose-test-")), "approvals.csv");
}

const base = { invoice_no: "A-1", reason: "full match", status: "match", company: "karachi-foods", run_id: "run-1", now: "2026-12-31T10:00:00Z" };

test("a full match is appended as a pending proposal", () => {
  const path = tempLog();
  const row = proposeReadyToPay(path, base);
  assert.equal(row.proposal_id, "run-1/A-1");
  assert.equal(readApprovals(path).proposals.length, 1);
  assert.equal(readApprovals(path).decisions.length, 0, "a proposal never arrives already approved");
});

test("a mismatch, a possible duplicate and a needs-a-person invoice are all refused", () => {
  for (const status of ["mismatch", "mismatch_possible_duplicate", "needs_person"]) {
    const path = tempLog();
    assert.throws(() => proposeReadyToPay(path, { ...base, status }), ProposalRefused, `${status} must be refused`);
    assert.equal(readApprovals(path).proposals.length, 0, `${status} must write nothing`);
  }
});

test("only the exact full-match status is eligible", () => {
  assert.equal(isFullMatch("match"), true);
  assert.equal(isFullMatch("Match"), false, "the internal status is lower case");
  assert.equal(isFullMatch(""), false);
});

test("the same invoice cannot be proposed twice in one run", () => {
  const path = tempLog();
  proposeReadyToPay(path, base);
  assert.throws(() => proposeReadyToPay(path, base), /already has a proposal for this company/);
  assert.equal(readApprovals(path).proposals.length, 1);
});

test("the same invoice cannot be proposed again in a different run, even after a rejection", () => {
  const path = tempLog();
  proposeReadyToPay(path, base);
  assert.throws(() => proposeReadyToPay(path, { ...base, run_id: "run-2" }), /cannot be proposed again/);
  assert.equal(readApprovals(path).proposals.length, 1);
});

test("the same invoice number for another company is a different invoice", () => {
  const path = tempLog();
  proposeReadyToPay(path, base);
  proposeReadyToPay(path, { ...base, company: "lahore-traders", run_id: "run-2" });
  assert.equal(readApprovals(path).proposals.length, 2);
});

test("an empty invoice number is refused", () => {
  const path = tempLog();
  assert.throws(() => proposeReadyToPay(path, { ...base, invoice_no: " " }), /empty/);
});

test("the proposal module has no payment function: it exports only the proposal and the eligibility check", () => {
  assert.deepEqual(Object.keys(propose).sort(), ["ProposalRefused", "isFullMatch", "proposeReadyToPay"]);
});

test("the proposal module source never writes to anything but the approvals log, and never names a payment call", () => {
  const source = readFileSync(new URL("../src/propose.ts", import.meta.url), "utf8");
  assert.equal(/pay\w*\s*\(/i.test(source.replace(/proposeReadyToPay|ready[_ ]to[_ ]pay|for payment|payment/gi, "")), false);
  assert.equal(/writeFile|unlink|rename|fetch\(/.test(source), false);
});

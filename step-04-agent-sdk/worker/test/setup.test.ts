import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MODEL } from "../src/config.ts";

// These tests only read files. They make no API call.

test("the model is pinned as a full Claude model id", () => {
  assert.match(MODEL, /^claude-[a-z]+-\d-\d$/);
});

test(".env.example holds only a placeholder, never a real key", () => {
  const text = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  assert.match(text, /^ANTHROPIC_API_KEY=/m);
  assert.doesNotMatch(text, /sk-ant-/);
});

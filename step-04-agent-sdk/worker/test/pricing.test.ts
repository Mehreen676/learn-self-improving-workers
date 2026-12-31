import { test } from "node:test";
import assert from "node:assert/strict";
import { CACHE_PRICES, PRICE_CONFIG_VERSION, STANDARD_PRICES, STANDARD_PRICING_SOURCE, costOfUsage } from "../src/pricing.ts";

// The prices come from Anthropic's pricing page (verified 2026-12-28). These tests
// check the config has its source and date, and that the arithmetic uses it.

const MODEL = "claude-sonnet-5-6";

test("the price config names its version, its official source and a verification date", () => {
  assert.match(PRICE_CONFIG_VERSION, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(STANDARD_PRICING_SOURCE, "https://platform.claude.com/docs/en/about-claude/pricing");
  assert.equal(STANDARD_PRICES[MODEL]!.source, STANDARD_PRICING_SOURCE);
  assert.equal(STANDARD_PRICES[MODEL]!.verifiedOn, "2026-12-28");
  assert.equal(CACHE_PRICES[MODEL]!.verifiedOn, "2026-12-28");
});

test("standard prices for Sonnet 5.6: $2 per million input tokens, $10 per million output tokens", () => {
  assert.equal(STANDARD_PRICES[MODEL]!.inputPerMTok, 2);
  assert.equal(STANDARD_PRICES[MODEL]!.outputPerMTok, 10);
  assert.equal(costOfUsage(MODEL, { input_tokens: 1_000_000, output_tokens: 0 }), 2);
  assert.equal(costOfUsage(MODEL, { input_tokens: 0, output_tokens: 1_000_000 }), 10);
});

test("cache prices are documented separately: 5-minute write 1.25x, 1-hour write 2x, read 0.05x", () => {
  const cache = CACHE_PRICES[MODEL]!;
  assert.equal(cache.write5mPerMTok, 2.5);
  assert.equal(cache.write1hPerMTok, 4);
  assert.equal(cache.readPerMTok, 0.1);
});

test("cache writes are costed at the 1-hour rate, so a cap is never under-counted", () => {
  assert.equal(costOfUsage(MODEL, { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1_000_000 }), 4);
});

test("a model with no configured price is refused", () => {
  assert.throws(() => costOfUsage("no-such-model", { input_tokens: 1, output_tokens: 1 }), /No price configured/);
});

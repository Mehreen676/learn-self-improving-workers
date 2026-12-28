// Versioned price config. Every number here is copied from Anthropic's official
// pricing page, and the source and the date of the check are written beside it.
// Standard prices and cache prices are verified and documented separately.
// Change a price only by re-checking the source and updating verifiedOn.

export const PRICE_CONFIG_VERSION = "2026-12-28";

export const STANDARD_PRICING_SOURCE = "https://platform.claude.com/docs/en/about-claude/pricing";

export interface ModelPrice {
  // US dollars per million tokens.
  inputPerMTok: number;
  outputPerMTok: number;
  source: string;
  verifiedOn: string;
}

export interface CachePrice {
  // Cache write (5-minute): 1.25x the base input price, per the same page.
  write5mPerMTok: number;
  // Cache write (1-hour): 2x the base input price.
  write1hPerMTok: number;
  // Cache read (hit): 0.05x the base input price for Sonnet 5.6 (the page lists 0.05x for Sonnet 5.6 and 5.5).
  readPerMTok: number;
  source: string;
  verifiedOn: string;
}

export const STANDARD_PRICES: Record<string, ModelPrice> = {
  "claude-sonnet-5-6": {
    inputPerMTok: 2,
    outputPerMTok: 10,
    source: STANDARD_PRICING_SOURCE,
    verifiedOn: "2026-12-28",
  },
};

// Verified and documented separately from the standard prices above.
export const CACHE_PRICES: Record<string, CachePrice> = {
  "claude-sonnet-5-6": {
    write5mPerMTok: 2.5,
    write1hPerMTok: 4,
    readPerMTok: 0.1,
    source: STANDARD_PRICING_SOURCE,
    verifiedOn: "2026-12-28",
  },
};

export interface UsageTokens {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

// Cost of one response, in US dollars. A cache write's duration (5 or 1 hour)
// is not known from the usage total, so cache writes are priced at the higher
// 1-hour rate. That keeps a cost cap safe: it never under-counts.
export function costOfUsage(model: string, usage: UsageTokens): number {
  const price = STANDARD_PRICES[model];
  const cache = CACHE_PRICES[model];
  if (!price || !cache) throw new Error(`No price configured for model ${model}.`);
  const cacheWrites = usage.cache_creation_input_tokens ?? 0;
  const cacheReads = usage.cache_read_input_tokens ?? 0;
  return (
    (usage.input_tokens * price.inputPerMTok +
      usage.output_tokens * price.outputPerMTok +
      cacheWrites * cache.write1hPerMTok +
      cacheReads * cache.readPerMTok) /
    1_000_000
  );
}

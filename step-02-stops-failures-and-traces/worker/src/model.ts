import Anthropic from "@anthropic-ai/sdk";
import type { ModelClient } from "./loop.ts";

// The only place that talks to the Claude API. It reads ANTHROPIC_API_KEY from the
// environment (loaded from the git-ignored .env by the triage script). The SDK's
// own retries are off: the custom retry wrapper in retry.ts does all retrying.
export function anthropicClient(): ModelClient {
  const sdk = new Anthropic({ maxRetries: 0 });
  return {
    create: (params, options) => sdk.messages.create(params, options),
  };
}

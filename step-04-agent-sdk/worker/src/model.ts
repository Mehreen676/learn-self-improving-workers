import Anthropic from "@anthropic-ai/sdk";
import type { ModelClient } from "./loop.ts";

// The only place that talks to the Claude API. It reads ANTHROPIC_API_KEY from the
// environment (loaded from the git-ignored .env by the triage script). The SDK's
// own retries are off: the custom retry wrapper in retry.ts does all retrying.
// Beta client: the MCP connector is a beta feature, and the beta header travels in the request body.
export function anthropicClient(): ModelClient {
  const sdk = new Anthropic({ maxRetries: 0 });
  return {
    create: (params, options) => sdk.beta.messages.create(params, options),
  };
}

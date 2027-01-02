import Anthropic from "@anthropic-ai/sdk";
import type { ModelClient } from "./loop.ts";

// The only place that talks to the Claude API. It reads ANTHROPIC_API_KEY from
// the environment (loaded from the git-ignored .env by the triage script).
export function anthropicClient(): ModelClient {
  const sdk = new Anthropic();
  return {
    create: (params) => sdk.messages.create(params),
  };
}

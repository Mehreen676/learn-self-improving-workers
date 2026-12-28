import type Anthropic from "@anthropic-ai/sdk";
import { MODEL } from "./config.ts";
import type { ToolRunner } from "./tools.ts";

// The loop owns the conversation array. The API keeps nothing between calls,
// so every request carries the whole array.

export interface ModelClient {
  create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
}

// A default cap so a loop cannot run forever. Step 2 sets the real budget.
export const MAX_TURNS = 20;
const MAX_TOKENS = 2048;

export type LoopResult =
  | { outcome: "end_turn"; text: string; turns: number }
  | { outcome: "stopped"; reason: string; turns: number };

export interface LoopOptions {
  client: ModelClient;
  tools: Anthropic.Tool[];
  run: ToolRunner;
  system: string;
  userPrompt: string;
  maxTurns?: number;
}

function textOf(content: Anthropic.ContentBlock[]): string {
  return content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n")
    .trim();
}

export async function runLoop(options: LoopOptions): Promise<LoopResult> {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: options.userPrompt }];
  const maxTurns = options.maxTurns ?? MAX_TURNS;

  for (let turn = 1; turn <= maxTurns; turn++) {
    const response = await options.client.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: options.system,
      tools: options.tools,
      messages,
    });

    // Keep the model's reply exactly as it came, tool_use blocks included.
    messages.push({ role: "assistant", content: response.content });

    switch (response.stop_reason) {
      case "tool_use": {
        // One tool_result per tool_use, matched by id. A failure is sent back
        // with is_error, so the model can see it. It is never a crash.
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of response.content) {
          if (block.type !== "tool_use") continue;
          const outcome = options.run(block.name, block.input);
          results.push(
            outcome.ok
              ? { type: "tool_result", tool_use_id: block.id, content: outcome.content }
              : { type: "tool_result", tool_use_id: block.id, content: outcome.error, is_error: true },
          );
        }
        messages.push({ role: "user", content: results });
        break;
      }
      case "end_turn":
        return { outcome: "end_turn", text: textOf(response.content), turns: turn };
      case "pause_turn":
        // The reply is already kept. Send the same conversation again.
        break;
      case "max_tokens":
        return {
          outcome: "stopped",
          reason: "the reply was cut off at max_tokens, so the worker does not guess the rest",
          turns: turn,
        };
      default:
        return {
          outcome: "stopped",
          reason: `stop reason ${response.stop_reason ?? "none"} needs a person`,
          turns: turn,
        };
    }
  }

  return { outcome: "stopped", reason: `turn limit of ${maxTurns} reached`, turns: maxTurns };
}

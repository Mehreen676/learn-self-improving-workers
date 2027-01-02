import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ATTR, traceFileOf, type SpanRecord } from "./trace.ts";

// The SDK trace: one span per SDK message, with the session id, the message type, the response id when
// the message carries one, and the name and call id of each tool call. Tool inputs and results are not
// recorded (the bootcamp's trace rule). The SDK's message fields are read defensively: a field that is
// missing is left out, never guessed. Which fields a real run carries is checked in NOTES.md.

export const SDK_ATTR = {
  sessionId: "lsiw.sdk.session_id",
  messageType: "lsiw.sdk.message_type",
  runId: "lsiw.run.id",
} as const;

interface ContentBlock {
  type?: unknown;
  name?: unknown;
  id?: unknown;
}

export class SdkRecorder {
  private readonly traceId = randomUUID().replace(/-/g, "");
  readonly spans: SpanRecord[] = [];

  constructor(private readonly runId: string) {}

  record(message: unknown, now: number = Date.now()): void {
    if (message === null || typeof message !== "object") return;
    const m = message as { type?: unknown; session_id?: unknown; message?: { id?: unknown; content?: unknown } };
    const sessionId = typeof m.session_id === "string" ? m.session_id : undefined;
    const type = typeof m.type === "string" ? m.type : "unknown";
    const base = { ...(sessionId ? { [SDK_ATTR.sessionId]: sessionId } : {}), [SDK_ATTR.messageType]: type, [SDK_ATTR.runId]: this.runId };
    const responseId = typeof m.message?.id === "string" ? m.message.id : undefined;
    this.push(`sdk.${type}`, now, { ...base, ...(responseId ? { [ATTR.responseId]: responseId } : {}) });

    // Each tool call in an assistant message is one span, named by the tool. No input is stored.
    if (Array.isArray(m.message?.content)) {
      for (const block of m.message.content as ContentBlock[]) {
        if (block && block.type === "tool_use" && typeof block.name === "string") {
          this.push(`tool.${block.name}`, now, {
            ...base,
            [ATTR.toolName]: block.name,
            ...(typeof block.id === "string" ? { [ATTR.toolCallId]: block.id } : {}),
          });
        }
      }
    }
  }

  private push(name: string, now: number, attributes: Record<string, unknown>): void {
    this.spans.push({
      name,
      trace_id: this.traceId,
      span_id: randomUUID().replace(/-/g, "").slice(0, 16),
      parent_span_id: null,
      kind: "internal",
      start_time_ms: now,
      end_time_ms: now,
      status: "ok",
      attributes,
    });
  }

  // Writes the trace next to the run's batch, in a folder that git ignores (worker/.gitignore holds traces/).
  write(traceDir: string): string {
    mkdirSync(traceDir, { recursive: true });
    const path = join(traceDir, `${this.runId}.json`);
    writeFileSync(path, JSON.stringify(traceFileOf(this.spans), null, 2) + "\n", "utf8");
    return path;
  }
}

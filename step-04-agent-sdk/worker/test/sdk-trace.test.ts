import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SdkRecorder, SDK_ATTR } from "../src/sdk-trace.ts";

// The SDK trace recorder, with messages shaped like the SDK's (the shapes are checked in a real run).

test("each SDK message is one span with the session id and the message type", () => {
  const rec = new SdkRecorder("run-1");
  rec.record({ type: "system", session_id: "sess-1" }, 100);
  rec.record({ type: "result", session_id: "sess-1" }, 200);
  assert.deepEqual(rec.spans.map((s) => s.name), ["sdk.system", "sdk.result"]);
  assert.equal(rec.spans[0]!.attributes[SDK_ATTR.sessionId], "sess-1");
  assert.equal(rec.spans[1]!.attributes[SDK_ATTR.messageType], "result");
  assert.equal(rec.spans[0]!.attributes[SDK_ATTR.runId], "run-1");
});

test("each tool call in an assistant message is one span, named by the tool, and no input is stored", () => {
  const rec = new SdkRecorder("run-1");
  rec.record({
    type: "assistant",
    session_id: "sess-1",
    message: {
      id: "msg_123",
      content: [
        { type: "text", text: "secret customer name" },
        { type: "tool_use", id: "toolu_1", name: "mcp__ap-connector__get_invoice", input: { invoice_ref: "r1", private: "do not store" } },
      ],
    },
  });
  const tool = rec.spans.find((s) => s.name.startsWith("tool."));
  assert.equal(tool?.name, "tool.mcp__ap-connector__get_invoice");
  assert.equal(tool?.attributes["gen_ai.tool.call.id"], "toolu_1");
  assert.equal(rec.spans.find((s) => s.name === "sdk.assistant")?.attributes["gen_ai.response.id"], "msg_123");
  const everything = JSON.stringify(rec.spans);
  assert.equal(everything.includes("do not store"), false, "tool input is not recorded");
  assert.equal(everything.includes("secret customer name"), false, "message text is not recorded");
});

test("a field the message does not carry is left out, not guessed", () => {
  const rec = new SdkRecorder("run-1");
  rec.record({ type: "result" });
  const span = rec.spans[0]!;
  assert.equal(SDK_ATTR.sessionId in span.attributes, false);
  assert.equal("gen_ai.response.id" in span.attributes, false);
});

test("the trace file holds the spans in the shared trace format, and is written to the given folder", () => {
  const rec = new SdkRecorder("run-1");
  rec.record({ type: "system", session_id: "sess-1" });
  const dir = mkdtempSync(join(tmpdir(), "sdk-trace-test-"));
  const path = rec.write(dir);
  const file = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(file.format, "lsiw-trace-v1");
  assert.equal(file.spans.length, 1);
  assert.ok(path.startsWith(dir));
});

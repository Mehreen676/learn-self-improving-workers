import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import type Anthropic from "@anthropic-ai/sdk";
import { RunBudget } from "../src/budget.ts";
import { loadCompany } from "../src/data.ts";
import { runLoop } from "../src/loop.ts";
import { renderTraceHtml } from "../src/trace-view.ts";
import { ATTR, RunTrace, SUMMARY_MAX_CHARS, summarizeToolInput, traceFileOf, traceRun, type SpanRecord } from "../src/trace.ts";
import { createToolRunner, emptyFacts, type Facts } from "../src/tools.ts";
import { FakeClock, TEST_ONLY_ESTIMATE_USD, TEST_ONLY_LIMITS, apiError, fakeClient, message, text, toolUse } from "./support/fakes.ts";

// Fake credential-shaped strings, built at run time from harmless fragments so that no
// secret-shaped literal sits in the repository. They are never real keys.
const FAKE_SECRET_VALUE = ["sk", "ant", "api03", "SECRETVALUE"].join("-");
const FAKE_SECRET_KEY_NAME = ["sk", "ant", "api03", "SECRETKEYNAME"].join("-");
const FAKE_LEAK_VALUE = ["sk", "ant", "api03", "LEAK"].join("-");

// Tracing tests. Fake client and seed data only: no API call, no billing.
// Limits are TEST values.

const company = loadCompany("karachi-foods");

function messageWithCache(stop: Anthropic.StopReason, requestId: string): Anthropic.Message {
  return {
    ...message(stop, [text("done")], requestId),
    usage: { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 200, cache_creation_input_tokens: 300 },
  } as unknown as Anthropic.Message;
}

async function tracedRun(steps: Parameters<typeof fakeClient>[0], tools = createToolRunner(company, emptyFacts())) {
  const clock = new FakeClock();
  const facts: Facts = emptyFacts();
  const trace = new RunTrace("karachi-foods");
  const budget = new RunBudget(
    { maxTurns: TEST_ONLY_LIMITS.maxTurns, costCapUsd: TEST_ONLY_LIMITS.costCapUsd, runTimeMs: TEST_ONLY_LIMITS.runTimeMs, requestDeadlineMs: TEST_ONLY_LIMITS.requestDeadlineMs },
    clock.read,
  );
  const run = await runLoop({
    client: fakeClient(steps, clock),
    tools: [] as Anthropic.Tool[],
    run: tools,
    system: "s",
    userPrompt: "go",
    budget,
    retry: { maxAttempts: TEST_ONLY_LIMITS.retryMaxAttempts, waitMs: () => TEST_ONLY_LIMITS.backoffBaseMs },
    estimateNextCallUsd: () => TEST_ONLY_ESTIMATE_USD,
    sleep: clock.sleep,
    facts,
    trace,
  });
  const spans = await trace.finish({ stopReason: run.status, turns: run.turns, costUsd: run.costUsd });
  return { run, spans, facts };
}

const byName = (spans: SpanRecord[], prefix: string) => spans.filter((s) => s.name.startsWith(prefix));

test("trace creation: one trace per run, with a root span and every other span as its child", async () => {
  const { spans } = await tracedRun([message("end_turn", [text("ok")], "req_1")]);
  const traceIds = new Set(spans.map((s) => s.trace_id));
  assert.equal(traceIds.size, 1, "all spans share one trace id");
  const root = spans.find((s) => s.name === "lsiw.run karachi-foods");
  assert.ok(root, "the root span is the run");
  assert.equal(root!.parent_span_id, null);
  assert.equal(root!.attributes[ATTR.runCompany], "karachi-foods");
  assert.equal(root!.attributes[ATTR.runStopReason], "finished");
  for (const child of spans.filter((s) => s !== root)) assert.equal(child.parent_span_id, root!.span_id);
});

test("model span: GenAI attributes, token convention with cache, request id, cost, stop reason, attempt", async () => {
  const { spans } = await tracedRun([messageWithCache("end_turn", "req_model_1")]);
  const model = byName(spans, "chat ")[0];
  assert.ok(model, "a chat span exists");
  assert.equal(model!.name, "chat claude-sonnet-5-6");
  assert.equal(model!.kind, "CLIENT");
  assert.equal(model!.attributes[ATTR.operationName], "chat");
  assert.equal(model!.attributes[ATTR.providerName], "anthropic");
  assert.equal(model!.attributes[ATTR.requestModel], "claude-sonnet-5-6");
  assert.equal(model!.attributes[ATTR.responseId], "msg_test");
  assert.deepEqual(model!.attributes[ATTR.finishReasons], ["end_turn"]);
  // Convention: input_tokens = input + cache read + cache write (Anthropic note in the spec).
  assert.equal(model!.attributes[ATTR.inputTokens], 1000 + 200 + 300);
  assert.equal(model!.attributes[ATTR.outputTokens], 100);
  assert.equal(model!.attributes[ATTR.cacheReadTokens], 200);
  assert.equal(model!.attributes[ATTR.cacheWriteTokens], 300);
  assert.equal(model!.attributes[ATTR.requestId], "req_model_1");
  assert.equal(model!.attributes[ATTR.attempt], 1);
  assert.equal(model!.attributes[ATTR.attemptOutcome], "ok");
  assert.equal(typeof model!.attributes[ATTR.costUsd], "number");
  assert.equal(model!.status, "OK");
});

test("tool span: GenAI tool attributes, a short id-only input summary, and the outcome", async () => {
  const { spans } = await tracedRun([
    message("tool_use", [toolUse("toolu_PO1", "get_purchase_order", { po_id: "PO-KF-001" })], "req_t1"),
    message("end_turn", [text("done")], "req_t2"),
  ]);
  const tool = byName(spans, "execute_tool ")[0];
  assert.ok(tool, "a tool span exists");
  assert.equal(tool!.name, "execute_tool get_purchase_order");
  assert.equal(tool!.kind, "INTERNAL");
  assert.equal(tool!.attributes[ATTR.operationName], "execute_tool");
  assert.equal(tool!.attributes[ATTR.toolName], "get_purchase_order");
  assert.equal(tool!.attributes[ATTR.toolCallId], "toolu_PO1");
  assert.equal(tool!.attributes[ATTR.toolType], "function");
  assert.equal(tool!.attributes[ATTR.toolInputSummary], "po_id=PO-KF-001");
  assert.equal(tool!.attributes[ATTR.toolOutcome], "ok");
  assert.equal(tool!.status, "OK");
});

test("failing tool span: outcome error, error.type set, status ERROR", async () => {
  const failing = () => ({ ok: false as const, error: "connector did not answer" });
  const { spans } = await tracedRun(
    [message("tool_use", [toolUse("toolu_X", "get_goods_receipt", { po_id: "PO-KF-002" })]), message("end_turn", [text("done")])],
    failing,
  );
  const tool = byName(spans, "execute_tool ")[0]!;
  assert.equal(tool.attributes[ATTR.toolOutcome], "error");
  assert.equal(tool.attributes[ATTR.errorType], "tool_error");
  assert.equal(tool.status, "ERROR");
});

test("retry attempts: each attempt has its own span, numbered, with its outcome and request id", async () => {
  const { spans, run } = await tracedRun([
    apiError(529, {}, "req_e1"),
    apiError(529, {}, "req_e2"),
    message("end_turn", [text("done")], "req_ok"),
  ]);
  assert.equal(run.status, "finished");
  const models = byName(spans, "chat ");
  assert.equal(models.length, 3, "three attempts, three spans");
  assert.deepEqual(models.map((m) => m.attributes[ATTR.attempt]), [1, 2, 3]);
  assert.deepEqual(models.map((m) => m.attributes[ATTR.attemptOutcome]), ["error", "error", "ok"]);
  assert.equal(models[0]!.attributes[ATTR.errorType], "api_error");
  assert.equal(models[0]!.attributes[ATTR.requestId], "req_e1");
  assert.equal(models[1]!.attributes[ATTR.requestId], "req_e2");
  assert.equal(models[2]!.attributes[ATTR.requestId], "req_ok");
  assert.equal(models[0]!.status, "ERROR");
});

test("sensitive data exclusion: keys, credentials, nested invoices and free text never reach the summary", () => {
  const summary = summarizeToolInput({
    po_id: "PO-KF-001",
    api_key: "not-this-one",
    note: FAKE_SECRET_VALUE,
    supplier_bank_details: "ACCOUNT 1234",
    invoice: { invoice_no: "INV-KF-3001", lines: [{ item: "FLOUR-50KG" }] },
    comment: "A whole sentence with spaces and a customer name Ali Khan",
  });
  assert.equal(summary, "po_id=PO-KF-001");
  assert.ok(summary.length <= SUMMARY_MAX_CHARS);
  assert.ok(!/sk-ant|SECRET|ACCOUNT|Ali Khan|not-this/.test(summary));
});

test("tool input summary: only the approved key is kept, and a maximum-length value stays within 160 characters", () => {
  const longValue = "A".repeat(64);
  const summary = summarizeToolInput({ po_id: longValue, po_id_copy: longValue, extra: longValue });
  assert.equal(summary, `po_id=${longValue}`);
  assert.ok(summary.length <= SUMMARY_MAX_CHARS, `length ${summary.length}`);
});

test("unsafe key names: unknown, suspicious or malformed keys are dropped, even with safe values", () => {
  const safe = "PO-KF-001";
  const unsafeKeys = [
    "API KEY",
    FAKE_SECRET_KEY_NAME,
    "customer name",
    "invoice_lines",
    "note=injected, po_id",
    "po_id ",
    "PO_ID",
    "Authorization",
    "x".repeat(200),
  ];
  for (const key of unsafeKeys) {
    const summary = summarizeToolInput({ [key]: safe, po_id: safe });
    assert.equal(summary, `po_id=${safe}`, `unsafe key ${JSON.stringify(key.slice(0, 30))} must not appear`);
    assert.ok(!summary.includes(key), "the key name is never copied into the summary");
  }
  assert.equal(summarizeToolInput({ [FAKE_SECRET_KEY_NAME]: safe }), "", "a key that looks like a credential is dropped even alone");
});

test("a failed run still ends its trace, writes it, and the original error reaches the caller", async () => {
  const trace = new RunTrace("karachi-foods");
  const written: SpanRecord[][] = [];
  const original = new Error("connector exploded mid-run");
  await assert.rejects(
    traceRun(
      trace,
      async () => {
        throw original;
      },
      () => ({ stopReason: "finished", turns: 0, costUsd: 0 }),
      () => ({ stopReason: "unhandled_error", turns: 3, costUsd: 0.25 }),
      (spans) => written.push(spans),
    ),
    (error: unknown) => error === original,
  );
  assert.equal(written.length, 1, "the trace is written exactly once");
  const root = written[0]!.find((s) => s.name === "lsiw.run karachi-foods");
  assert.ok(root, "the root span was ended and exported");
  assert.equal(root!.attributes[ATTR.runStopReason], "unhandled_error");
  assert.equal(root!.attributes[ATTR.runTurns], 3);
  assert.equal(root!.attributes[ATTR.runCostUsd], 0.25);
});

test("a failed run whose trace cannot be written still rethrows the original error", async () => {
  const trace = new RunTrace("lahore-traders");
  const original = new Error("the real failure");
  const errors: string[] = [];
  const realError = console.error;
  console.error = (message: unknown) => errors.push(String(message));
  try {
    await assert.rejects(
      traceRun(
        trace,
        async () => {
          throw original;
        },
        () => ({ stopReason: "finished", turns: 0, costUsd: 0 }),
        () => ({ stopReason: "unhandled_error", turns: 0, costUsd: 0 }),
        () => {
          throw new Error("disk full");
        },
      ),
      (error: unknown) => error === original,
    );
  } finally {
    console.error = realError;
  }
  assert.ok(errors.some((line) => line.includes("Trace not written: disk full")), "the write failure is reported, not hidden");
});

test("a successful run is finished and written with its own totals", async () => {
  const trace = new RunTrace("karachi-foods");
  const written: SpanRecord[][] = [];
  const value = await traceRun(
    trace,
    async () => ({ status: "finished", turns: 2, costUsd: 0.5 }),
    (r) => ({ stopReason: r.status, turns: r.turns, costUsd: r.costUsd }),
    () => ({ stopReason: "unhandled_error", turns: 0, costUsd: 0 }),
    (spans) => written.push(spans),
  );
  assert.equal(value.status, "finished");
  assert.equal(written.length, 1);
  const root = written[0]!.find((s) => s.name === "lsiw.run karachi-foods");
  assert.equal(root!.attributes[ATTR.runStopReason], "finished");
  assert.equal(root!.attributes[ATTR.runTurns], 2);
});

test("no secret or invoice body is recorded anywhere in a run's trace", async () => {
  const { spans } = await tracedRun([
    message("tool_use", [toolUse("toolu_P", "get_purchase_order", { po_id: "PO-KF-001", api_key: FAKE_LEAK_VALUE })], "req_s1"),
    message("end_turn", [text("Supplier Indus Flour Mills, bank account 9999")], "req_s2"),
  ]);
  const json = JSON.stringify(traceFileOf(spans));
  assert.ok(!json.includes("sk-ant"), "no key");
  assert.ok(!json.includes("Indus Flour Mills"), "no supplier name from the invoice data");
  assert.ok(!json.includes("bank account"), "no free text from the model reply");
});

test("trace file: the JSON has the format, the conventions pin and the spans", async () => {
  const { spans } = await tracedRun([message("end_turn", [text("ok")], "req_f")]);
  const file = JSON.parse(JSON.stringify(traceFileOf(spans)));
  assert.equal(file.format, "lsiw-trace-v1");
  assert.equal(file.conventions.commit, "56cac97c800e7b669d0328098cf036583083690d");
  assert.equal(file.conventions.status, "Development");
  assert.ok(file.spans.length >= 2);
});

test("git-ignore: traces/ is ignored by the worker's .gitignore", () => {
  const result = spawnSync("git", ["check-ignore", "-q", "traces/example-run.json"], {
    cwd: new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
  });
  assert.equal(result.status, 0, "git reports the path as ignored");
});

test("viewer: renders every span, escapes attribute values, and needs no network or script", async () => {
  const { spans } = await tracedRun([message("end_turn", [text("ok")], "req_v")]);
  const html = renderTraceHtml(traceFileOf(spans));
  assert.match(html, /lsiw\.run karachi-foods/);
  assert.match(html, /chat claude-sonnet-5-6/);
  assert.ok(!/<script/i.test(html), "no script");
  assert.ok(!/https?:\/\//.test(html.replace(/https:\/\/platform\.claude\.com\S*/g, "")), "no external links");
  const hostile = traceFileOf([{ ...spans[0]!, name: "x <img src=q onerror=alert(1)>", attributes: { a: "<script>1</script>" } }]);
  const escaped = renderTraceHtml(hostile);
  assert.ok(!escaped.includes("<img"), "span name is escaped");
  assert.ok(!escaped.includes("<script>1"), "attribute value is escaped");
});

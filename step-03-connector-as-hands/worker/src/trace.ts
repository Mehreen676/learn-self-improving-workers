import { context, trace, SpanKind, SpanStatusCode, type Span, type Tracer } from "@opentelemetry/api";
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
  type ReadableSpan,
} from "@opentelemetry/sdk-trace-base";

// OpenTelemetry tracing for one run. One trace per run: a root span for the run,
// and a child span for each model call attempt and each tool call.

// The GenAI semantic conventions this code follows: the official repository at this commit
// (status: Development). Verified against model/gen-ai/spans.yaml and registry.yaml there.
export const GENAI_CONVENTIONS = {
  repository: "open-telemetry/semantic-conventions-genai",
  commit: "56cac97c800e7b669d0328098cf036583083690d",
  status: "Development",
} as const;

// Attribute names. The first group is from the GenAI conventions; `error.type` is from
// @opentelemetry/semantic-conventions (ATTR_ERROR_TYPE). The `lsiw.*` group is custom: the
// conventions do not define cost, request id, attempt number or run stop reason.
export const ATTR = {
  operationName: "gen_ai.operation.name",
  providerName: "gen_ai.provider.name",
  requestModel: "gen_ai.request.model",
  responseModel: "gen_ai.response.model",
  responseId: "gen_ai.response.id",
  finishReasons: "gen_ai.response.finish_reasons",
  inputTokens: "gen_ai.usage.input_tokens",
  outputTokens: "gen_ai.usage.output_tokens",
  cacheReadTokens: "gen_ai.usage.cache_read.input_tokens",
  cacheWriteTokens: "gen_ai.usage.cache_write.input_tokens",
  toolName: "gen_ai.tool.name",
  toolCallId: "gen_ai.tool.call.id",
  toolType: "gen_ai.tool.type",
  errorType: "error.type",
  requestId: "lsiw.request_id",
  costUsd: "lsiw.cost_usd",
  attempt: "lsiw.attempt",
  attemptOutcome: "lsiw.attempt_outcome",
  toolInputSummary: "lsiw.tool.input_summary",
  toolOutcome: "lsiw.tool.outcome",
  runCompany: "lsiw.run.company",
  runStopReason: "lsiw.run.stop_reason",
  runTurns: "lsiw.run.turns",
  runCostUsd: "lsiw.run.cost_usd",
} as const;

export const OPERATION_CHAT = "chat";
export const OPERATION_TOOL = "execute_tool";
export const TOOL_TYPE_FUNCTION = "function";
export const PROVIDER_ANTHROPIC = "anthropic";

export const SUMMARY_MAX_CHARS = 160;

// Keys whose values are never recorded, whatever they contain.
const SENSITIVE_KEY = /key|token|secret|password|credential|auth/i;
// Values that look like a credential, even under an innocent key name.
const SENSITIVE_VALUE = /sk-ant|api[_-]?key|bearer\s/i;
// Short identifiers and short words only: no spaces, no sentences.
const SAFE_VALUE = /^[A-Za-z0-9._:-]{1,64}$/;
// The only tool input keys a summary may name. Every tool schema in tools.ts uses only these
// (the schemas are strict). Any other key, known or unknown, is dropped from the summary.
const SAFE_INPUT_KEYS: ReadonlySet<string> = new Set(["po_id"]);

// A tool input summary: approved keys with short sanitized values only, at most 160 characters.
// Nested objects and arrays (where whole invoices would sit) are dropped.
export function summarizeToolInput(input: unknown): string {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return "";
  const parts: string[] = [];
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!SAFE_INPUT_KEYS.has(key)) continue;
    if (SENSITIVE_KEY.test(key)) continue;
    if (typeof value !== "string") continue;
    if (SENSITIVE_VALUE.test(value) || !SAFE_VALUE.test(value)) continue;
    parts.push(`${key}=${value}`);
  }
  return parts.join(", ").slice(0, SUMMARY_MAX_CHARS);
}

export function errorTypeOf(error: unknown): string {
  const e = (error ?? {}) as { error?: { type?: string }; name?: string };
  return e.error?.type ?? e.name ?? "error";
}

export interface SpanRecord {
  name: string;
  trace_id: string;
  span_id: string;
  parent_span_id: string | null;
  kind: string;
  start_time_ms: number;
  end_time_ms: number;
  status: string;
  attributes: Record<string, unknown>;
}

// One trace per run. Spans are kept in memory and written out as one JSON file at the end.
export class RunTrace {
  private readonly exporter = new InMemorySpanExporter();
  private readonly provider = new BasicTracerProvider({
    spanProcessors: [new SimpleSpanProcessor(this.exporter)],
  });
  private readonly tracer: Tracer = this.provider.getTracer("lsiw-step-02-worker");
  private readonly root: Span;
  private readonly parent;

  constructor(company: string) {
    this.root = this.tracer.startSpan(`lsiw.run ${company}`, {
      kind: SpanKind.INTERNAL,
      attributes: { [ATTR.runCompany]: company },
    });
    this.parent = trace.setSpan(context.active(), this.root);
  }

  startChild(name: string, kind: SpanKind, attributes: Record<string, string | number | boolean | string[]>): Span {
    return this.tracer.startSpan(name, { kind, attributes }, this.parent);
  }

  // Ends the run: records its totals on the root span, and returns every span of the trace.
  async finish(totals: { stopReason: string; turns: number; costUsd: number }): Promise<SpanRecord[]> {
    this.root.setAttributes({
      [ATTR.runStopReason]: totals.stopReason,
      [ATTR.runTurns]: totals.turns,
      [ATTR.runCostUsd]: totals.costUsd,
    });
    this.root.setStatus({ code: totals.stopReason === "finished" ? SpanStatusCode.OK : SpanStatusCode.ERROR });
    this.root.end();
    await this.provider.forceFlush();
    return this.exporter.getFinishedSpans().map(toRecord);
  }
}

function toRecord(span: ReadableSpan): SpanRecord {
  const ctx = span.spanContext();
  return {
    name: span.name,
    trace_id: ctx.traceId,
    span_id: ctx.spanId,
    parent_span_id: span.parentSpanContext?.spanId ?? null,
    kind: SpanKind[span.kind],
    start_time_ms: span.startTime[0] * 1000 + span.startTime[1] / 1_000_000,
    end_time_ms: span.endTime[0] * 1000 + span.endTime[1] / 1_000_000,
    status: SpanStatusCode[span.status.code],
    attributes: { ...span.attributes },
  };
}

export interface RunTotals {
  stopReason: string;
  turns: number;
  costUsd: number;
}

// Runs one traced run. The trace is always finished, and handed to `write`, whether `work`
// returns or throws. A thrown error is rethrown unchanged. If `write` itself fails while an
// error is already in flight, the write failure is reported on stderr and the original error
// is still the one that propagates.
export async function traceRun<T>(
  trace: RunTrace,
  work: () => Promise<T>,
  totalsOf: (result: T) => RunTotals,
  fallbackTotals: () => RunTotals,
  write: (spans: SpanRecord[]) => void,
): Promise<T> {
  let completed: { value: T } | undefined;
  try {
    completed = { value: await work() };
    return completed.value;
  } finally {
    const totals = completed ? totalsOf(completed.value) : fallbackTotals();
    const spans = await trace.finish(totals);
    if (completed) {
      write(spans);
    } else {
      try {
        write(spans);
      } catch (writeError) {
        console.error(`Trace not written: ${writeError instanceof Error ? writeError.message : String(writeError)}`);
      }
    }
  }
}

export interface TraceFile {
  format: "lsiw-trace-v1";
  conventions: typeof GENAI_CONVENTIONS;
  spans: SpanRecord[];
}

export function traceFileOf(spans: SpanRecord[]): TraceFile {
  return { format: "lsiw-trace-v1", conventions: GENAI_CONVENTIONS, spans };
}

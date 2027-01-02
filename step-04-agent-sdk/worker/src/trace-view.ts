import type { SpanRecord, TraceFile } from "./trace.ts";

// A local HTML trace viewer. It writes one static HTML file that opens in any browser:
// no server, no Docker, no network. Every value is escaped before it is written.

function esc(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function depthOf(span: SpanRecord, byId: Map<string, SpanRecord>): number {
  let depth = 0;
  let parent = span.parent_span_id;
  while (parent !== null && byId.has(parent)) {
    depth += 1;
    parent = byId.get(parent)!.parent_span_id;
  }
  return depth;
}

export function renderTraceHtml(file: TraceFile): string {
  const spans = [...file.spans].sort((a, b) => a.start_time_ms - b.start_time_ms);
  const byId = new Map(spans.map((s) => [s.span_id, s]));
  const start = Math.min(...spans.map((s) => s.start_time_ms));
  const end = Math.max(...spans.map((s) => s.end_time_ms));
  const total = Math.max(end - start, 1);
  const traceId = spans[0]?.trace_id ?? "";

  const rows = spans
    .map((span) => {
      const duration = span.end_time_ms - span.start_time_ms;
      const left = ((span.start_time_ms - start) / total) * 100;
      const width = Math.max((duration / total) * 100, 0.5);
      const depth = depthOf(span, byId);
      const attrs = Object.entries(span.attributes)
        .map(([k, v]) => `<div><span class="k">${esc(k)}</span> ${esc(Array.isArray(v) ? v.join(", ") : v)}</div>`)
        .join("");
      return `<tr class="${esc(span.status.toLowerCase())}">
  <td style="padding-left:${depth * 16 + 8}px">${esc(span.name)}</td>
  <td>${esc(span.kind)}</td>
  <td>${esc(span.status)}</td>
  <td class="num">${duration.toFixed(1)} ms</td>
  <td class="bar"><div style="margin-left:${left.toFixed(2)}%;width:${width.toFixed(2)}%"></div></td>
  <td class="attrs">${attrs}</td>
</tr>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Trace ${esc(traceId)}</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 24px; color: #1b1b1b; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  .meta { color: #555; margin-bottom: 16px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border-bottom: 1px solid #e3e3e3; padding: 6px 8px; vertical-align: top; text-align: left; }
  th { background: #f5f5f5; }
  td.num { text-align: right; white-space: nowrap; }
  td.bar { width: 28%; }
  td.bar div { background: #4b7bd6; height: 10px; border-radius: 2px; }
  tr.error td.bar div { background: #c64b4b; }
  td.attrs { font-size: 12px; color: #333; }
  .k { color: #777; }
</style>
</head>
<body>
<h1>Trace ${esc(traceId)}</h1>
<div class="meta">${spans.length} spans. Conventions: ${esc(file.conventions.repository)} at ${esc(file.conventions.commit)} (${esc(file.conventions.status)}).</div>
<table>
<thead><tr><th>Span</th><th>Kind</th><th>Status</th><th>Duration</th><th>Timeline</th><th>Attributes</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
</body>
</html>
`;
}

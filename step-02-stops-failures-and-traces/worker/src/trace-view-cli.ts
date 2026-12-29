import { readFileSync, writeFileSync } from "node:fs";
import { renderTraceHtml } from "./trace-view.ts";
import type { TraceFile } from "./trace.ts";

// Usage: npm run trace:view -- traces/<file>.json
// Writes the same name with .html next to it. Open that file in any browser.
const input = process.argv[2];
if (!input || !input.endsWith(".json")) {
  console.error("Usage: npm run trace:view -- traces/<file>.json");
  process.exit(2);
}
const file = JSON.parse(readFileSync(input, "utf8")) as TraceFile;
if (file.format !== "lsiw-trace-v1") {
  console.error(`${input} is not a trace file this viewer can read.`);
  process.exit(1);
}
const output = input.replace(/\.json$/, ".html");
writeFileSync(output, renderTraceHtml(file), "utf8");
console.log(`Wrote ${output}. Open it in a browser (double-click the file).`);

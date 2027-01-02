// Runs the Step 04 deployment safety guard on the real config files. Reads files only.
//   node --import tsx scripts/check-independence.ts --mode=deploy    (before deploy, deploy:staging)
//   node --import tsx scripts/check-independence.ts --mode=migrate   (before dev, build, db:migrate:local/remote, evals)
//   node --import tsx scripts/check-independence.ts --mode=local     (before test: a local worker, remote off)
// Exit code 0: every check passed. Exit code 1: at least one finding. Each finding names the file and line.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { checkDeployGuard, type GuardMode } from "./deploy-guard";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const arg = process.argv.find((a) => a.startsWith("--mode="))?.slice("--mode=".length) ?? "deploy";
if (arg !== "deploy" && arg !== "migrate" && arg !== "local") {
  console.error(`unknown mode "${arg}"; use --mode=deploy, --mode=migrate or --mode=local`);
  process.exit(2);
}
const mode: GuardMode = arg;

const read = (file: string) => readFileSync(join(root, file), "utf8");
const result = checkDeployGuard(
  {
    "wrangler.jsonc": read("wrangler.jsonc"),
    "wrangler.dev.jsonc": read("wrangler.dev.jsonc"),
    "cloudflare.config.ts": read("cloudflare.config.ts"),
    "package.json": read("package.json"),
    "vitest.config.ts": read("vitest.config.ts"),
  },
  mode,
);

console.log(`Step 04 independence guard, mode ${mode}`);
for (const w of result.warnings) console.log(`warning: ${w}`);
if (result.ok) {
  console.log("PASS: no Step 03 reference in a live binding, and every check for this mode passed.");
  process.exit(0);
}
for (const f of result.findings) console.log(`FAIL: ${f}`);
console.log(`FAIL: ${result.findings.length} finding(s). Nothing was deployed, migrated or started.`);
process.exit(1);

// The Step 04 deployment safety guard. Pure functions: they take the text of the config files and return
// findings. The CLI (check-independence.ts) reads the real files. Nothing here calls Cloudflare, reads a
// credential, or changes a file.
//
// Two modes:
// - "migrate": no Step 03 reference in any live binding, and the migration scripts target only
//   lsiw-step-04-connector-auth (and are guarded). Used before db:migrate:local and db:migrate:remote.
// - "deploy": everything in "migrate", plus every Step 04 resource ID is configured, the two config
//   sources agree, the public URL is set, and the deploy scripts are guarded. Used before deploy.
// A line that is only a comment is ignored. A Step 03 name inside a live line is always a finding, even
// one in an inline comment, because that is the safe direction.

export type GuardMode = "deploy" | "migrate" | "local";

export const STEP04_WORKER = "lsiw-step-04-connector";
export const STEP04_AUTH_DB = "lsiw-step-04-connector-auth";
export const STEP04_PREFIX = "lsiw-step-04-connector";
// Every connector command that can reach a remote Cloudflare binding, and the guard mode that protects it.
// The typecheck script is not listed: `wrangler types` reads the config only and opens no binding.
// The Neon scripts (db:migrate:neon, seed:ap, db:migrate:all-tenants, db:seed:my-company) are not listed:
// they connect through DATABASE_URL, not through a Cloudflare binding. See NOTES.md.
export const REMOTE_COMMANDS: Record<string, GuardMode | "deploy-via"> = {
  dev: "migrate",
  build: "migrate",
  test: "local",
  evals: "migrate",
  "db:migrate:local": "migrate",
  "db:migrate:remote": "migrate",
  deploy: "deploy",
  "deploy:staging": "deploy",
  "deploy:production": "deploy-via",
};

// The Step 03 resources, by name and by ID. Their names and IDs are already in this repository's history.
export const STEP03_NAME_PATTERN = /lsiw-step-03|todo-step-03|step-03-connector/i;
export const STEP03_IDS: readonly string[] = [
  "e163d9f5-c678-4218-bef5-066f795e5280", // Step 03 auth D1
  "e48d78b297c048bba7f69e9b91e351b4", // Step 03 Hyperdrive, shared
  "4f0fc41daf5541cab86eb383ef93419a", // Step 03 Hyperdrive, dedicated
  "fec76de1c84e4a319f56727871983b0f", // Step 03 Hyperdrive, AP
  "7b314a0d779a4ffc95430d047cbf27b7", // Step 03 KV settings
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX32 = /^[0-9a-f]{32}$/;
const REQUIRED_QUEUES = ["order-imports", "order-imports-dlq", "events", "events-dlq"].map((q) => `${STEP04_PREFIX}-${q}`);
// Only the AP Hyperdrive is required. The sales bindings (HYPERDRIVE, HYPERDRIVE_DEDICATED) were removed in Step 04:
// the tenant router answers a sales tool with "not configured" when a binding is missing (src/index.ts, getRoutes).
const HYPERDRIVE_BINDINGS = ["HYPERDRIVE_AP"] as const;

export interface GuardInput {
  "wrangler.jsonc": string;
  "wrangler.dev.jsonc": string;
  "cloudflare.config.ts": string;
  "package.json": string;
  "vitest.config.ts": string;
}

export interface GuardResult {
  ok: boolean;
  findings: string[];
  warnings: string[];
}

// Blanks every line that is only a comment, so a Step 03 name in a comment is not a live reference.
// Line numbers are kept, so findings point at the real line.
export function liveLines(text: string): string[] {
  return text.split(/\r?\n/).map((line) => (/^\s*(\/\/|\/\*|\*)/.test(line) ? "" : line));
}

// Parses a JSONC file after blanking comment lines and trailing commas. Returns undefined if it is not valid.
export function parseJsonc(text: string): Record<string, any> | undefined {
  const cleaned = liveLines(text).join("\n").replace(/,(\s*[}\]])/g, "$1");
  try {
    return JSON.parse(cleaned);
  } catch {
    return undefined;
  }
}

// Every Step 03 name or ID in a live line.
export function step03References(file: string, text: string): string[] {
  const out: string[] = [];
  liveLines(text).forEach((line, i) => {
    const name = line.match(STEP03_NAME_PATTERN);
    if (name) out.push(`${file}:${i + 1}: Step 03 name "${name[0]}" in a live line`);
    for (const id of STEP03_IDS) {
      if (line.includes(id)) out.push(`${file}:${i + 1}: Step 03 ID ${id} in a live line`);
    }
  });
  return out;
}

export function checkDeployGuard(input: GuardInput, mode: GuardMode): GuardResult {
  if (mode === "local") return checkLocal(input);
  const findings: string[] = [];
  const warnings: string[] = [];
  const warn = (m: string) => warnings.push(m);
  const fail = (m: string) => findings.push(m);

  // 1. Step 03 references in every live binding file and in the package scripts.
  for (const file of ["wrangler.jsonc", "wrangler.dev.jsonc", "cloudflare.config.ts", "vitest.config.ts"] as const) {
    findings.push(...step03References(file, input[file]));
  }
  const pkg = parseJsonc(input["package.json"]) ?? safeJson(input["package.json"]);
  if (!pkg) {
    fail("package.json cannot be parsed");
    return { ok: false, findings, warnings };
  }
  const scripts: Record<string, string> = pkg.scripts ?? {};
  for (const [key, value] of Object.entries(scripts)) {
    if (STEP03_NAME_PATTERN.test(value)) fail(`package.json script "${key}": Step 03 name in the script`);
  }

  // 2. Migration scripts: the one database they may target, and the guard runs first.
  for (const key of ["db:migrate:local", "db:migrate:remote"]) {
    const script = scripts[key];
    if (script === undefined) {
      fail(`package.json has no "${key}" script`);
      continue;
    }
    // The database name is the first word after "apply" that is not a flag.
    const target = script.match(/wrangler d1 migrations apply (?!--)(\S+)/);
    if (!target) fail(`package.json "${key}" does not apply migrations to a named database`);
    else if (target[1] !== STEP04_AUTH_DB) fail(`package.json "${key}" targets "${target[1]}", not "${STEP04_AUTH_DB}"`);
  }
  if (!scripts["check:independence"]) fail('package.json has no "check:independence" script');
  if (!scripts["check:independence:migrate"]) fail('package.json has no "check:independence:migrate" script');
  // Every command that can reach a remote Cloudflare binding runs the guard first. Each is listed in
  // REMOTE_COMMANDS, so a test can check the list against package.json.
  for (const [key, protection] of Object.entries(REMOTE_COMMANDS)) {
    const s = scripts[key];
    if (s === undefined) {
      fail(`package.json has no "${key}" script`);
      continue;
    }
    if (protection === "migrate" && !s.includes("check:independence:migrate")) fail(`package.json "${key}" does not run the guard first`);
    if (protection === "local" && !s.includes("check:independence:local")) fail(`package.json "${key}" does not run the guard first`);
  }

  // The wrangler.jsonc production config is the reference for everything below.
  const prod = parseJsonc(input["wrangler.jsonc"]);
  if (!prod) {
    fail("wrangler.jsonc cannot be parsed");
    return { ok: false, findings, warnings };
  }
  // The dev config must be local too: local development reaches no remote binding.
  if (/"remote"\s*:\s*true/.test(liveLines(input["wrangler.dev.jsonc"]).join("\n"))) {
    fail('wrangler.dev.jsonc: a binding is set to "remote": true; local development must use local bindings only');
  }
  // Local development uses wrangler.jsonc by default. A remote binding there would reach Cloudflare from the
  // dev server, so the default config must have none.
  if (/"remote"\s*:\s*true/.test(liveLines(input["wrangler.jsonc"]).join("\n"))) {
    fail('wrangler.jsonc: a binding is set to "remote": true, so the default dev server would reach Cloudflare');
  }
  findings.push(...vitestFindings(input["vitest.config.ts"]));
  if (prod.name !== STEP04_WORKER) fail(`wrangler.jsonc: the Worker is "${prod.name}", not "${STEP04_WORKER}"`);
  const d1 = (prod.d1_databases ?? []).find((d: any) => d.binding === "AUTH_DB");
  if (!d1) fail("wrangler.jsonc: no AUTH_DB D1 binding");
  else {
    if (d1.database_name !== STEP04_AUTH_DB) fail(`wrangler.jsonc: AUTH_DB database_name is "${d1.database_name}", not "${STEP04_AUTH_DB}"`);
    if (mode === "deploy" && !UUID.test(String(d1.database_id))) fail("wrangler.jsonc: AUTH_DB database_id is not configured (a Step 04 D1 ID is required)");
  }
  const hd = prod.hyperdrive ?? [];
  for (const b of HYPERDRIVE_BINDINGS) {
    const entry = hd.find((h: any) => h.binding === b);
    if (!entry) fail(`wrangler.jsonc: no ${b} Hyperdrive binding`);
    else if (mode === "deploy" && !HEX32.test(String(entry.id))) fail(`wrangler.jsonc: ${b} Hyperdrive id is not configured (a Step 04 Hyperdrive ID is required)`);
  }
  const kv = (prod.kv_namespaces ?? []).find((k: any) => k.binding === "SETTINGS_KV");
  if (!kv) fail("wrangler.jsonc: no SETTINGS_KV namespace");
  else if (mode === "deploy" && !HEX32.test(String(kv.id))) fail("wrangler.jsonc: SETTINGS_KV id is not configured (a Step 04 KV ID is required)");
  const queueNames = [
    ...(prod.queues?.producers ?? []).map((p: any) => p.queue),
    ...(prod.queues?.consumers ?? []).flatMap((c: any) => [c.queue, c.dead_letter_queue].filter(Boolean)),
  ];
  for (const q of REQUIRED_QUEUES) {
    if (!queueNames.includes(q)) fail(`wrangler.jsonc: queue "${q}" is not configured`);
  }
  for (const q of queueNames) {
    if (!String(q).startsWith(STEP04_PREFIX)) fail(`wrangler.jsonc: queue "${q}" does not carry the Step 04 prefix`);
  }
  for (const w of prod.workflows ?? []) {
    if (!String(w.name).startsWith(STEP04_PREFIX)) fail(`wrangler.jsonc: workflow "${w.name}" does not carry the Step 04 prefix`);
  }
  const url = prod.vars?.BETTER_AUTH_URL;
  if (mode === "deploy") {
    if (typeof url !== "string" || !/^https:\/\//.test(url) || /todo|\.invalid/.test(url)) {
      fail("wrangler.jsonc: BETTER_AUTH_URL is not the deployed public URL (the placeholder is still set)");
    }
  }

  // Staging: its names must carry the Step 04 prefix. Placeholders are reported as warnings only.
  const staging = prod.env?.staging;
  if (staging) {
    if (!String(staging.name).startsWith(STEP04_PREFIX)) fail(`wrangler.jsonc: staging Worker "${staging.name}" does not carry the Step 04 prefix`);
    if (JSON.stringify(staging).includes("TODO-")) warn("wrangler.jsonc: staging still has TODO placeholders; deploy:staging will not work until they are set");
  }

  // The dev config: any binding it keeps must use the same Step 04 ID as production.
  const dev = parseJsonc(input["wrangler.dev.jsonc"]);
  if (!dev) fail("wrangler.dev.jsonc cannot be parsed");
  else {
    if (dev.name !== STEP04_WORKER) fail(`wrangler.dev.jsonc: the Worker is "${dev.name}", not "${STEP04_WORKER}"`);
    const devD1 = (dev.d1_databases ?? []).find((d: any) => d.binding === "AUTH_DB");
    if (devD1 && (devD1.database_name !== d1?.database_name || devD1.database_id !== d1?.database_id)) {
      fail("wrangler.dev.jsonc: AUTH_DB does not match the production D1 (name or ID)");
    }
    for (const h of dev.hyperdrive ?? []) {
      const prodEntry = hd.find((x: any) => x.binding === h.binding);
      if (!prodEntry || prodEntry.id !== h.id) fail(`wrangler.dev.jsonc: ${h.binding} does not match the production Hyperdrive ID`);
    }
  }

  // The second source of truth: cloudflare.config.ts (used by cf deploy). It must agree with wrangler.jsonc.
  const cfg = input["cloudflare.config.ts"];
  const cfgLive = liveLines(cfg).join("\n");
  const cfgWorker = cfgLive.match(/worker:\s*\{\s*name:\s*"([^"]+)"/);
  if (!cfgWorker || cfgWorker[1] !== STEP04_WORKER) fail(`cloudflare.config.ts: the Worker is not "${STEP04_WORKER}"`);
  const cfgAuth = cfgLive.match(/AUTH_DB:\s*bindings\.d1\(\{\s*name:\s*"([^"]+)",\s*id:\s*"([^"]+)"/);
  if (!cfgAuth) fail("cloudflare.config.ts: no AUTH_DB binding");
  else {
    if (cfgAuth[1] !== d1?.database_name) fail("cloudflare.config.ts: AUTH_DB name does not match wrangler.jsonc");
    if (cfgAuth[2] !== d1?.database_id) fail("cloudflare.config.ts: AUTH_DB id does not match wrangler.jsonc");
  }
  for (const m of cfgLive.matchAll(/(HYPERDRIVE(?:_DEDICATED|_AP)?):\s*bindings\.hyperdrive\(\{\s*id:\s*"([^"]+)"/g)) {
    const entry = hd.find((h: any) => h.binding === m[1]);
    if (!entry || entry.id !== m[2]) fail(`cloudflare.config.ts: ${m[1]} id does not match wrangler.jsonc`);
  }
  const cfgKv = cfgLive.match(/SETTINGS_KV:\s*bindings\.kv\(\{\s*id:\s*"([^"]+)"/);
  if (!cfgKv || cfgKv[1] !== kv?.id) fail("cloudflare.config.ts: SETTINGS_KV id does not match wrangler.jsonc");
  const cfgUrl = cfgLive.match(/BETTER_AUTH_URL:\s*bindings\.text\("([^"]+)"/);
  if (!cfgUrl || cfgUrl[1] !== url) fail("cloudflare.config.ts: BETTER_AUTH_URL does not match wrangler.jsonc");
  for (const name of cfgLive.matchAll(/name:\s*"(lsiw-[^"]+)"/g)) {
    if (!name[1].startsWith(STEP04_PREFIX)) fail(`cloudflare.config.ts: "${name[1]}" does not carry the Step 04 prefix`);
  }

  // Deploy scripts run the guard first.
  if (mode === "deploy") {
    for (const key of ["deploy", "deploy:staging"]) {
      const script = scripts[key];
      if (script === undefined) fail(`package.json has no "${key}" script`);
      else if (!script.includes("check:independence") || script.includes("check:independence:migrate")) {
        fail(`package.json "${key}" does not run the deploy guard first`);
      }
    }
  }

  if (mode === "deploy") {
    const pd = scripts["deploy:production"];
    if (pd === undefined) fail('package.json has no "deploy:production" script');
    else if (!pd.includes("npm run deploy") && !pd.includes("check:independence")) fail('package.json "deploy:production" does not go through the deploy guard');
  }

  return { ok: findings.length === 0, findings, warnings };
}

// Masks the user and password part of a URL before it is printed.
function mask(text: string): string {
  return text.replace(/\/\/[^@\s]*@/g, "//***@");
}

// The test config: the Miniflare worker must use local storage only, and every database fallback must be local.
export function vitestFindings(text: string): string[] {
  const out: string[] = [];
  const live = liveLines(text).join("\n");
  if (!/remoteBindings:\s*false/.test(live)) out.push("vitest.config.ts: remoteBindings must be false, so the test worker uses only local storage");
  if (/remoteBindings:\s*true/.test(live)) out.push("vitest.config.ts: remoteBindings is true, so the tests would reach Cloudflare");
  for (const m of live.matchAll(/postgres:\/\/[^"\s]+/g)) {
    if (!/@(localhost|127\.0\.0\.1):/.test(m[0])) out.push(`vitest.config.ts: a database fallback is not local (${mask(m[0])})`);
  }
  return out;
}

// The local mode, for the test command. It starts a local worker, so it must not reach Cloudflare.
// It does not require the Step 04 IDs: with remoteBindings false, nothing in wrangler.jsonc leaves the machine.
// It still refuses a Step 03 name in the test config, a remote binding in wrangler.jsonc, and an unguarded test script.
function checkLocal(input: GuardInput): GuardResult {
  const findings: string[] = [];
  const warnings: string[] = [];
  const fail = (m: string) => findings.push(m);
  const pkg = safeJson(input["package.json"]);
  if (!pkg) {
    fail("package.json cannot be parsed");
    return { ok: false, findings, warnings };
  }
  const scripts: Record<string, string> = pkg.scripts ?? {};
  for (const [key, value] of Object.entries(scripts)) {
    if (STEP03_NAME_PATTERN.test(value)) fail(`package.json script "${key}": Step 03 name in the script`);
  }
  const testScript = scripts["test"];
  if (testScript === undefined) fail('package.json has no "test" script');
  else if (!testScript.includes("check:independence:local")) fail('package.json "test" does not run the guard first');
  if (!scripts["check:independence:local"]) fail('package.json has no "check:independence:local" script');
  findings.push(...step03References("vitest.config.ts", input["vitest.config.ts"]));
  findings.push(...vitestFindings(input["vitest.config.ts"]));
  if (/"remote"\s*:\s*true/.test(liveLines(input["wrangler.jsonc"]).join("\n"))) {
    fail('wrangler.jsonc: a binding is set to "remote": true; the test worker reads this file');
  }
  return { ok: findings.length === 0, findings, warnings };
}

// The evals runner sends its token to EVAL_MCP_URL. A URL that names a Step 03 resource is refused.
export function checkWorkerUrl(url: string): string | undefined {
  if (STEP03_NAME_PATTERN.test(url)) return `the worker URL names a Step 03 resource (${mask(url)}); it is refused`;
  return undefined;
}

function safeJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

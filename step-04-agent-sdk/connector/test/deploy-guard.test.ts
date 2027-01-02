import { describe, expect, it } from "vitest";
import { checkDeployGuard, checkWorkerUrl, type GuardInput, type GuardMode, REMOTE_COMMANDS, STEP03_IDS, vitestFindings } from "../scripts/deploy-guard";

// The guard is tested on fixtures, never on the real files and never against Cloudflare. A clean Step 04
// fixture passes; each test changes one thing, including intentional Step 03 references.

const D1_ID = "11111111-2222-4333-8444-555555555555"; // a Step 04 fixture ID, not a real resource
const HD_SHARED = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const HD_DEDICATED = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const HD_AP = "cccccccccccccccccccccccccccccccc";
const KV_ID = "dddddddddddddddddddddddddddddddd";
const URL = "https://lsiw-step-04-connector.example.workers.dev";

const QUEUES = ["order-imports", "order-imports-dlq", "events", "events-dlq"].map((q) => `lsiw-step-04-connector-${q}`);

function wranglerJson(overrides: { d1Id?: string; kvId?: string; url?: string; extraLive?: string; hdAp?: string; queues?: string[] } = {}): string {
  const queues = overrides.queues ?? QUEUES;
  const obj = {
    name: "lsiw-step-04-connector",
    main: "src/index.ts",
    vars: { BETTER_AUTH_URL: overrides.url ?? URL },
    d1_databases: [{ binding: "AUTH_DB", database_name: "lsiw-step-04-connector-auth", database_id: overrides.d1Id ?? D1_ID, migrations_dir: "migrations" }],
    hyperdrive: [
      { binding: "HYPERDRIVE", id: HD_SHARED },
      { binding: "HYPERDRIVE_DEDICATED", id: HD_DEDICATED },
      { binding: "HYPERDRIVE_AP", id: overrides.hdAp ?? HD_AP },
    ],
    kv_namespaces: [{ binding: "SETTINGS_KV", id: overrides.kvId ?? KV_ID }],
    queues: {
      producers: [
        { binding: "ORDER_IMPORTS_QUEUE", queue: queues[0] },
        { binding: "EVENTS_QUEUE", queue: queues[2] },
      ],
      consumers: [
        { queue: queues[0], dead_letter_queue: queues[1] },
        { queue: queues[1] },
        { queue: queues[2], dead_letter_queue: queues[3] },
        { queue: queues[3] },
      ],
    },
    workflows: [{ name: "lsiw-step-04-connector-sales-report", binding: "SALES_REPORT_WORKFLOW", class_name: "SalesReportWorkflow" }],
    env: {
      staging: {
        name: "lsiw-step-04-connector-staging",
        d1_databases: [{ binding: "AUTH_DB", database_name: "lsiw-step-04-connector-staging-auth", database_id: "TODO-staging-d1-id" }],
      },
    },
  };
  const body = JSON.stringify(obj, null, 2).replace(/\n\s*\}\s*$/, "\n}");
  // Comments are added the way the real file has them: some lines are comments, one is live.
  return `// Step 04 production config (fixture)\n${body}\n${overrides.extraLive ?? ""}`.replace(
    /\}\n?$/,
    "}\n",
  );
}

function wranglerDev(): string {
  return JSON.stringify(
    {
      name: "lsiw-step-04-connector",
      d1_databases: [{ binding: "AUTH_DB", database_name: "lsiw-step-04-connector-auth", database_id: D1_ID }],
      hyperdrive: [{ binding: "HYPERDRIVE_AP", id: HD_AP }],
    },
    null,
    2,
  );
}

function cloudflareConfig(opts: { d1Id?: string; hdAp?: string; kvId?: string; url?: string; extra?: string } = {}): string {
  return `import { bindings, defineConfig } from "cf/config";
export default defineConfig({
  worker: {
    name: "lsiw-step-04-connector",
    triggers: [
      triggers.queue({ name: "lsiw-step-04-connector-order-imports", deadLetterQueue: "lsiw-step-04-connector-order-imports-dlq" }),
      triggers.queue({ name: "lsiw-step-04-connector-order-imports-dlq" }),
      triggers.queue({ name: "lsiw-step-04-connector-events", deadLetterQueue: "lsiw-step-04-connector-events-dlq" }),
      triggers.queue({ name: "lsiw-step-04-connector-events-dlq" }),
    ],
    env: {
      BETTER_AUTH_URL: bindings.text("${opts.url ?? URL}"),
      AUTH_DB: bindings.d1({
        name: "lsiw-step-04-connector-auth",
        id: "${opts.d1Id ?? D1_ID}",
      }),
      HYPERDRIVE: bindings.hyperdrive({
        id: "${HD_SHARED}",
      }),
      HYPERDRIVE_DEDICATED: bindings.hyperdrive({
        id: "${HD_DEDICATED}",
      }),
      HYPERDRIVE_AP: bindings.hyperdrive({
        id: "${opts.hdAp ?? HD_AP}",
      }),
      SETTINGS_KV: bindings.kv({
        id: "${opts.kvId ?? KV_ID}",
      }),
      SALES_REPORT_WORKFLOW: bindings.workflow({ name: "lsiw-step-04-connector-sales-report", worker: "lsiw-step-04-connector" }),
    },
  },
});
${opts.extra ?? ""}`;
}

function packageJson(overrides: Record<string, string> = {}): string {
  return JSON.stringify(
    {
      name: "step-04-agent-sdk-connector",
      scripts: {
        "check:independence": "node --import tsx scripts/check-independence.ts --mode=deploy",
        "check:independence:migrate": "node --import tsx scripts/check-independence.ts --mode=migrate",
        "db:migrate:local": "npm run check:independence:migrate && wrangler d1 migrations apply lsiw-step-04-connector-auth --local",
        "db:migrate:remote": "npm run check:independence:migrate && wrangler d1 migrations apply lsiw-step-04-connector-auth --remote",
        deploy: "npm run check:independence && npm run build:widgets && cf deploy",
        "deploy:staging": "npm run check:independence && npm run build:widgets && wrangler deploy --env staging",
        dev: "npm run check:independence:migrate && wrangler dev",
        build: "npm run check:independence:migrate && cf build",
        "deploy:production": "npm run deploy",
        "check:independence:local": "node --import tsx scripts/check-independence.ts --mode=local",
        test: "npm run check:independence:local && vitest run",
        evals: "npm run check:independence:migrate && tsx scripts/run-evals.ts",
        "build:widgets": "node scripts/build-widgets.mjs",
        ...overrides,
      },
    },
    null,
    2,
  );
}

function vitestConfig(overrides: { remote?: string; fallback?: string; extra?: string } = {}): string {
  const remote = overrides.remote ?? "remoteBindings: false";
  const fallback = overrides.fallback ?? "postgres://postgres:postgres@localhost:54339/lsiw-step-04-connector-local";
  return `process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??=
  "${fallback}";
export default defineConfig({
  test: { projects: [{ plugins: [cloudflareTest({ ${remote}, wrangler: { configPath: "./wrangler.jsonc" } })] }] },
});
${overrides.extra ?? ""}`;
}

function clean(): GuardInput {
  return {
    "wrangler.jsonc": wranglerJson(),
    "wrangler.dev.jsonc": wranglerDev(),
    "cloudflare.config.ts": cloudflareConfig(),
    "package.json": packageJson(),
    "vitest.config.ts": vitestConfig(),
  };
}

const run = (input: GuardInput, mode: GuardMode) => checkDeployGuard(input, mode);

describe("the clean Step 04 fixture", () => {
  it("passes in migrate mode and in deploy mode", () => {
    expect(run(clean(), "migrate")).toMatchObject({ ok: true, findings: [] });
    expect(run(clean(), "deploy")).toMatchObject({ ok: true, findings: [] });
  });
});

describe("Step 03 references in live bindings", () => {
  it("fails on a Step 03 D1 name in a live line of wrangler.jsonc, and says where", () => {
    const input = clean();
    input["wrangler.jsonc"] = input["wrangler.jsonc"].replace('"database_name": "lsiw-step-04-connector-auth"', '"database_name": "lsiw-step-03-connector-auth"');
    const r = run(input, "migrate");
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => /^wrangler\.jsonc:\d+: Step 03 name "lsiw-step-03"/.test(f))).toBe(true);
  });

  it("fails on a Step 03 Hyperdrive ID in a live line of cloudflare.config.ts", () => {
    const input = clean();
    input["cloudflare.config.ts"] = cloudflareConfig({ hdAp: STEP03_IDS[3]! });
    const r = run(input, "deploy");
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => f.includes(`Step 03 ID ${STEP03_IDS[3]}`) && f.startsWith("cloudflare.config.ts:"))).toBe(true);
  });

  it("fails on a Step 03 ID in the dev config, which uses remote bindings", () => {
    const input = clean();
    input["wrangler.dev.jsonc"] = wranglerDev().replace(HD_AP, STEP03_IDS[3]!);
    const r = run(input, "migrate");
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => f.startsWith("wrangler.dev.jsonc:") && f.includes("Step 03 ID"))).toBe(true);
  });

  it("fails on a Step 03 name in a staging block", () => {
    const input = clean();
    input["wrangler.jsonc"] = input["wrangler.jsonc"].replace('"name": "lsiw-step-04-connector-staging"', '"name": "lsiw-step-03-connector-staging"');
    expect(run(input, "migrate").ok).toBe(false);
  });

  it("passes when a Step 03 name appears only in a comment line", () => {
    const input = clean();
    input["wrangler.jsonc"] = `// was lsiw-step-03-connector-auth and e163d9f5-c678-4218-bef5-066f795e5280\n${input["wrangler.jsonc"]}`;
    input["cloudflare.config.ts"] = `// old: lsiw-step-03-connector-auth\n${input["cloudflare.config.ts"]}`;
    expect(run(input, "deploy")).toMatchObject({ ok: true, findings: [] });
  });

  it("fails on a Step 03 name in a live script of package.json", () => {
    const input = clean();
    input["package.json"] = packageJson({ "db:migrate:remote": "npm run check:independence:migrate && wrangler d1 migrations apply lsiw-step-03-connector-auth --remote" });
    const r = run(input, "migrate");
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => f.includes('script "db:migrate:remote": Step 03 name'))).toBe(true);
  });
});

describe("migration scripts", () => {
  it("fails when a migration script targets anything but lsiw-step-04-connector-auth", () => {
    const input = clean();
    input["package.json"] = packageJson({ "db:migrate:remote": "npm run check:independence:migrate && wrangler d1 migrations apply lsiw-step-04-connector-staging-auth --remote" });
    const r = run(input, "migrate");
    expect(r.findings.some((f) => f.includes('targets "lsiw-step-04-connector-staging-auth"'))).toBe(true);
  });

  it("fails when a migration script does not run the guard first", () => {
    const input = clean();
    input["package.json"] = packageJson({ "db:migrate:local": "wrangler d1 migrations apply lsiw-step-04-connector-auth --local" });
    const r = run(input, "migrate");
    expect(r.findings.some((f) => f.includes('"db:migrate:local" does not run the guard first'))).toBe(true);
  });

  it("fails when a migration script does not name a database", () => {
    const input = clean();
    input["package.json"] = packageJson({ "db:migrate:local": "npm run check:independence:migrate && wrangler d1 migrations apply --local" });
    expect(run(input, "migrate").findings.some((f) => f.includes("does not apply migrations to a named database"))).toBe(true);
  });
});

describe("required Step 04 resource IDs (deploy mode)", () => {
  it("fails when the auth D1 ID is still a placeholder, and migrate mode does not need it", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson({ d1Id: "TODO-step-04-d1-id" });
    input["cloudflare.config.ts"] = cloudflareConfig({ d1Id: "TODO-step-04-d1-id" });
    input["wrangler.dev.jsonc"] = wranglerDev().replace(D1_ID, "TODO-step-04-d1-id");
    expect(run(input, "deploy").findings.some((f) => f.includes("AUTH_DB database_id is not configured"))).toBe(true);
    expect(run(input, "migrate").findings.some((f) => f.includes("database_id"))).toBe(false);
  });

  it("fails when the KV ID is missing", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson({ kvId: "TODO-kv" });
    input["cloudflare.config.ts"] = cloudflareConfig({ kvId: "TODO-kv" });
    expect(run(input, "deploy").findings.some((f) => f.includes("SETTINGS_KV id is not configured"))).toBe(true);
  });

  it("fails when the AP Hyperdrive ID is not a 32-character ID", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson({ hdAp: "TODO-hd-ap" });
    input["cloudflare.config.ts"] = cloudflareConfig({ hdAp: "TODO-hd-ap" });
    input["wrangler.dev.jsonc"] = wranglerDev().replace(HD_AP, "TODO-hd-ap");
    expect(run(input, "deploy").findings.some((f) => f.includes("HYPERDRIVE_AP Hyperdrive id is not configured"))).toBe(true);
  });

  it("fails when a dead-letter queue is missing from the Step 04 set", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson({ queues: QUEUES.map((q) => (q.endsWith("events-dlq") ? "lsiw-step-04-connector-events-dead" : q)) });
    expect(run(input, "deploy").findings.some((f) => f.includes('queue "lsiw-step-04-connector-events-dlq" is not configured'))).toBe(true);
  });

  it("fails when the public URL is still the placeholder, and migrate mode does not need it", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson({ url: "https://todo-step-04-public-base-url.invalid" });
    input["cloudflare.config.ts"] = cloudflareConfig({ url: "https://todo-step-04-public-base-url.invalid" });
    expect(run(input, "deploy").findings.some((f) => f.includes("BETTER_AUTH_URL is not the deployed public URL"))).toBe(true);
    expect(run(input, "migrate").findings.some((f) => f.includes("BETTER_AUTH_URL"))).toBe(false);
  });
});

describe("the two config sources and the dev config must agree", () => {
  it("fails when cloudflare.config.ts names a different D1 ID from wrangler.jsonc", () => {
    const input = clean();
    input["cloudflare.config.ts"] = cloudflareConfig({ d1Id: "99999999-2222-4333-8444-555555555555" });
    expect(run(input, "migrate").findings.some((f) => f.includes("AUTH_DB id does not match wrangler.jsonc"))).toBe(true);
  });

  it("fails when the dev config uses a different AP Hyperdrive ID from production", () => {
    const input = clean();
    input["wrangler.dev.jsonc"] = wranglerDev().replace(HD_AP, "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee");
    expect(run(input, "migrate").findings.some((f) => f.includes("HYPERDRIVE_AP does not match the production Hyperdrive ID"))).toBe(true);
  });
});

describe("deploy scripts run the guard first", () => {
  it("fails in deploy mode when deploy is not guarded", () => {
    const input = clean();
    input["package.json"] = packageJson({ deploy: "npm run build:widgets && cf deploy" });
    expect(run(input, "deploy").findings.some((f) => f.includes('"deploy" does not run the deploy guard first'))).toBe(true);
  });

  it("fails in deploy mode when deploy:staging runs only the migrate guard", () => {
    const input = clean();
    input["package.json"] = packageJson({ "deploy:staging": "npm run check:independence:migrate && wrangler deploy --env staging" });
    expect(run(input, "deploy").findings.some((f) => f.includes('"deploy:staging" does not run the deploy guard first'))).toBe(true);
  });
});

describe("warnings do not fail the guard", () => {
  it("reports a TODO placeholder in staging as a warning, and still passes", () => {
    const r = run(clean(), "deploy");
    expect(r.ok).toBe(true);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain("TODO placeholders");
  });
});

// Each protected command: an unguarded version of it must be refused, in the mode that protects it.
const UNGUARDED: Record<string, string> = {
  dev: "wrangler dev",
  build: "cf build",
  "db:migrate:local": "wrangler d1 migrations apply lsiw-step-04-connector-auth --local",
  "db:migrate:remote": "wrangler d1 migrations apply lsiw-step-04-connector-auth --remote",
  deploy: "cf deploy",
  "deploy:staging": "wrangler deploy --env staging",
  "deploy:production": "cf deploy",
  test: "vitest run",
  evals: "tsx scripts/run-evals.ts",
};

describe("every command that can reach a remote binding is guarded", () => {
  it("the guard's list covers exactly the commands the tests know about", () => {
    expect(Object.keys(REMOTE_COMMANDS).sort()).toEqual(Object.keys(UNGUARDED).sort());
  });

  for (const [key, protection] of Object.entries(REMOTE_COMMANDS)) {
    it(`"${key}" fails when it is not guarded`, () => {
      const input = clean();
      input["package.json"] = packageJson({ [key]: UNGUARDED[key]! });
      const mode: GuardMode = protection === "local" ? "local" : protection === "migrate" ? "migrate" : "deploy";
      const r = run(input, mode);
      expect(r.ok).toBe(false);
      expect(r.findings.some((f) => f.includes(`"${key}"`))).toBe(true);
    });
  }

  it('"dev" and "build" are checked in migrate mode, so the migrate guard protects them', () => {
    const input = clean();
    input["package.json"] = packageJson({ dev: "wrangler dev" });
    expect(run(input, "migrate").findings.some((f) => f.includes('"dev" does not run the guard first'))).toBe(true);
  });

  it("a Step 03 name in the dev script fails the guard", () => {
    const input = clean();
    input["package.json"] = packageJson({ dev: "npm run check:independence:migrate && wrangler d1 execute lsiw-step-03-connector-auth --local" });
    expect(run(input, "migrate").findings.some((f) => f.includes('script "dev": Step 03 name'))).toBe(true);
  });

  it("a remote binding in the default wrangler.jsonc fails the guard, since dev uses that file", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson({ extraLive: "" }).replace('"migrations_dir": "migrations"', '"migrations_dir": "migrations", "remote": true');
    const r = run(input, "migrate");
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => f.includes('"remote": true'))).toBe(true);
  });

  it("a remote flag that appears only in a comment is ignored", () => {
    const input = clean();
    input["wrangler.jsonc"] = `// "remote": true was here\n${input["wrangler.jsonc"]}`;
    expect(run(input, "migrate").ok).toBe(true);
  });

  it("the dev config may not use remote bindings, even with Step 04 IDs: local development stays local", () => {
    const input = clean();
    input["wrangler.dev.jsonc"] = input["wrangler.dev.jsonc"].replace(/"id": "([0-9a-f]{32})"/, '"id": "$1", "remote": true');
    const r = run(input, "migrate");
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => f.includes("wrangler.dev.jsonc") && f.includes('"remote": true'))).toBe(true);
  });

  it("the sales Hyperdrive bindings are optional: removing them from both configs passes", () => {
    const input = clean();
    input["wrangler.jsonc"] = input["wrangler.jsonc"].replace(/\{\s*"binding": "HYPERDRIVE(_DEDICATED)?",\s*"id": "[0-9a-f]{32}"\s*\},/g, "");
    input["cloudflare.config.ts"] = input["cloudflare.config.ts"].replace(/\n\s*HYPERDRIVE(_DEDICATED)?: bindings\.hyperdrive\(\{\s*id: "[0-9a-f]{32}",\s*\}\),/g, "");
    const r = run(input, "deploy");
    expect(r.findings.filter((f) => f.includes("HYPERDRIVE"))).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("the AP Hyperdrive is still required", () => {
    const input = clean();
    input["wrangler.jsonc"] = input["wrangler.jsonc"].replace(/\{\s*"binding": "HYPERDRIVE_AP",\s*"id": "[0-9a-f]{32}"\s*\}/, "");
    expect(run(input, "migrate").findings.some((f) => f.includes("no HYPERDRIVE_AP Hyperdrive binding"))).toBe(true);
  });

  it("a Step 03 ID behind a remote flag in the dev config fails, in migrate mode too", () => {
    const input = clean();
    input["wrangler.dev.jsonc"] = wranglerDev().replace(HD_AP, STEP03_IDS[3]!);
    expect(run(input, "migrate").ok).toBe(false);
  });
});

describe("local mode: the test command starts a local worker with remote bindings off", () => {
  it("passes on the clean fixture", () => {
    expect(run(clean(), "local")).toMatchObject({ ok: true, findings: [] });
  });

  it("fails when the test script does not run the local guard first", () => {
    const input = clean();
    input["package.json"] = packageJson({ test: "vitest run" });
    expect(run(input, "local").findings.some((f) => f.includes('"test" does not run the guard first'))).toBe(true);
  });

  it("fails when the test config lets the worker reach Cloudflare", () => {
    const input = clean();
    input["vitest.config.ts"] = vitestConfig({ remote: "remoteBindings: true" });
    expect(run(input, "local").findings.some((f) => f.includes("remoteBindings is true"))).toBe(true);
  });

  it("fails when remoteBindings is not set to false", () => {
    const input = clean();
    input["vitest.config.ts"] = vitestConfig({ remote: "wrangler: {}" });
    expect(run(input, "local").findings.some((f) => f.includes("remoteBindings must be false"))).toBe(true);
  });

  it("fails when a database fallback points at a host that is not this machine, and hides the password", () => {
    const input = clean();
    input["vitest.config.ts"] = vitestConfig({ fallback: "postgres://postgres:secret-pass@db.example.com:5432/x" });
    const r = run(input, "local");
    expect(r.findings.some((f) => f.includes("a database fallback is not local"))).toBe(true);
    expect(r.findings.join("\n")).not.toContain("secret-pass");
  });

  it("fails on a Step 03 local database name in the test config", () => {
    const input = clean();
    input["vitest.config.ts"] = vitestConfig({ fallback: "postgres://postgres:postgres@localhost:54339/lsiw-step-03-connector-local" });
    const r = run(input, "local");
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => /^vitest\.config\.ts:\d+: Step 03 name/.test(f))).toBe(true);
  });

  it("fails on a remote binding in wrangler.jsonc, since the test worker reads that file", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson().replace('"migrations_dir": "migrations"', '"migrations_dir": "migrations", "remote": true');
    expect(run(input, "local").findings.some((f) => f.includes('"remote": true'))).toBe(true);
  });

  it("does not need the Step 04 IDs, so the tests run before the resources exist", () => {
    const input = clean();
    input["wrangler.jsonc"] = wranglerJson({ d1Id: "TODO-step-04-d1-id", hdAp: "TODO-hd-ap", url: "https://todo-step-04-public-base-url.invalid" });
    expect(run(input, "local")).toMatchObject({ ok: true, findings: [] });
  });

  it("ignores a Step 03 name that appears only in a comment of the test config", () => {
    const input = clean();
    input["vitest.config.ts"] = `// was lsiw-step-03-connector-local\n${input["vitest.config.ts"]}`;
    expect(run(input, "local").ok).toBe(true);
  });
});

describe("the test config is also checked by the migrate and deploy guards", () => {
  it("fails in migrate mode when remoteBindings is true", () => {
    const input = clean();
    input["vitest.config.ts"] = vitestConfig({ remote: "remoteBindings: true" });
    expect(run(input, "migrate").ok).toBe(false);
    expect(run(input, "deploy").ok).toBe(false);
  });

  it("fails in migrate mode on a Step 03 name in the test config", () => {
    const input = clean();
    input["vitest.config.ts"] = vitestConfig({ fallback: "postgres://postgres:postgres@localhost:54341/lsiw-step-03-connector-ap-local" });
    expect(run(input, "migrate").ok).toBe(false);
  });

  it("vitestFindings reports nothing for the clean test config", () => {
    expect(vitestFindings(vitestConfig())).toEqual([]);
  });
});

describe("evals: the runner refuses a URL that names a Step 03 resource", () => {
  it("refuses a Step 03 host", () => {
    expect(checkWorkerUrl("https://lsiw-step-03-connector.example.workers.dev/mcp")).toContain("names a Step 03 resource");
  });

  it("hides credentials in a refused URL", () => {
    const message = checkWorkerUrl("https://user:secret-token@lsiw-step-03-connector.example.workers.dev/mcp");
    expect(message).toBeDefined();
    expect(message).not.toContain("secret-token");
  });

  it("accepts a Step 04 host", () => {
    expect(checkWorkerUrl("https://lsiw-step-04-connector.example.workers.dev/mcp")).toBeUndefined();
  });

  it("an evals script with no guard fails the migrate guard", () => {
    const input = clean();
    input["package.json"] = packageJson({ evals: "tsx scripts/run-evals.ts" });
    expect(run(input, "migrate").findings.some((f) => f.includes('"evals" does not run the guard first'))).toBe(true);
  });
});

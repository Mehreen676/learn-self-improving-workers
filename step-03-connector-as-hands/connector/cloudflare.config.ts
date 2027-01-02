import { bindings, defineConfig, exports, triggers } from "cf/config";

// Production Worker for Step 03. Staging is deferred, so only the production configuration is here.
// Durable Objects and the Workflow stay as env bindings (approved decision), and their classes are
// exported below. D1 migrations (migrations_dir) stay in wrangler.jsonc, which the D1 migration
// commands read, because this config schema has no migrations_dir field.

export default defineConfig({
  worker: {
    name: "lsiw-step-03-connector",
    compatibilityDate: "2026-12-12",
    entrypoint: "src/index.ts",
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        invocationLogs: true,
      },
      traces: {
        enabled: true,
        headSamplingRate: 1,
      },
    },
    triggers: [
      triggers.queue({
        deadLetterQueue: "lsiw-step-03-connector-order-imports-dlq",
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-03-connector-order-imports",
      }),
      triggers.queue({
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-03-connector-order-imports-dlq",
      }),
      triggers.queue({
        deadLetterQueue: "lsiw-step-03-connector-events-dlq",
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-03-connector-events",
      }),
      triggers.queue({
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-03-connector-events-dlq",
      }),
    ],
    env: {
      BETTER_AUTH_URL: bindings.text("https://lsiw-step-03-connector.azmatzohair15.workers.dev"),
      BILLING_SHOW_UPGRADE_LINK: bindings.text("true"),
      AUTH_DB: bindings.d1({
        name: "lsiw-step-03-connector-auth",
        id: "e163d9f5-c678-4218-bef5-066f795e5280",
      }),
      HYPERDRIVE: bindings.hyperdrive({
        id: "e48d78b297c048bba7f69e9b91e351b4",
      }),
      HYPERDRIVE_DEDICATED: bindings.hyperdrive({
        id: "4f0fc41daf5541cab86eb383ef93419a",
      }),
      HYPERDRIVE_AP: bindings.hyperdrive({
        id: "fec76de1c84e4a319f56727871983b0f",
      }),
      SETTINGS_KV: bindings.kv({
        id: "7b314a0d779a4ffc95430d047cbf27b7",
      }),
      ORDER_IMPORTS_QUEUE: bindings.queue({
        name: "lsiw-step-03-connector-order-imports",
      }),
      EVENTS_QUEUE: bindings.queue({
        name: "lsiw-step-03-connector-events",
      }),
      USER_STATE: bindings.durableObject({
        worker: "lsiw-step-03-connector",
        exportName: "UserState",
      }),
      USAGE_COUNTER: bindings.durableObject({
        worker: "lsiw-step-03-connector",
        exportName: "UsageCounter",
      }),
      SALES_REPORT_WORKFLOW: bindings.workflow({
        name: "lsiw-step-03-connector-sales-report",
        worker: "lsiw-step-03-connector",
        exportName: "SalesReportWorkflow",
      }),
      AI: bindings.ai({}),
    },
    exports: {
      UserState: exports.durableObject({
        storage: "sqlite",
      }),
      UsageCounter: exports.durableObject({
        storage: "sqlite",
      }),
      SalesReportWorkflow: exports.workflow({
        name: "lsiw-step-03-connector-sales-report",
      }),
    },
  },
});

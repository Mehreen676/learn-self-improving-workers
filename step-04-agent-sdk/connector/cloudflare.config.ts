import { bindings, defineConfig, exports, triggers } from "cf/config";

// Production Worker for Step 04. Staging is deferred, so only the production configuration is here.
// Durable Objects and the Workflow stay as env bindings (approved decision), and their classes are
// exported below. D1 migrations (migrations_dir) stay in wrangler.jsonc, which the D1 migration
// commands read, because this config schema has no migrations_dir field.

export default defineConfig({
  worker: {
    name: "lsiw-step-04-connector",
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
        deadLetterQueue: "lsiw-step-04-connector-order-imports-dlq",
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-04-connector-order-imports",
      }),
      triggers.queue({
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-04-connector-order-imports-dlq",
      }),
      triggers.queue({
        deadLetterQueue: "lsiw-step-04-connector-events-dlq",
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-04-connector-events",
      }),
      triggers.queue({
        maxBatchSize: 10,
        maxBatchTimeout: 5,
        maxRetries: 3,
        name: "lsiw-step-04-connector-events-dlq",
      }),
    ],
    env: {
      BETTER_AUTH_URL: bindings.text("https://todo-step-04-public-base-url.invalid"),
      BILLING_SHOW_UPGRADE_LINK: bindings.text("true"),
      // with `npx cf` or Wrangler, apply the migrations, then replace name and id.
      AUTH_DB: bindings.d1({
        name: "lsiw-step-04-connector-auth",
        id: "093935a8-9767-4af9-9329-c3119d6d71b1",
      }),
      // step-04 branch as stockroom_app (the learner runs the command), then replace this id.
      HYPERDRIVE_AP: bindings.hyperdrive({
        id: "0a90e96e68de426cbcb368451365ec7b",
      }),
      SETTINGS_KV: bindings.kv({
        id: "ee68d965175e4378b0dedbbd7f61a1bb",
      }),
      ORDER_IMPORTS_QUEUE: bindings.queue({
        name: "lsiw-step-04-connector-order-imports",
      }),
      EVENTS_QUEUE: bindings.queue({
        name: "lsiw-step-04-connector-events",
      }),
      USER_STATE: bindings.durableObject({
        worker: "lsiw-step-04-connector",
        exportName: "UserState",
      }),
      USAGE_COUNTER: bindings.durableObject({
        worker: "lsiw-step-04-connector",
        exportName: "UsageCounter",
      }),
      SALES_REPORT_WORKFLOW: bindings.workflow({
        name: "lsiw-step-04-connector-sales-report",
        worker: "lsiw-step-04-connector",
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
        name: "lsiw-step-04-connector-sales-report",
      }),
    },
  },
});

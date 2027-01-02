import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Step 14: Miniflare refuses to start a Worker with a Hyperdrive
// binding unless a LOCAL connection string is set for it — and this
// step has TWO Hyperdrive bindings (shared + dedicated). These are
// local-only placeholders (localhost, no real database, no real
// credentials): the Workers suite never runs business queries
// against them — it checks auth, discovery, the company tools that
// live in D1/KV, and that the database tools fail gracefully — while
// the business and tenancy suites below run the real SQL against
// PGlite. Real local strings can override them from the environment.
process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??=
	"postgres://postgres:postgres@localhost:54339/lsiw-step-04-connector-local";
process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE_DEDICATED ??=
	"postgres://postgres:postgres@localhost:54340/lsiw-step-04-connector-dedicated-local";
// Stage 4D: the AP binding gets the same kind of placeholder. The /mcp route tests inject their
// own AP database, so nothing connects here.
process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE_AP ??=
	"postgres://postgres:postgres@localhost:54341/lsiw-step-04-connector-ap-local";

// Two projects:
// - "workers": the MCP/auth surface, in the Workers runtime against
//   local (Miniflare) D1 + KV — the step 04 pattern, fully offline.
//   Includes the Workers half of the cross-tenant suite
//   (test/tenancy/tenancy-workers.test.ts): tokens that claim another
//   company, removal taking effect on the next call, settings cache
//   behaviour through the real tools.
// - "node": the business-data suite and the Node half of the
//   cross-tenant suite (test/tenancy/tenancy.test.ts), in Node
//   against two PGlite instances — the "shared" and "dedicated"
//   databases — running the same migrations and the same query code
//   the tools use against Neon.
export default defineConfig({
	test: {
		projects: [
			{
				plugins: [
					cloudflareTest({
						remoteBindings: false,
						wrangler: { configPath: "./wrangler.jsonc" },
						// Test-only secret: production has NO fallback and fails
						// closed when BETTER_AUTH_SECRET is unset
						// (src/auth-secret.ts). This value signs nothing real.
						miniflare: {
							// Test-only Hyperdrive for the sales tools. The production config has no sales bindings (Step 04 removes them),
							// so the offline suite supplies the same localhost placeholders it used before. Nothing here reaches a database.
							hyperdrives: {
								HYPERDRIVE: "postgres://postgres:postgres@localhost:54339/lsiw-step-04-connector-local",
								HYPERDRIVE_DEDICATED: "postgres://postgres:postgres@localhost:54340/lsiw-step-04-connector-dedicated-local",
							},
							bindings: {
								BETTER_AUTH_SECRET: "test-only-secret-for-offline-vitest-suite",
								// Test-only absolute URL on a reserved test domain. The placeholder in
								// wrangler.jsonc refuses to serve, so the suite needs a real value here.
								BETTER_AUTH_URL: "https://lsiw-step-04-connector.test",
							},
						},
					}),
				],
				test: {
					name: "workers",
					include: ["test/index.test.ts", "test/widgets.test.ts", "test/durable-objects.test.ts", "test/tenancy/tenancy-workers.test.ts", "test/billing-workers.test.ts", "test/machine-identity.test.ts", "test/machine-clients.test.ts", "test/library-token.test.ts", "test/machine-routing.test.ts", "test/ap/mcp-route.test.ts"],
				},
			},
			{
				test: {
					name: "node",
					include: ["test/business.test.ts", "test/tenancy/tenancy.test.ts", "test/widgets-scoping.test.ts", "test/skills.test.ts", "test/draft-submit.test.ts", "test/imports.test.ts", "test/report.test.ts", "test/tasks.test.ts", "test/events.test.ts", "test/security.test.ts", "test/observability.test.ts", "test/billing.test.ts", "test/inventory.test.ts", "test/evals-runner.test.ts", "test/ap/import.test.ts", "test/ap/tools.test.ts", "test/ap/isolation.test.ts", "test/ap/injection.test.ts", "test/ap/org-map.test.ts", "test/ap/production-db.test.ts", "test/ap/seed-loader.test.ts", "test/ap/pg-verify.test.ts", "test/base-url.test.ts", "test/deploy-guard.test.ts"],
					environment: "node",
				},
			},
		],
	},
});

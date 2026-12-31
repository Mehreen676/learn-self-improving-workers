/**
 * Step 03 machine identity, against the LOCAL D1 database (Miniflare), with claims
 * shaped as the library issues them. Synthetic companies and clients only.
 */
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import migrationSql from "../migrations/0000_auth_schema.sql?raw";
import tierMigrationSql from "../migrations/0001_tenant_tier.sql?raw";
import { machineAudienceError } from "../src/security";
import { resolveTenantContext } from "../src/tenant";

const ORG_A = "org-machine-a";
const ORG_B = "org-machine-b";
const ORG_MISSING = "org-machine-missing";
const USER_ID = "user-machine-admin";

async function seed(): Promise<void> {
	const statements = migrationSql
		.split("--> statement-breakpoint")
		.map((s) => s.trim())
		.filter(Boolean);
	await env.AUTH_DB.batch(statements.map((s: string) => env.AUTH_DB.prepare(s)));
	await env.AUTH_DB.prepare(tierMigrationSql.trim()).run();
	const now = Date.now();
	await env.AUTH_DB.batch([
		env.AUTH_DB.prepare("INSERT INTO organization (id, name, slug, created_at, tier) VALUES (?, ?, ?, ?, 'shared')").bind(ORG_A, "Company A", "company-a-m", now),
		env.AUTH_DB.prepare("INSERT INTO organization (id, name, slug, created_at, tier) VALUES (?, ?, ?, ?, 'shared')").bind(ORG_B, "Company B", "company-b-m", now),
		env.AUTH_DB.prepare("INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)").bind(USER_ID, "Admin", "admin@machine.test", now, now),
		env.AUTH_DB.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES (?, ?, ?, 'admin', ?)").bind("m-1", ORG_A, USER_ID, now),
		// Clients: the stored reference_id is the company binding.
		env.AUTH_DB.prepare("INSERT INTO oauth_client (id, client_id, redirect_uris, reference_id, disabled) VALUES (?, ?, '[]', ?, 0)").bind("c1", "client-a", ORG_A),
		env.AUTH_DB.prepare("INSERT INTO oauth_client (id, client_id, redirect_uris, reference_id, disabled) VALUES (?, ?, '[]', ?, 1)").bind("c2", "client-disabled", ORG_A),
		env.AUTH_DB.prepare("INSERT INTO oauth_client (id, client_id, redirect_uris, reference_id, disabled) VALUES (?, ?, '[]', ?, 0)").bind("c3", "client-b", ORG_B),
		env.AUTH_DB.prepare("INSERT INTO oauth_client (id, client_id, redirect_uris, reference_id, disabled) VALUES (?, ?, '[]', ?, 0)").bind("c4", "client-missing-org", ORG_MISSING),
	]);
}

function machine(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return { machine: true, client_id: "client-a", sub: "client-a", org_id: ORG_A, scope: "mcp:read", aud: "https://machine.test/mcp", ...overrides };
}

beforeAll(seed);

describe("machine identity (local D1)", () => {
	it("a valid machine token resolves to its company, without any member row", async () => {
		const ctx = await resolveTenantContext(env.AUTH_DB, machine());
		expect(ctx).not.toBeNull();
		expect(ctx?.orgId).toBe(ORG_A);
		expect(ctx?.role).toBe("machine");
		expect(ctx?.clientId).toBe("client-a");
	});

	it("a disabled client is refused", async () => {
		expect(await resolveTenantContext(env.AUTH_DB, machine({ client_id: "client-disabled", sub: "client-disabled" }))).toBeNull();
	});

	it("a stored reference_id that differs from the org_id claim is refused", async () => {
		expect(await resolveTenantContext(env.AUTH_DB, machine({ client_id: "client-b", sub: "client-b", org_id: ORG_A }))).toBeNull();
	});

	it("a token whose sub is not its client_id is refused", async () => {
		expect(await resolveTenantContext(env.AUTH_DB, machine({ sub: "someone-else" }))).toBeNull();
	});

	it("a token with any scope other than mcp:read is refused", async () => {
		expect(await resolveTenantContext(env.AUTH_DB, machine({ scope: "mcp:write" }))).toBeNull();
		expect(await resolveTenantContext(env.AUTH_DB, machine({ scope: "mcp:read admin" }))).toBeNull();
		expect(await resolveTenantContext(env.AUTH_DB, machine({ scope: "" }))).toBeNull();
	});

	it("an unknown client is refused", async () => {
		expect(await resolveTenantContext(env.AUTH_DB, machine({ client_id: "client-unknown", sub: "client-unknown" }))).toBeNull();
	});

	it("a client whose company does not exist is refused (fail closed)", async () => {
		expect(await resolveTenantContext(env.AUTH_DB, machine({ client_id: "client-missing-org", sub: "client-missing-org", org_id: ORG_MISSING }))).toBeNull();
	});

	it("a machine token with no audience is refused on the machine path", () => {
		expect(machineAudienceError(machine({ aud: undefined }))).toMatch(/no audience/);
		expect(machineAudienceError(machine({ aud: [] }))).toMatch(/no audience/);
		expect(machineAudienceError(machine())).toBeNull();
	});

	it("the user path is unchanged: a user token with membership still resolves to its role", async () => {
		const ctx = await resolveTenantContext(env.AUTH_DB, { sub: USER_ID, org_id: ORG_A, scope: "openid" });
		expect(ctx?.role).toBe("admin");
		expect(ctx?.orgId).toBe(ORG_A);
	});

	it("a user token for a company without membership is still refused", async () => {
		expect(await resolveTenantContext(env.AUTH_DB, { sub: USER_ID, org_id: ORG_B, scope: "openid" })).toBeNull();
	});
});

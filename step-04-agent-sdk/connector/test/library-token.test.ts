/**
 * Verifies a LIBRARY-ISSUED client-credentials token inside the Workers runtime (Miniflare
 * with local D1). The token is produced by the library's own token endpoint for a machine
 * client created through our endpoint, then presented to the real /mcp route.
 */
import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it, vi } from "vitest";

// First request in a file creates the library's signing keys in D1 and warms the Worker.
// That cold start can exceed the 5-second default under full-suite load. Timing only: no assertion changes.
vi.setConfig({ testTimeout: 30_000 });
import migrationSql from "../migrations/0000_auth_schema.sql?raw";
import tierMigrationSql from "../migrations/0001_tenant_tier.sql?raw";
import auditMigrationSql from "../migrations/0002_machine_client_audit.sql?raw";
import { createAuth } from "../src/auth";
import { handleMachineClientAdmin } from "../src/machine-clients";

const ORG = "org-lib-token";
const ADMIN = "u-lib-admin";
const BASE = "https://lsiw-step-04-connector.test";

async function seed(): Promise<void> {
	const statements = migrationSql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
	await env.AUTH_DB.batch(statements.map((s: string) => env.AUTH_DB.prepare(s)));
	await env.AUTH_DB.prepare(tierMigrationSql.trim()).run();
	for (const stmt of auditMigrationSql.split("--> statement-breakpoint")) {
		if (stmt.replace(/--.*$/gm, "").trim()) await env.AUTH_DB.prepare(stmt.trim()).run();
	}
	const now = Date.now();
	await env.AUTH_DB.batch([
		env.AUTH_DB.prepare("INSERT INTO organization (id, name, slug, created_at, tier) VALUES (?, 'Lib', 'lib-token', ?, 'shared')").bind(ORG, now),
		env.AUTH_DB.prepare("INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, 'Admin', 'a@lib.test', 0, ?, ?)").bind(ADMIN, now, now),
		env.AUTH_DB.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES ('m-lib', ?, ?, 'admin', ?)").bind(ORG, ADMIN, now),
	]);
}

function auth() {
	return createAuth({ db: env.AUTH_DB, baseURL: BASE, secret: (env as unknown as { BETTER_AUTH_SECRET: string }).BETTER_AUTH_SECRET });
}

async function issue(clientId: string, secret: string): Promise<Response> {
	const basic = `Basic ${btoa(`${clientId}:${secret}`)}`;
	const form = new URLSearchParams({ grant_type: "client_credentials", scope: "mcp:read", resource: `${BASE}/mcp` });
	return auth().handler(
		new Request(`${BASE}/api/auth/oauth2/token`, {
			method: "POST",
			headers: { "content-type": "application/x-www-form-urlencoded", authorization: basic },
			body: form.toString(),
		}),
	);
}

function decodePayload(jwt: string): Record<string, unknown> {
	const part = jwt.split(".")[1] ?? "";
	const json = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
	return JSON.parse(json) as Record<string, unknown>;
}

async function createClient(): Promise<{ client_id: string; client_secret: string }> {
	const res = await handleMachineClientAdmin(
		new Request(`${BASE}/admin/orgs/${ORG}/machine-clients`, { method: "POST", headers: { "content-type": "application/json", "x-test-user": ADMIN }, body: JSON.stringify({ name: "lib-token" }) }),
		{ db: env.AUTH_DB, resolveUserId: async (r) => r.headers.get("x-test-user"), mcpResource: `${BASE}/mcp` },
	);
	expect(res.status).toBe(201);
	return (await res.json()) as { client_id: string; client_secret: string };
}

beforeAll(seed);

describe("library-issued client-credentials token, verified in the Workers runtime", () => {
	it("the library accepts the secret we stored and issues an access token", async () => {
		const client = await createClient();
		const res = await issue(client.client_id, client.client_secret);
		expect(res.status, await res.clone().text()).toBe(200);
		const body = (await res.json()) as { access_token?: string };
		expect(typeof body.access_token).toBe("string");
	});

	it("the issued token carries the company and machine claims, with the audience of this server", async () => {
		const client = await createClient();
		const body = (await (await issue(client.client_id, client.client_secret)).json()) as { access_token: string };
		const payload = decodePayload(body.access_token);
		expect(payload.client_id).toBe(client.client_id);
		expect(payload.sub).toBe(client.client_id);
		expect(payload.org_id).toBe(ORG);
		expect(payload.machine).toBe(true);
		expect(String(payload.scope)).toContain("mcp:read");
		expect(JSON.stringify(payload.aud)).toContain(`${BASE}/mcp`);
	});

	it("the real /mcp route accepts the library-issued token (signature, audience and introspection)", async () => {
		const client = await createClient();
		const body = (await (await issue(client.client_id, client.client_secret)).json()) as { access_token: string };
		const res = await exports.default.fetch(
			new Request(`${BASE}/mcp`, {
				method: "POST",
				headers: { authorization: `Bearer ${body.access_token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
				body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
			}),
		);
		const text = await res.clone().text();
		expect(res.status, text).toBe(200);
		expect(text).toContain("tools");
	});

	it("a wrong secret is refused by the library", async () => {
		const client = await createClient();
		expect((await issue(client.client_id, "not-the-secret")).status).not.toBe(200);
	});

	it("after rotation, the old secret is refused and the new one is accepted", async () => {
		const client = await createClient();
		const rotated = await handleMachineClientAdmin(
			new Request(`${BASE}/admin/orgs/${ORG}/machine-clients/${client.client_id}/rotate-secret`, { method: "POST", headers: { "x-test-user": ADMIN } }),
			{ db: env.AUTH_DB, resolveUserId: async (r) => r.headers.get("x-test-user"), mcpResource: `${BASE}/mcp` },
		);
		const next = ((await rotated.json()) as { client_secret: string }).client_secret;
		expect((await issue(client.client_id, client.client_secret)).status).not.toBe(200);
		expect((await issue(client.client_id, next)).status).toBe(200);
	});

	it("after disable, the library refuses to issue a new token", async () => {
		const client = await createClient();
		await handleMachineClientAdmin(
			new Request(`${BASE}/admin/orgs/${ORG}/machine-clients/${client.client_id}/disable`, { method: "POST", headers: { "x-test-user": ADMIN } }),
			{ db: env.AUTH_DB, resolveUserId: async (r) => r.headers.get("x-test-user"), mcpResource: `${BASE}/mcp` },
		);
		expect((await issue(client.client_id, client.client_secret)).status).not.toBe(200);
	});
});

describe("a token issued before its client is disabled", () => {
	it("is refused by /mcp on the next call, with no new token issued", async () => {
		const client = await createClient();
		const body = (await (await issue(client.client_id, client.client_secret)).json()) as { access_token: string };
		const callMcp = (token: string) =>
			exports.default.fetch(
				new Request(`${BASE}/mcp`, {
					method: "POST",
					headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
					body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
				}),
			);
		const before = await callMcp(body.access_token);
		expect(before.status).toBe(200);

		const disabled = await handleMachineClientAdmin(
			new Request(`${BASE}/admin/orgs/${ORG}/machine-clients/${client.client_id}/disable`, { method: "POST", headers: { "x-test-user": ADMIN } }),
			{ db: env.AUTH_DB, resolveUserId: async (r) => r.headers.get("x-test-user"), mcpResource: `${BASE}/mcp` },
		);
		expect(disabled.status).toBe(200);

		const after = await callMcp(body.access_token);
		const text = await after.text();
		expect([401, 403]).toContain(after.status);
		expect(text).not.toContain("tools");
	});

	it("a token issued before its client is deleted is refused by /mcp on the next call", async () => {
		const client = await createClient();
		const body = (await (await issue(client.client_id, client.client_secret)).json()) as { access_token: string };
		const callMcp = (token: string) =>
			exports.default.fetch(
				new Request(`${BASE}/mcp`, {
					method: "POST",
					headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
					body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
				}),
			);
		expect((await callMcp(body.access_token)).status).toBe(200);

		const deleted = await handleMachineClientAdmin(
			new Request(`${BASE}/admin/orgs/${ORG}/machine-clients/${client.client_id}`, { method: "DELETE", headers: { "x-test-user": ADMIN } }),
			{ db: env.AUTH_DB, resolveUserId: async (r) => r.headers.get("x-test-user"), mcpResource: `${BASE}/mcp` },
		);
		expect(deleted.status).toBe(200);

		const after = await callMcp(body.access_token);
		const text = await after.text();
		expect([401, 403]).toContain(after.status);
		expect(text).not.toContain("tools");
	});
});

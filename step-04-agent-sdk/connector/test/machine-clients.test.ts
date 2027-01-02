/**
 * Machine-client admin endpoints, against the LOCAL D1 emulator (Miniflare).
 * Synthetic companies and users only. Signed-in user is injected via a header in tests;
 * production resolves it from the Better Auth session.
 */
import { env } from "cloudflare:workers";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import migrationSql from "../migrations/0000_auth_schema.sql?raw";
import tierMigrationSql from "../migrations/0001_tenant_tier.sql?raw";
import auditMigrationSql from "../migrations/0002_machine_client_audit.sql?raw";
import { handleMachineClientAdmin, hashClientSecret } from "../src/machine-clients";
import { resolveTenantContext } from "../src/tenant";

const ORG_A = "org-mc-a";
const ORG_B = "org-mc-b";
const ADMIN_A = "u-admin-a";
const MEMBER_A = "u-member-a";
const DEMOTED_A = "u-demoted-a";
const ADMIN_B = "u-admin-b";
const BASE = "https://lsiw-step-04-connector.test";

async function seed(): Promise<void> {
	const statements = migrationSql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
	await env.AUTH_DB.batch(statements.map((s: string) => env.AUTH_DB.prepare(s)));
	await env.AUTH_DB.prepare(tierMigrationSql.trim()).run();
	for (const stmt of auditMigrationSql.split("--> statement-breakpoint")) {
		if (stmt.replace(/--.*$/gm, "").trim()) await env.AUTH_DB.prepare(stmt.trim()).run();
	}
	const now = Date.now();
	const user = (id: string) => env.AUTH_DB.prepare("INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)").bind(id, id, `${id}@mc.test`, now, now);
	const member = (id: string, org: string, role: string) => env.AUTH_DB.prepare("INSERT INTO member (id, organization_id, user_id, role, created_at) VALUES (?, ?, ?, ?, ?)").bind(`m-${id}-${org}`, org, id, role, now);
	await env.AUTH_DB.batch([
		env.AUTH_DB.prepare("INSERT INTO organization (id, name, slug, created_at, tier) VALUES (?, ?, ?, ?, 'shared')").bind(ORG_A, "A", "mc-a", now),
		env.AUTH_DB.prepare("INSERT INTO organization (id, name, slug, created_at, tier) VALUES (?, ?, ?, ?, 'shared')").bind(ORG_B, "B", "mc-b", now),
		user(ADMIN_A), user(MEMBER_A), user(DEMOTED_A), user(ADMIN_B),
		member(ADMIN_A, ORG_A, "admin"), member(MEMBER_A, ORG_A, "member"), member(DEMOTED_A, ORG_A, "admin"), member(ADMIN_B, ORG_B, "admin"),
	]);
}

function call(method: string, path: string, user: string | null, body?: unknown): Promise<Response> {
	const headers: Record<string, string> = { "content-type": "application/json" };
	if (user) headers["x-test-user"] = user;
	return handleMachineClientAdmin(
		new Request(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }),
		{ db: env.AUTH_DB, resolveUserId: async (r) => r.headers.get("x-test-user"), mcpResource: `${BASE}/mcp` },
	);
}

const adminPath = (org: string, client?: string, sub?: string) =>
	`/admin/orgs/${org}/machine-clients${client ? `/${client}` : ""}${sub ? `/${sub}` : ""}`;

async function createAs(user: string, org: string, name: string): Promise<{ client_id: string; client_secret: string }> {
	const res = await call("POST", adminPath(org), user, { name });
	expect(res.status).toBe(201);
	return (await res.json()) as { client_id: string; client_secret: string };
}

async function row(clientId: string): Promise<Record<string, unknown> | null> {
	return env.AUTH_DB.prepare("SELECT * FROM oauth_client WHERE client_id = ?").bind(clientId).first();
}

async function auditRows(clientId: string): Promise<Array<{ action: string; detail: string | null }>> {
	const res = await env.AUTH_DB.prepare("SELECT action, detail FROM machine_client_audit WHERE client_id = ? ORDER BY occurred_at, action").bind(clientId).all<{ action: string; detail: string | null }>();
	return res.results;
}

beforeAll(seed);
afterEach(async () => {
	await env.AUTH_DB.exec("DROP TRIGGER IF EXISTS fail_audit");
});

describe("permissions (checked on every request)", () => {
	it("refuses an unsigned-in request with 401", async () => {
		expect((await call("GET", adminPath(ORG_A), null)).status).toBe(401);
	});

	it("refuses a member (not an admin) on every action", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "perm-check");
		expect((await call("GET", adminPath(ORG_A), MEMBER_A)).status).toBe(403);
		expect((await call("POST", adminPath(ORG_A), MEMBER_A, { name: "x" })).status).toBe(403);
		expect((await call("POST", adminPath(ORG_A, created.client_id, "rotate-secret"), MEMBER_A)).status).toBe(403);
		expect((await call("POST", adminPath(ORG_A, created.client_id, "disable"), MEMBER_A)).status).toBe(403);
		expect((await call("DELETE", adminPath(ORG_A, created.client_id), MEMBER_A)).status).toBe(403);
	});

	it("refuses an admin of another company", async () => {
		expect((await call("GET", adminPath(ORG_A), ADMIN_B)).status).toBe(403);
		expect((await call("POST", adminPath(ORG_A), ADMIN_B, { name: "x" })).status).toBe(403);
	});

	it("re-checks membership on every request: a demoted admin is refused on the next call", async () => {
		expect((await call("GET", adminPath(ORG_A), DEMOTED_A)).status).toBe(200);
		await env.AUTH_DB.prepare("UPDATE member SET role = 'member' WHERE user_id = ? AND organization_id = ?").bind(DEMOTED_A, ORG_A).run();
		expect((await call("GET", adminPath(ORG_A), DEMOTED_A)).status).toBe(403);
	});
});

describe("tenant isolation", () => {
	it("an admin of company A cannot change company B's machine client, and the row is unchanged", async () => {
		const b = await createAs(ADMIN_B, ORG_B, "b-only");
		expect((await call("POST", adminPath(ORG_A, b.client_id, "disable"), ADMIN_A)).status).toBe(404);
		expect((await call("POST", adminPath(ORG_A, b.client_id, "rotate-secret"), ADMIN_A)).status).toBe(404);
		expect((await call("DELETE", adminPath(ORG_A, b.client_id), ADMIN_A)).status).toBe(404);
		expect((await row(b.client_id))?.disabled).toBe(0);
		expect((await row(b.client_id))?.reference_id).toBe(ORG_B);
	});

	it("an ordinary (user-created) client with no company binding is never touched", async () => {
		await env.AUTH_DB.prepare("INSERT INTO oauth_client (id, client_id, redirect_uris, reference_id, disabled) VALUES ('u1', 'user-client', '[]', NULL, 0)").run();
		expect((await call("POST", adminPath(ORG_A, "user-client", "disable"), ADMIN_A)).status).toBe(404);
		expect((await call("DELETE", adminPath(ORG_A, "user-client"), ADMIN_A)).status).toBe(404);
		expect((await row("user-client"))?.disabled).toBe(0);
	});

	it("the list shows only the caller's company clients", async () => {
		await createAs(ADMIN_B, ORG_B, "b-listed");
		const res = await call("GET", adminPath(ORG_A), ADMIN_A);
		const body = (await res.json()) as { clients: Array<{ name: string }> };
		expect(body.clients.some((c) => c.name === "b-listed")).toBe(false);
	});
});

describe("secret handling", () => {
	it("stores only the SHA-256 digest, returns the secret once, and never in list or audit", async () => {
		const spies = ["log", "info", "warn", "error", "debug"].map((m) => vi.spyOn(console, m as "log"));
		const created = await createAs(ADMIN_A, ORG_A, "secret-check");
		const stored = (await row(created.client_id))?.client_secret;
		expect(stored).toBe(await hashClientSecret(created.client_secret));
		expect(stored).not.toBe(created.client_secret);

		const listed = await (await call("GET", adminPath(ORG_A), ADMIN_A)).text();
		expect(listed.includes(created.client_secret)).toBe(false);
		const audit = JSON.stringify(await auditRows(created.client_id));
		expect(audit.includes(created.client_secret)).toBe(false);
		expect(audit.includes(String(stored))).toBe(false);

		const logged = spies.flatMap((s) => s.mock.calls).map((args) => JSON.stringify(args)).join("\n");
		expect(logged.includes(created.client_secret)).toBe(false);
		spies.forEach((s) => s.mockRestore());
	});

	it("rotation issues a new secret, the old one no longer matches, and the response is no-store", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "rotate-check");
		const res = await call("POST", adminPath(ORG_A, created.client_id, "rotate-secret"), ADMIN_A);
		expect(res.status).toBe(200);
		expect(res.headers.get("cache-control")).toBe("no-store");
		const next = ((await res.json()) as { client_secret: string }).client_secret;
		expect(next).not.toBe(created.client_secret);
		expect((await row(created.client_id))?.client_secret).toBe(await hashClientSecret(next));
	});
});

describe("actions and audit", () => {
	it("create writes the client and one create audit row", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "audited-create");
		expect((await row(created.client_id))?.reference_id).toBe(ORG_A);
		expect((await auditRows(created.client_id)).map((r) => r.action)).toEqual(["create"]);
	});

	it("disable is refused by the tenant resolver on the next token", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "to-disable");
		expect((await call("POST", adminPath(ORG_A, created.client_id, "disable"), ADMIN_A)).status).toBe(200);
		const claims = { machine: true, client_id: created.client_id, sub: created.client_id, org_id: ORG_A, scope: "mcp:read", aud: `${BASE}/mcp` };
		expect(await resolveTenantContext(env.AUTH_DB, claims)).toBeNull();
		expect((await auditRows(created.client_id)).map((r) => r.action)).toEqual(["create", "disable"]);
	});

	it("update refuses any scope other than mcp:read", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "scope-check");
		expect((await call("PATCH", adminPath(ORG_A, created.client_id), ADMIN_A, { scopes: ["mcp:write"] })).status).toBe(400);
		expect((await call("PATCH", adminPath(ORG_A, created.client_id), ADMIN_A, { scopes: ["mcp:read", "admin"] })).status).toBe(400);
		expect((await call("PATCH", adminPath(ORG_A, created.client_id), ADMIN_A, { name: "renamed" })).status).toBe(200);
		expect((await row(created.client_id))?.name).toBe("renamed");
	});

	it("delete removes the client and records a delete audit row", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "to-delete");
		expect((await call("DELETE", adminPath(ORG_A, created.client_id), ADMIN_A)).status).toBe(200);
		expect(await row(created.client_id)).toBeNull();
		expect((await auditRows(created.client_id)).map((r) => r.action)).toEqual(["create", "delete"]);
	});

	it("append-only: the audit table refuses updates", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "append-only");
		await expect(env.AUTH_DB.prepare("UPDATE machine_client_audit SET detail = 'x' WHERE client_id = ?").bind(created.client_id).run()).rejects.toThrow();
	});
});

describe("audit atomicity (fail closed)", () => {
	async function failAudit(): Promise<void> {
		await env.AUTH_DB.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON machine_client_audit BEGIN SELECT RAISE(ABORT, 'audit unavailable'); END;");
	}

	it("a create whose audit cannot be written leaves no client behind", async () => {
		await failAudit();
		const res = await call("POST", adminPath(ORG_A), ADMIN_A, { name: "atomic-create" });
		expect(res.status).toBe(500);
		const left = await env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM oauth_client WHERE name = 'atomic-create'").first<{ n: number }>();
		expect(left?.n).toBe(0);
	});

	it("a disable whose audit cannot be written does not disable the client", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "atomic-disable");
		await failAudit();
		expect((await call("POST", adminPath(ORG_A, created.client_id, "disable"), ADMIN_A)).status).toBe(500);
		expect((await row(created.client_id))?.disabled).toBe(0);
	});

	it("a rotation whose audit cannot be written keeps the old secret", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "atomic-rotate");
		const before = (await row(created.client_id))?.client_secret;
		await failAudit();
		expect((await call("POST", adminPath(ORG_A, created.client_id, "rotate-secret"), ADMIN_A)).status).toBe(500);
		expect((await row(created.client_id))?.client_secret).toBe(before);
	});

	it("a delete whose audit cannot be written keeps the client", async () => {
		const created = await createAs(ADMIN_A, ORG_A, "atomic-delete");
		await failAudit();
		expect((await call("DELETE", adminPath(ORG_A, created.client_id), ADMIN_A)).status).toBe(500);
		expect(await row(created.client_id)).not.toBeNull();
	});
});

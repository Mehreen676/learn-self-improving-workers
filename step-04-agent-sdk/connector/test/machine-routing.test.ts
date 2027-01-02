/**
 * Machine-client admin: the REAL session path (Better Auth getSession) and the Worker's
 * actual fetch routing. Local Miniflare D1 only. Synthetic users only. No user is injected.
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

const BASE = "https://lsiw-step-04-connector.test";
const SECRET = (env as unknown as { BETTER_AUTH_SECRET: string }).BETTER_AUTH_SECRET;

async function seed(): Promise<void> {
	const statements = migrationSql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
	await env.AUTH_DB.batch(statements.map((s: string) => env.AUTH_DB.prepare(s)));
	await env.AUTH_DB.prepare(tierMigrationSql.trim()).run();
	for (const stmt of auditMigrationSql.split("--> statement-breakpoint")) {
		if (stmt.replace(/--.*$/gm, "").trim()) await env.AUTH_DB.prepare(stmt.trim()).run();
	}
}

/** Real sign-up through the Worker. The sign-up hook creates a personal company with this user as admin. */
async function signUp(email: string): Promise<{ cookie: string; userId: string; orgId: string }> {
	const res = await exports.default.fetch(
		new Request(`${BASE}/api/auth/sign-up/email`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: BASE },
			body: JSON.stringify({ email, password: "test-password-123", name: email.split("@")[0] }),
		}),
	);
	expect(res.status).toBe(200);
	const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
	const body = (await res.json()) as { user: { id: string } };
	const membership = await env.AUTH_DB.prepare("SELECT organization_id AS orgId, role FROM member WHERE user_id = ?").bind(body.user.id).first<{ orgId: string; role: string }>();
	expect(membership?.role).toBe("admin");
	return { cookie, userId: body.user.id, orgId: membership?.orgId ?? "" };
}

function fetchAdmin(method: string, path: string, cookie: string | null, body?: unknown): Promise<Response> {
	const headers: Record<string, string> = { "content-type": "application/json" };
	if (cookie) headers.cookie = cookie;
	return exports.default.fetch(new Request(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
}

beforeAll(seed);

describe("the real session path (Better Auth getSession)", () => {
	it("resolves a signed-in admin from the session cookie and allows the admin endpoints", async () => {
		const admin = await signUp("session-admin@routing.test");
		const auth = createAuth({ db: env.AUTH_DB, baseURL: BASE, secret: SECRET });
		const res = await handleMachineClientAdmin(
			new Request(`${BASE}/admin/orgs/${admin.orgId}/machine-clients`, { headers: { cookie: admin.cookie } }),
			{
				db: env.AUTH_DB,
				resolveUserId: async (r) => (await auth.api.getSession({ headers: r.headers }))?.user?.id ?? null,
				mcpResource: `${BASE}/mcp`,
			},
		);
		expect(res.status).toBe(200);
	});

	it("refuses a request with no session cookie, and with a forged cookie", async () => {
		const admin = await signUp("no-session@routing.test");
		const auth = createAuth({ db: env.AUTH_DB, baseURL: BASE, secret: SECRET });
		const resolve = async (r: Request) => (await auth.api.getSession({ headers: r.headers }))?.user?.id ?? null;
		const deps = { db: env.AUTH_DB, resolveUserId: resolve, mcpResource: `${BASE}/mcp` };
		const none = await handleMachineClientAdmin(new Request(`${BASE}/admin/orgs/${admin.orgId}/machine-clients`), deps);
		expect(none.status).toBe(401);
		const forged = await handleMachineClientAdmin(
			new Request(`${BASE}/admin/orgs/${admin.orgId}/machine-clients`, { headers: { cookie: "better-auth.session_token=forged.value" } }),
			deps,
		);
		expect(forged.status).toBe(401);
	});
});

describe("Worker routing (the real fetch, not the handler)", () => {
	it("an admin can create, list and disable a machine client through fetch, and the secret is shown once", async () => {
		const admin = await signUp("routing-admin@routing.test");
		const created = await fetchAdmin("POST", `/admin/orgs/${admin.orgId}/machine-clients`, admin.cookie, { name: "routed" });
		expect(created.status).toBe(201);
		const createdBody = (await created.json()) as { client_id: string; client_secret: string };
		expect(typeof createdBody.client_secret).toBe("string");

		const listed = await fetchAdmin("GET", `/admin/orgs/${admin.orgId}/machine-clients`, admin.cookie);
		expect(listed.status).toBe(200);
		const listText = await listed.text();
		expect(listText).toContain(createdBody.client_id);
		expect(listText.includes(createdBody.client_secret)).toBe(false);

		const disabled = await fetchAdmin("POST", `/admin/orgs/${admin.orgId}/machine-clients/${createdBody.client_id}/disable`, admin.cookie);
		expect(disabled.status).toBe(200);
	});

	it("a signed-in user who is not an admin of the company gets 403 through fetch", async () => {
		const owner = await signUp("owner-other@routing.test");
		const stranger = await signUp("stranger@routing.test");
		const res = await fetchAdmin("GET", `/admin/orgs/${owner.orgId}/machine-clients`, stranger.cookie);
		expect(res.status).toBe(403);
	});

	it("no session through fetch gets 401, and nothing is created", async () => {
		const admin = await signUp("no-cookie-fetch@routing.test");
		const res = await fetchAdmin("POST", `/admin/orgs/${admin.orgId}/machine-clients`, null, { name: "should-not-exist" });
		expect(res.status).toBe(401);
		const left = await env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM oauth_client WHERE name = 'should-not-exist'").first<{ n: number }>();
		expect(left?.n).toBe(0);
	});
});

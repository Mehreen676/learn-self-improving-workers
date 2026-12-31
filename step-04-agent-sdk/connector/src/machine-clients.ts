/**
 * Step 03 machine-client admin endpoints (company machine clients only).
 *
 * - Only a CURRENT organisation admin of the company may act. Membership is re-read
 *   from the member table on every request.
 * - A client is managed only if its stored reference_id equals the company in the path.
 *   Ordinary (user-created) clients have no reference_id and are never touched here.
 * - Each change and its machine_client_audit row are written in ONE D1 batch. If the
 *   audit row cannot be written, the whole batch is rejected and nothing changes.
 * - Client secrets are generated here, shown once in the create or rotate response,
 *   stored only as SHA-256 (base64url, no padding), the library's default, and never logged.
 */

export interface MachineClientAdminDeps {
	db: D1Database;
	/** Returns the signed-in user's ID, or null. Production: the Better Auth session. */
	resolveUserId: (request: Request) => Promise<string | null>;
	/** The MCP resource identifier this server issues tokens for: <base>/mcp. */
	mcpResource: string;
}

const SCOPE = "mcp:read";
const ROUTE = /^\/admin\/orgs\/([^/]+)\/machine-clients(?:\/([^/]+)(?:\/(rotate-secret|disable))?)?$/;

function toBase64Url(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomToken(bytes: number): string {
	return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** The library's default stored-secret format: SHA-256, base64url, no padding. */
export async function hashClientSecret(secret: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
	return toBase64Url(new Uint8Array(digest));
}

function reply(body: unknown, status: number): Response {
	return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function isCurrentOrgAdmin(db: D1Database, userId: string, orgId: string): Promise<boolean> {
	const row = await db
		.prepare("SELECT role FROM member WHERE user_id = ? AND organization_id = ?")
		.bind(userId, orgId)
		.first<{ role: string }>();
	return row?.role === "admin";
}

async function machineClientExists(db: D1Database, orgId: string, clientId: string): Promise<boolean> {
	const row = await db
		.prepare("SELECT client_id FROM oauth_client WHERE client_id = ? AND reference_id = ?")
		.bind(clientId, orgId)
		.first();
	return row !== null;
}

/**
 * The audit row is inserted with outcome = CASE WHEN <the change is visible> THEN 'ok' END.
 * If the change did not happen (for example the client vanished), outcome is NULL, the
 * NOT NULL constraint fails, and the batch rolls back, so the change is undone too.
 */
function auditStatement(
	db: D1Database,
	args: { auditId: string; orgId: string; clientId: string; action: string; actorUserId: string; now: number; detail: Record<string, unknown>; condition: string; conditionBinds: unknown[] },
): D1PreparedStatement {
	return db
		.prepare(
			`INSERT INTO machine_client_audit (audit_id, org_id, client_id, action, actor_user_id, outcome, occurred_at, detail)
			 SELECT ?, ?, ?, ?, ?, CASE WHEN ${args.condition} THEN 'ok' END, ?, ?`,
		)
		.bind(
			args.auditId,
			args.orgId,
			args.clientId,
			args.action,
			args.actorUserId,
			...args.conditionBinds,
			args.now,
			JSON.stringify(args.detail),
		);
}

export async function handleMachineClientAdmin(request: Request, deps: MachineClientAdminDeps): Promise<Response> {
	const match = ROUTE.exec(new URL(request.url).pathname);
	if (!match) return reply({ error: "not_found" }, 404);
	const orgId = decodeURIComponent(match[1] ?? "");
	const clientId = match[2] ? decodeURIComponent(match[2]) : null;
	const sub = match[3] ?? null;

	const userId = await deps.resolveUserId(request);
	if (!userId) return reply({ error: "unauthenticated", message: "Sign in as a company admin." }, 401);
	if (!(await isCurrentOrgAdmin(deps.db, userId, orgId))) {
		return reply({ error: "forbidden", message: "Only a current admin of this company may manage machine clients." }, 403);
	}

	const method = request.method;
	if (!clientId) {
		if (method === "GET") return listClients(deps.db, orgId);
		if (method === "POST") return createClient(request, deps.db, orgId, userId, deps.mcpResource);
		return reply({ error: "method_not_allowed" }, 405);
	}
	if (!(await machineClientExists(deps.db, orgId, clientId))) {
		// Same answer for "another company's client" and "no such client": no cross-company leak.
		return reply({ error: "not_found" }, 404);
	}
	if (sub === "rotate-secret" && method === "POST") return rotateSecret(deps.db, orgId, clientId, userId);
	if (sub === "disable" && method === "POST") return disableClient(deps.db, orgId, clientId, userId);
	if (!sub && method === "PATCH") return updateClient(request, deps.db, orgId, clientId, userId);
	if (!sub && method === "DELETE") return deleteClient(deps.db, orgId, clientId, userId);
	return reply({ error: "method_not_allowed" }, 405);
}

async function listClients(db: D1Database, orgId: string): Promise<Response> {
	const rows = await db
		.prepare(
			"SELECT client_id, name, disabled, client_credentials_scopes, created_at FROM oauth_client WHERE reference_id = ? ORDER BY created_at",
		)
		.bind(orgId)
		.all<{ client_id: string; name: string | null; disabled: number | null; client_credentials_scopes: string | null; created_at: number | null }>();
	// No secret, hash or token value is ever selected or returned here.
	return reply(
		{
			clients: rows.results.map((row) => ({
				client_id: row.client_id,
				name: row.name,
				disabled: Boolean(row.disabled),
				scopes: parseScopes(row.client_credentials_scopes),
				created_at: row.created_at,
			})),
		},
		200,
	);
}

function parseScopes(value: string | null): string[] {
	try {
		const parsed: unknown = JSON.parse(value ?? "[]");
		return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string") : [];
	} catch {
		return [];
	}
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
	try {
		const body: unknown = await request.json();
		return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

function validName(value: unknown): string | null {
	return typeof value === "string" && value.trim().length > 0 && value.length <= 80 ? value.trim() : null;
}

async function createClient(request: Request, db: D1Database, orgId: string, actorUserId: string, mcpResource: string): Promise<Response> {
	const body = (await readJson(request)) ?? {};
	const name = validName(body.name ?? "machine client");
	if (!name) return reply({ error: "invalid_name", message: "name must be 1 to 80 characters." }, 400);
	const clientId = `mc_${randomToken(12)}`;
	const secret = randomToken(32);
	const hashed = await hashClientSecret(secret);
	const now = Date.now();
	const scopesJson = JSON.stringify([SCOPE]);
	const insert = db
		.prepare(
			`INSERT INTO oauth_client (id, client_id, client_secret, redirect_uris, grant_types, token_endpoint_auth_method,
			   scopes, client_credentials_scopes, reference_id, disabled, name, created_at, updated_at)
			 VALUES (?, ?, ?, '[]', '["client_credentials"]', 'client_secret_basic', ?, ?, ?, 0, ?, ?, ?)`,
		)
		.bind(crypto.randomUUID(), clientId, hashed, scopesJson, scopesJson, orgId, name, now, now);
	// The library only issues tokens for clients linked to the resource. Create the resource row if it is
	// missing, then the link row, in the same batch, so nothing is left half-made.
	const resourceRow = db
		.prepare(
			`INSERT INTO oauth_resource (id, identifier, name, created_at, updated_at, disabled, policy_version)
			 SELECT ?, ?, 'MCP server', ?, ?, 0, 1
			 WHERE NOT EXISTS (SELECT 1 FROM oauth_resource WHERE identifier = ?)`,
		)
		.bind(crypto.randomUUID(), mcpResource, now, now, mcpResource);
	const link = db
		.prepare("INSERT INTO oauth_client_resource (id, client_id, resource_id, created_at) VALUES (?, ?, ?, ?)")
		.bind(crypto.randomUUID(), clientId, mcpResource, now);
	const audit = auditStatement(db, {
		auditId: crypto.randomUUID(), orgId, clientId, action: "create", actorUserId, now,
		detail: { name, scopes: [SCOPE] },
		condition: "EXISTS (SELECT 1 FROM oauth_client WHERE client_id = ? AND reference_id = ?)",
		conditionBinds: [clientId, orgId],
	});
	try {
		await db.batch([insert, resourceRow, link, audit]);
	} catch {
		return reply({ error: "rejected", message: "The change was not made: it could not be recorded in the audit log." }, 500);
	}
	// The secret is returned exactly once, here. It is not logged or stored in plain text.
	return reply({ client_id: clientId, client_secret: secret, name, scopes: [SCOPE], disabled: false }, 201);
}

async function rotateSecret(db: D1Database, orgId: string, clientId: string, actorUserId: string): Promise<Response> {
	const secret = randomToken(32);
	const hashed = await hashClientSecret(secret);
	const now = Date.now();
	const update = db
		.prepare("UPDATE oauth_client SET client_secret = ?, updated_at = ? WHERE client_id = ? AND reference_id = ?")
		.bind(hashed, now, clientId, orgId);
	const audit = auditStatement(db, {
		auditId: crypto.randomUUID(), orgId, clientId, action: "rotate_secret", actorUserId, now, detail: {},
		condition: "EXISTS (SELECT 1 FROM oauth_client WHERE client_id = ? AND reference_id = ? AND client_secret = ?)",
		conditionBinds: [clientId, orgId, hashed],
	});
	try {
		await db.batch([update, audit]);
	} catch {
		return reply({ error: "rejected", message: "The change was not made: it could not be recorded in the audit log." }, 500);
	}
	return reply({ client_id: clientId, client_secret: secret }, 200);
}

async function disableClient(db: D1Database, orgId: string, clientId: string, actorUserId: string): Promise<Response> {
	const now = Date.now();
	const update = db.prepare("UPDATE oauth_client SET disabled = 1, updated_at = ? WHERE client_id = ? AND reference_id = ?").bind(now, clientId, orgId);
	const audit = auditStatement(db, {
		auditId: crypto.randomUUID(), orgId, clientId, action: "disable", actorUserId, now, detail: {},
		condition: "EXISTS (SELECT 1 FROM oauth_client WHERE client_id = ? AND reference_id = ? AND disabled = 1)",
		conditionBinds: [clientId, orgId],
	});
	try {
		await db.batch([update, audit]);
	} catch {
		return reply({ error: "rejected", message: "The change was not made: it could not be recorded in the audit log." }, 500);
	}
	return reply({ client_id: clientId, disabled: true }, 200);
}

async function updateClient(request: Request, db: D1Database, orgId: string, clientId: string, actorUserId: string): Promise<Response> {
	const body = (await readJson(request)) ?? {};
	const hasName = body.name !== undefined;
	const hasScopes = body.scopes !== undefined;
	if (!hasName && !hasScopes) return reply({ error: "nothing_to_change" }, 400);
	const name = hasName ? validName(body.name) : null;
	if (hasName && !name) return reply({ error: "invalid_name", message: "name must be 1 to 80 characters." }, 400);
	let scopesJson: string | null = null;
	if (hasScopes) {
		const scopes = body.scopes;
		// Machine clients may hold only mcp:read. Any other scope is refused.
		if (!Array.isArray(scopes) || scopes.length === 0 || scopes.some((s) => s !== SCOPE)) {
			return reply({ error: "invalid_scope", message: `Only ${SCOPE} may be granted to a machine client.` }, 400);
		}
		scopesJson = JSON.stringify([SCOPE]);
	}
	const now = Date.now();
	const update = db
		.prepare(
			`UPDATE oauth_client SET name = COALESCE(?, name),
			   scopes = COALESCE(?, scopes), client_credentials_scopes = COALESCE(?, client_credentials_scopes), updated_at = ?
			 WHERE client_id = ? AND reference_id = ?`,
		)
		.bind(name, scopesJson, scopesJson, now, clientId, orgId);
	const audit = auditStatement(db, {
		auditId: crypto.randomUUID(), orgId, clientId, action: "update", actorUserId, now,
		detail: { ...(name ? { name } : {}), ...(scopesJson ? { scopes: [SCOPE] } : {}) },
		condition: "EXISTS (SELECT 1 FROM oauth_client WHERE client_id = ? AND reference_id = ?)",
		conditionBinds: [clientId, orgId],
	});
	try {
		await db.batch([update, audit]);
	} catch {
		return reply({ error: "rejected", message: "The change was not made: it could not be recorded in the audit log." }, 500);
	}
	return reply({ client_id: clientId, updated: true }, 200);
}

async function deleteClient(db: D1Database, orgId: string, clientId: string, actorUserId: string): Promise<Response> {
	const now = Date.now();
	const remove = db.prepare("DELETE FROM oauth_client WHERE client_id = ? AND reference_id = ?").bind(clientId, orgId);
	const audit = auditStatement(db, {
		auditId: crypto.randomUUID(), orgId, clientId, action: "delete", actorUserId, now, detail: {},
		condition: "NOT EXISTS (SELECT 1 FROM oauth_client WHERE client_id = ? AND reference_id = ?)",
		conditionBinds: [clientId, orgId],
	});
	try {
		await db.batch([remove, audit]);
	} catch {
		return reply({ error: "rejected", message: "The change was not made: it could not be recorded in the audit log." }, 500);
	}
	return reply({ client_id: clientId, deleted: true }, 200);
}

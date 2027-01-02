/**
 * Stage 4D: the production AP database. These tests use a recording fake executor, so no
 * connection is opened. They check the tenant plumbing and the fail-closed rules. The SQL
 * behind the tools is the same SQL the PGlite isolation tests run.
 */
import { describe, expect, it } from "vitest";
import { AP_CONNECTOR_ROLE, apDbFromBinding, apDbOver, unconfiguredApDb } from "../../src/ap/production-db";
import { redactConnectionDetails } from "../../src/db/neon";
import type { QueryExecutor } from "../../src/db/queries";

function recordingExecutor(role: string = AP_CONNECTOR_ROLE) {
	const events: string[] = [];
	const params: Array<{ sql: string; params: unknown[] }> = [];
	const executor: QueryExecutor = {
		async query<Row extends Record<string, unknown>>(sql: string, values: unknown[] = []): Promise<Row[]> {
			events.push(`Q:${sql}`);
			params.push({ sql, params: values });
			if (sql.includes("current_user")) return [{ role }] as unknown as Row[];
			return [] as Row[];
		},
		async transaction<T>(work: (tx: QueryExecutor) => Promise<T>): Promise<T> {
			events.push("BEGIN");
			try {
				const value = await work(executor);
				events.push("COMMIT");
				return value;
			} catch (error) {
				events.push("ROLLBACK");
				throw error;
			}
		},
	};
	return { executor, events, params };
}

describe("the AP database refuses before any tool query runs", () => {
	it("an empty organisation never opens a transaction", async () => {
		const { executor, events } = recordingExecutor();
		await expect(apDbOver(executor).withTenant("", async () => 1)).rejects.toThrow(/needs a verified organisation/);
		expect(events).toEqual([]);
	});

	it("a missing HYPERDRIVE_AP binding refuses every call, and the work never runs", async () => {
		let ran = false;
		await expect(
			unconfiguredApDb().withTenant("org-karachi", async () => {
				ran = true;
				return 1;
			}),
		).rejects.toThrow(/HYPERDRIVE_AP binding is missing/);
		expect(ran).toBe(false);
		await expect(apDbFromBinding({}).withTenant("org-karachi", async () => 1)).rejects.toThrow(/HYPERDRIVE_AP binding is missing/);
		await expect(apDbFromBinding(undefined).withTenant("org-karachi", async () => 1)).rejects.toThrow(/HYPERDRIVE_AP binding is missing/);
	});

	it("a binding that is not a PostgreSQL URL is refused, and its value is never echoed", async () => {
		const secret = ["mysql://connector:", ["hunter", "2"].join(""), "@db.example.invalid/ap"].join("");
		const db = apDbFromBinding({ connectionString: secret });
		let message = "";
		try {
			await db.withTenant("org-karachi", async () => 1);
		} catch (error) {
			message = error instanceof Error ? error.message : String(error);
		}
		expect(message).toMatch(/not a PostgreSQL connection/);
		expect(message).not.toContain(["hunter", "2"].join(""));
		expect(message).not.toContain("mysql://");
		expect(message).not.toContain(secret);
	});

	it("an executor that cannot run a transaction is refused", async () => {
		const noTransaction: QueryExecutor = { async query() { return []; } };
		await expect(apDbOver(noTransaction).withTenant("org-karachi", async () => 1)).rejects.toThrow(/transactional QueryExecutor/);
	});

	it("a connection that is not the connector role is refused before any tool query", async () => {
		const { executor, events } = recordingExecutor("postgres");
		let ran = false;
		await expect(
			apDbOver(executor).withTenant("org-karachi", async () => {
				ran = true;
				return 1;
			}),
		).rejects.toThrow(/not the connector role/);
		expect(ran).toBe(false);
		expect(events).toEqual(["BEGIN", "Q:SELECT set_config('app.tenant_id', $1, true)", "Q:SELECT current_user AS role", "ROLLBACK"]);
	});
});

describe("the AP database sets the company inside the transaction", () => {
	it("sets the company first (through forTenant), then checks the role, then runs the work, all in one transaction", async () => {
		const { executor, events, params } = recordingExecutor();
		const result = await apDbOver(executor).withTenant("org-karachi", async (tx) => {
			await tx.query("SELECT 1 AS one");
			return 42;
		});
		expect(result).toBe(42);
		expect(events).toEqual([
			"BEGIN",
			"Q:SELECT set_config('app.tenant_id', $1, true)",
			"Q:SELECT current_user AS role",
			"Q:SELECT 1 AS one",
			"COMMIT",
		]);
		const setting = params.find((p) => p.sql.includes("set_config"));
		expect(setting?.params).toEqual(["org-karachi"]);
		expect(setting?.sql).not.toContain("org-karachi");
		expect(setting?.sql).toContain("true)");
	});

	it("each call sets only its own company, so one company's setting never carries into another call", async () => {
		const { executor, params } = recordingExecutor();
		const db = apDbOver(executor);
		await db.withTenant("org-karachi", async () => null);
		await db.withTenant("org-lahore", async () => null);
		const settings = params.filter((p) => p.sql.includes("set_config")).map((p) => p.params[0]);
		expect(settings).toEqual(["org-karachi", "org-lahore"]);
	});

	it("a failing tool query rolls the whole transaction back and passes the error on", async () => {
		const { executor, events } = recordingExecutor();
		await expect(
			apDbOver(executor).withTenant("org-karachi", async () => {
				throw new Error("row refused");
			}),
		).rejects.toThrow("row refused");
		expect(events.at(-1)).toBe("ROLLBACK");
		expect(events).not.toContain("COMMIT");
	});
});

describe("connection errors cannot expose connection details in logs", () => {
	const pw = ["s3cret", "passw0rd"].join("-");
	const connectionString = ["postgresql://connector:", pw, "@db.example.invalid:5432/ap?sslmode=require"].join("");

	it("removes the exact connection string from a logged message", () => {
		const message = `Invalid option in connection string ${connectionString}`;
		const safe = redactConnectionDetails(message, connectionString);
		expect(safe).not.toContain(pw);
		expect(safe).not.toContain(connectionString);
		expect(safe).toContain("[connection string]");
	});

	it("removes any postgres URL and any password parameter, even when it is not the configured string", () => {
		const safe = redactConnectionDetails(
			["failed: postgres://other:", ["hunter", "3"].join(""), "@elsewhere.invalid/db and password=", ["hunter", "4"].join(""), " in use"].join(""),
		);
		expect(safe).not.toContain(["hunter", "3"].join(""));
		expect(safe).not.toContain(["hunter", "4"].join(""));
		expect(safe).toContain("[connection string]");
		expect(safe).toContain("password=[redacted]");
	});

	it("leaves an ordinary error message unchanged", () => {
		expect(redactConnectionDetails("connect ECONNREFUSED 127.0.0.1:5432")).toBe("connect ECONNREFUSED 127.0.0.1:5432");
	});
});

/**
 * The production AP database (Stage 4D): Neon, reached ONLY through the Hyperdrive binding
 * HYPERDRIVE_AP. The Worker holds no connection string; the binding does. It reuses the
 * Part I executor (src/db/neon.ts), so there is one driver and one transaction model.
 *
 * Every tenant read runs in one transaction on one connection. set_config('app.tenant_id', …, true)
 * is the first statement, so row-level security applies to every query inside it. The
 * organisation comes from the verified machine token, never from tool input.
 *
 * Fail closed: a missing or malformed binding, an empty organisation, a missing transaction
 * capability, or a connection that is not the connector role refuses before any tool query runs.
 * No error message carries a connection string or a row.
 */
import { neonExecutor } from "../db/neon";
import { forTenant, type QueryExecutor } from "../db/queries";
import type { ApDb, ApTx } from "./db";

/** The least-privilege role the AP connection must use (db/step03/0003_connector_role.sql). */
export const AP_CONNECTOR_ROLE = "stockroom_app";

/** A database that refuses every call with the given reason, and never connects. */
function refusingApDb(reason: string): ApDb {
	return {
		async withTenant() {
			throw new Error(reason);
		},
	};
}

/** The placeholder used when the HYPERDRIVE_AP binding is not configured. */
export function unconfiguredApDb(): ApDb {
	return refusingApDb("The AP database is not configured: the HYPERDRIVE_AP binding is missing.");
}

/**
 * The AP database over an executor that can run one transaction on one connection. The tenant is
 * set by forTenant (src/db/queries.ts), the one place that writes app.tenant_id, and the connector
 * role is checked inside that same transaction, so a refusal rolls everything back.
 */
export function apDbOver(executor: QueryExecutor): ApDb {
	return {
		async withTenant<T>(orgId: string, work: (tx: ApTx) => Promise<T>): Promise<T> {
			if (!orgId) throw new Error("The AP database needs a verified organisation; none was given.");
			return forTenant(executor, orgId, async (tx) => {
				const [who] = await tx.query<{ role: string }>("SELECT current_user AS role");
				if (who?.role !== AP_CONNECTOR_ROLE) {
					throw new Error("The AP database connection is not the connector role; refusing.");
				}
				const apTx: ApTx = {
					query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
						(await tx.query(sql, params)) as unknown as R[],
				};
				return work(apTx);
			});
		},
	};
}

const POSTGRES_URL = /^postgres(?:ql)?:\/\//;

/**
 * The AP database for a Hyperdrive binding. A missing binding gives the placeholder. A
 * value that is not a PostgreSQL URL is refused, with the value left out of the message.
 */
export function apDbFromBinding(binding: { connectionString?: string } | null | undefined): ApDb {
	const value = binding?.connectionString;
	if (!value) return unconfiguredApDb();
	if (!POSTGRES_URL.test(value)) {
		return refusingApDb("The HYPERDRIVE_AP binding is not a PostgreSQL connection; refusing.");
	}
	return apDbOver(neonExecutor(value));
}

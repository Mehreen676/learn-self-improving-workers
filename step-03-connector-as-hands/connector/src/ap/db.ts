/**
 * Database seam for the AP code. The production adapter (Neon through Hyperdrive, later)
 * and the local PGlite adapter (tests) both implement it. withTenant must start a transaction,
 * switch to the connector role, and set app.tenant_id from the given verified org_id, so row-level
 * security applies to everything run inside it.
 */
export interface ApTx {
	query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface ApDb {
	withTenant<T>(orgId: string, work: (tx: ApTx) => Promise<T>): Promise<T>;
}

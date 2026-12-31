/**
 * SHA-256 over a canonical serialisation of an evidence snapshot: object keys sorted, arrays
 * in the order given (callers sort them), no whitespace. Used to detect change in evidence.
 */
export function canonicalJson(value: unknown): string {
	if (value === null || typeof value !== "object") return JSON.stringify(value);
	if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
	const entries = Object.keys(value as Record<string, unknown>).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson((value as Record<string, unknown>)[key])}`);
	return `{${entries.join(",")}}`;
}

export async function evidenceDigest(snapshot: unknown): Promise<string> {
	const bytes = new TextEncoder().encode(canonicalJson(snapshot));
	const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
	return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

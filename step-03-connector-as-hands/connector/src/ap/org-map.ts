/**
 * Resolves a seed company to its REAL organisation ID from config/org-map.json. Refuses anything
 * that is not explicitly confirmed by the learner. Never falls back to a test-only value.
 */
import { z } from "zod";

const Entry = z.object({
	org_id: z.string().min(1).nullable(),
	name: z.string().min(1),
	status: z.enum(["unconfirmed", "confirmed"]),
}).strict();

export const OrgMap = z.object({ _comment: z.string().optional(), companies: z.record(z.string(), Entry) }).strict();
export type OrgMap = z.infer<typeof OrgMap>;

export function confirmedOrgId(map: unknown, company: string): string {
	const parsed = OrgMap.parse(map);
	const entry = parsed.companies[company];
	if (!entry) throw new Error(`No organisation entry for ${company}.`);
	if (entry.status !== "confirmed" || !entry.org_id) {
		throw new Error(`The organisation ID for ${company} is not confirmed. Confirm it from Part I D1 and set status to "confirmed" before running the seed loader.`);
	}
	return entry.org_id;
}

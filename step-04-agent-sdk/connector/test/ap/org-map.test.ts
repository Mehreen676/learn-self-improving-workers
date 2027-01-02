/** The seed loader resolves only confirmed organisation IDs. The shipped map has none, so it refuses. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { confirmedOrgId } from "../../src/ap/org-map";

const shipped = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "config", "org-map.json"), "utf8")) as unknown;

describe("organisation IDs come from confirmed configuration only", () => {
	it("the shipped map confirms only the two Step 03 demo tenants", () => {
		expect(confirmedOrgId(shipped, "karachi-foods")).toBe("408ed64a-8645-470d-b5a4-af0440ff8e00");
		expect(confirmedOrgId(shipped, "lahore-traders")).toBe("21ab9864-0ce1-4d3b-9ffe-72ae2d1fbc14");
	});

	it("a confirmed entry resolves to its ID", () => {
		const map = { companies: { "karachi-foods": { org_id: "confirmed-id-1", name: "Karachi Foods", status: "confirmed" } } };
		expect(confirmedOrgId(map, "karachi-foods")).toBe("confirmed-id-1");
	});

	it("a confirmed status without an ID is still refused", () => {
		const map = { companies: { "lahore-traders": { org_id: null, name: "Lahore Traders", status: "confirmed" } } };
		expect(() => confirmedOrgId(map, "lahore-traders")).toThrow(/not confirmed/);
	});

	it("an unknown company is refused", () => {
		expect(() => confirmedOrgId(shipped, "multan-wholesale")).toThrow(/No organisation entry/);
	});
});

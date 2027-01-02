import { describe, expect, it } from "vitest";
import { assertServableBaseUrl, ConfigurationError } from "../src/base-url";

describe("the public base URL is validated at runtime", () => {
	it("refuses a missing or empty value, with no fallback", () => {
		expect(() => assertServableBaseUrl(undefined)).toThrow(ConfigurationError);
		expect(() => assertServableBaseUrl("")).toThrow(/not set/);
		expect(() => assertServableBaseUrl("   ")).toThrow(/not set/);
	});

	it("refuses a value that is not an absolute http or https URL", () => {
		expect(() => assertServableBaseUrl("not a url")).toThrow(/absolute http or https/);
		expect(() => assertServableBaseUrl("ftp://lsiw-step-04-connector.test")).toThrow(/http or https/);
	});

	it("refuses the Step 03 placeholder, for production and staging", () => {
		expect(() => assertServableBaseUrl("https://todo-step-03-public-base-url.invalid")).toThrow(/placeholder/);
		expect(() => assertServableBaseUrl("https://todo-step-03-staging-public-base-url.invalid")).toThrow(/placeholder/);
	});

	it("accepts a real absolute URL and removes a trailing slash", () => {
		expect(assertServableBaseUrl("https://lsiw-step-04-connector.test/")).toBe("https://lsiw-step-04-connector.test");
	});

	it("accepts a local development URL", () => {
		expect(assertServableBaseUrl("http://localhost:8787")).toBe("http://localhost:8787");
	});
});

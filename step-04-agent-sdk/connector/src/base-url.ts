/**
 * The Worker's public base URL, validated at runtime.
 *
 * wrangler.jsonc holds a TEMPORARY Step 03 placeholder: an absolute URL on the
 * reserved ".invalid" domain, which never resolves. While that placeholder is
 * configured, the connector refuses to serve requests or consume queue messages,
 * so it cannot run with a placeholder address. There is no fallback to the
 * request's origin or to another deployment's URL.
 */
export class ConfigurationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ConfigurationError";
	}
}

const PLACEHOLDER_HOST_SUFFIX = ".invalid";

export function assertServableBaseUrl(value: string | undefined): string {
	const trimmed = value?.trim() ?? "";
	if (trimmed === "") {
		throw new ConfigurationError(
			"BETTER_AUTH_URL is not set. Set it to this Worker's public base URL in wrangler.jsonc (or .dev.vars for local runs). There is no fallback.",
		);
	}
	let url: URL;
	try {
		url = new URL(trimmed);
	} catch {
		throw new ConfigurationError("BETTER_AUTH_URL must be an absolute http or https URL.");
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") {
		throw new ConfigurationError("BETTER_AUTH_URL must use http or https.");
	}
	if (url.hostname.endsWith(PLACEHOLDER_HOST_SUFFIX)) {
		throw new ConfigurationError(
			"BETTER_AUTH_URL still holds the temporary Step 03 placeholder. Replace it with the real public base URL before serving requests or deploying.",
		);
	}
	return trimmed.replace(/\/$/, "");
}

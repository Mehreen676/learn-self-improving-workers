// Step 03, step 6: the AP worker's own service identity. The worker picks ONE company from the
// command line, reads that company's client credentials from its environment, and asks the
// connector for a token that belongs to that company only. A company id is never sent to a
// tool: the token's company is fixed by the client that the connector issued it to.
// Secrets are never printed, logged or put in an error message.

export const SERVICE_COMPANIES = ["karachi-foods", "lahore-traders"] as const;
export type ServiceCompany = (typeof SERVICE_COMPANIES)[number];

/** The one scope the AP worker may ask for (the connector's read-only scope). */
export const SERVICE_SCOPE = "mcp:read";

export interface ServiceCredentials {
  clientId: string;
  clientSecret: string;
}

/** Reads --company <name> or --company=<name>. Exactly one allowed name, given once. */
export function parseCompanyArg(argv: readonly string[]): ServiceCompany {
  const values: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    if (arg === "--company") {
      values.push(argv[i + 1] ?? "");
      i++;
    } else if (arg.startsWith("--company=")) {
      values.push(arg.slice("--company=".length));
    }
  }
  if (values.length !== 1) {
    throw new Error(`Give the company once: --company <${SERVICE_COMPANIES.join(" | ")}>.`);
  }
  const company = values[0] ?? "";
  if (!(SERVICE_COMPANIES as readonly string[]).includes(company)) {
    throw new Error(`Unknown company. Use one of: ${SERVICE_COMPANIES.join(", ")}.`);
  }
  return company as ServiceCompany;
}

/** The environment variable names for one company's client. Names only, never values. */
export function credentialVarNames(company: ServiceCompany): { clientId: string; clientSecret: string } {
  const prefix = `AP_${company.toUpperCase().replace(/-/g, "_")}`;
  return { clientId: `${prefix}_CLIENT_ID`, clientSecret: `${prefix}_CLIENT_SECRET` };
}

/** Reads one company's credentials. A missing variable is named, its value never shown. */
export function readServiceCredentials(env: Record<string, string | undefined>, company: ServiceCompany): ServiceCredentials {
  const names = credentialVarNames(company);
  const clientId = env[names.clientId];
  const clientSecret = env[names.clientSecret];
  const missing = [names.clientId, names.clientSecret].filter((name) => !env[name]);
  if (missing.length > 0 || !clientId || !clientSecret) {
    throw new Error(`Missing environment variable(s) for ${company}: ${missing.join(", ")}.`);
  }
  return { clientId, clientSecret };
}

/** The token endpoint must be HTTPS, except a local address for the emulator. */
export function assertTokenUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("The token URL is not a valid URL.");
  }
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) {
    throw new Error("The token URL must use HTTPS (plain HTTP is allowed only for localhost).");
  }
  return parsed;
}

export interface ServiceToken {
  accessToken: string;
  expiresInSeconds: number;
}

/**
 * Asks the connector for a client-credentials token. The request carries the client's own
 * credentials in the Basic header and only grant_type, scope and resource in the body.
 * No company id is sent. A refused request, or a token with a different scope, fails closed.
 */
export async function fetchServiceToken(options: {
  tokenUrl: string;
  resource: string;
  credentials: ServiceCredentials;
  fetch?: typeof fetch;
}): Promise<ServiceToken> {
  const endpoint = assertTokenUrl(options.tokenUrl);
  const doFetch = options.fetch ?? fetch;
  const basic = Buffer.from(`${options.credentials.clientId}:${options.credentials.clientSecret}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    scope: SERVICE_SCOPE,
    resource: options.resource,
  });
  const response = await doFetch(endpoint.toString(), {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      authorization: `Basic ${basic}`,
    },
    body: body.toString(),
  });
  if (!response.ok) {
    // The body is not read or shown: it can echo request details.
    throw new Error(`The connector refused the service token request (HTTP ${response.status}).`);
  }
  const payload = (await response.json()) as { access_token?: unknown; expires_in?: unknown; scope?: unknown };
  if (typeof payload.access_token !== "string" || payload.access_token === "") {
    throw new Error("The connector's token response had no access token.");
  }
  if (typeof payload.scope === "string" && payload.scope.trim() !== SERVICE_SCOPE) {
    throw new Error("The connector issued a token with a scope other than mcp:read; refusing it.");
  }
  const expires = typeof payload.expires_in === "number" ? payload.expires_in : 0;
  return { accessToken: payload.access_token, expiresInSeconds: expires };
}

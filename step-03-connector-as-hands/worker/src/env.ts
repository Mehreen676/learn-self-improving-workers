// Step 03: the connector's environment, read and checked once, before any call. Error messages name
// the variables only. A value is never shown, and nothing here logs or traces a value.
// Values from .env.example start with "replace-" and count as not set.

import { credentialVarNames, assertTokenUrl, type ServiceCompany, type ServiceCredentials } from "./service-identity.ts";

const PLACEHOLDER = /^replace-/i;

export interface ApEnvironment {
  connectorUrl: string;
  tokenUrl: string;
  credentials: ServiceCredentials;
}

/** The connector's /mcp URL: HTTPS, or plain HTTP for localhost only. */
function assertConnectorUrl(value: string, name: string): void {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} is not a valid URL.`);
  }
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) {
    throw new Error(`${name} must be an HTTPS URL (plain HTTP is allowed only for localhost).`);
  }
}

/**
 * Reads and checks the six connector variables for one company. Missing and placeholder values are
 * named together, once, so the learner can fix them in one pass. Invalid URLs are named, never shown.
 */
export function loadApEnv(env: Record<string, string | undefined>, company: ServiceCompany): ApEnvironment {
  const names = credentialVarNames(company);
  const variables = ["AP_CONNECTOR_URL", "AP_TOKEN_URL", names.clientId, names.clientSecret];
  const values = new Map<string, string>();
  const missing: string[] = [];
  const placeholders: string[] = [];
  for (const name of variables) {
    const value = (env[name] ?? "").trim();
    if (value === "") missing.push(name);
    else if (PLACEHOLDER.test(value)) placeholders.push(name);
    else values.set(name, value);
  }
  const problems: string[] = [];
  if (missing.length > 0) problems.push(`not set: ${missing.join(", ")}`);
  if (placeholders.length > 0) problems.push(`still a placeholder: ${placeholders.join(", ")}`);
  if (problems.length > 0) {
    throw new Error(`Set these in .env (see .env.example) for ${company}. ${problems.join(". ")}.`);
  }

  const connectorUrl = values.get("AP_CONNECTOR_URL")!;
  const tokenUrl = values.get("AP_TOKEN_URL")!;
  try {
    assertConnectorUrl(connectorUrl, "AP_CONNECTOR_URL");
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : "AP_CONNECTOR_URL is invalid.");
  }
  try {
    assertTokenUrl(tokenUrl);
  } catch {
    throw new Error("AP_TOKEN_URL must be an HTTPS URL (plain HTTP is allowed only for localhost).");
  }
  return {
    connectorUrl,
    tokenUrl,
    credentials: { clientId: values.get(names.clientId)!, clientSecret: values.get(names.clientSecret)! },
  };
}

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assertTokenUrl,
  credentialVarNames,
  fetchServiceToken,
  parseCompanyArg,
  readServiceCredentials,
} from "../src/service-identity.ts";

// TEST values only. No real client id, secret or token appears here.
const TEST_CLIENT_ID = ["test", "client", "id"].join("-");
const TEST_CLIENT_SECRET = ["test", "client", "value"].join("-");
const TEST_TOKEN = ["test", "access", "token"].join("-");
const RESOURCE = "https://connector.example.invalid/mcp";
const TOKEN_URL = "https://connector.example.invalid/api/auth/oauth2/token";

test("the company comes from the command line, one of the two named companies", () => {
  assert.equal(parseCompanyArg(["--company", "karachi-foods"]), "karachi-foods");
  assert.equal(parseCompanyArg(["--company=lahore-traders"]), "lahore-traders");
});

test("a missing, repeated or unknown company is refused, and an organisation id is never accepted", () => {
  assert.throws(() => parseCompanyArg([]), /Give the company once/);
  assert.throws(() => parseCompanyArg(["--company", "karachi-foods", "--company", "lahore-traders"]), /Give the company once/);
  assert.throws(() => parseCompanyArg(["--company", "multan-wholesale"]), /Unknown company/);
  assert.throws(() => parseCompanyArg(["--company", "org-demo-a"]), /Unknown company/);
  assert.throws(() => parseCompanyArg(["--company", "TEST-ONLY-org-karachi-foods"]), /Unknown company/);
});

test("each company has its own credential variable names", () => {
  assert.deepEqual(credentialVarNames("karachi-foods"), {
    clientId: "AP_KARACHI_FOODS_CLIENT_ID",
    clientSecret: "AP_KARACHI_FOODS_CLIENT_SECRET",
  });
  assert.deepEqual(credentialVarNames("lahore-traders"), {
    clientId: "AP_LAHORE_TRADERS_CLIENT_ID",
    clientSecret: "AP_LAHORE_TRADERS_CLIENT_SECRET",
  });
});

test("a missing credential is named by variable, and its value is never shown", () => {
  const env = { AP_KARACHI_FOODS_CLIENT_ID: TEST_CLIENT_ID };
  let message = "";
  try {
    readServiceCredentials(env, "karachi-foods");
  } catch (error) {
    message = error instanceof Error ? error.message : String(error);
  }
  assert.match(message, /AP_KARACHI_FOODS_CLIENT_SECRET/);
  assert.ok(!message.includes(TEST_CLIENT_ID));
});

test("a company reads only its own client, never another company's", () => {
  const env = {
    AP_KARACHI_FOODS_CLIENT_ID: TEST_CLIENT_ID,
    AP_KARACHI_FOODS_CLIENT_SECRET: TEST_CLIENT_SECRET,
  };
  assert.deepEqual(readServiceCredentials(env, "karachi-foods"), { clientId: TEST_CLIENT_ID, clientSecret: TEST_CLIENT_SECRET });
  assert.throws(() => readServiceCredentials(env, "lahore-traders"), /AP_LAHORE_TRADERS_CLIENT_ID/);
});

test("the token URL must be HTTPS, except a localhost emulator", () => {
  assert.equal(assertTokenUrl(TOKEN_URL).protocol, "https:");
  assert.equal(assertTokenUrl("http://localhost:8787/api/auth/oauth2/token").hostname, "localhost");
  assert.throws(() => assertTokenUrl("http://connector.example.invalid/api/auth/oauth2/token"), /must use HTTPS/);
  assert.throws(() => assertTokenUrl("not a url"), /not a valid URL/);
});

test("the token request sends the client's credentials in the header, and only grant, scope and resource in the body", async () => {
  const seen: Array<{ url: string; init: RequestInit }> = [];
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), init: init ?? {} });
    return Response.json({ access_token: TEST_TOKEN, token_type: "Bearer", expires_in: 3600, scope: "mcp:read" });
  }) as typeof fetch;

  const token = await fetchServiceToken({
    tokenUrl: TOKEN_URL,
    resource: RESOURCE,
    credentials: { clientId: TEST_CLIENT_ID, clientSecret: TEST_CLIENT_SECRET },
    fetch: fakeFetch,
  });

  assert.deepEqual(token, { accessToken: TEST_TOKEN, expiresInSeconds: 3600 });
  assert.equal(seen.length, 1);
  const { url, init } = seen[0]!;
  assert.equal(url, TOKEN_URL);
  assert.equal(init.method, "POST");
  const headers = init.headers as Record<string, string>;
  assert.equal(headers.authorization, `Basic ${Buffer.from(`${TEST_CLIENT_ID}:${TEST_CLIENT_SECRET}`).toString("base64")}`);
  const body = new URLSearchParams(String(init.body));
  assert.deepEqual([...body.keys()].sort(), ["grant_type", "resource", "scope"]);
  assert.equal(body.get("grant_type"), "client_credentials");
  assert.equal(body.get("scope"), "mcp:read");
  assert.equal(body.get("resource"), RESOURCE);
});

test("a refused request fails closed, and neither the body nor the secret is shown", async () => {
  const fakeFetch = (async () =>
    new Response(`echo ${TEST_CLIENT_SECRET} back`, { status: 401 })) as typeof fetch;
  let message = "";
  try {
    await fetchServiceToken({
      tokenUrl: TOKEN_URL,
      resource: RESOURCE,
      credentials: { clientId: TEST_CLIENT_ID, clientSecret: TEST_CLIENT_SECRET },
      fetch: fakeFetch,
    });
  } catch (error) {
    message = error instanceof Error ? error.message : String(error);
  }
  assert.match(message, /HTTP 401/);
  assert.ok(!message.includes(TEST_CLIENT_SECRET));
});

test("a token response without an access token, or with a wider scope, is refused", async () => {
  const credentials = { clientId: TEST_CLIENT_ID, clientSecret: TEST_CLIENT_SECRET };
  const noToken = (async () => Response.json({ token_type: "Bearer" })) as typeof fetch;
  await assert.rejects(
    fetchServiceToken({ tokenUrl: TOKEN_URL, resource: RESOURCE, credentials, fetch: noToken }),
    /no access token/,
  );
  const wideScope = (async () => Response.json({ access_token: TEST_TOKEN, scope: "mcp:read mcp:write" })) as typeof fetch;
  await assert.rejects(
    fetchServiceToken({ tokenUrl: TOKEN_URL, resource: RESOURCE, credentials, fetch: wideScope }),
    /other than mcp:read/,
  );
});

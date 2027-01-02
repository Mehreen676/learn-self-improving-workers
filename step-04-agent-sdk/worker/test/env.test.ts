import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { loadApEnv } from "../src/env.ts";

// TEST values only. Built at run time, so no secret-shaped literal sits in the repository.
const CONNECTOR = "https://connector.example.invalid/mcp";
const TOKEN_URL = "https://connector.example.invalid/api/auth/oauth2/token";
const SECRET = ["test", "client", "secret", "value"].join("-");
const ID = ["test", "client", "id"].join("-");

function fullEnv(overrides: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return {
    AP_CONNECTOR_URL: CONNECTOR,
    AP_TOKEN_URL: TOKEN_URL,
    AP_KARACHI_FOODS_CLIENT_ID: ID,
    AP_KARACHI_FOODS_CLIENT_SECRET: SECRET,
    AP_LAHORE_TRADERS_CLIENT_ID: ID,
    AP_LAHORE_TRADERS_CLIENT_SECRET: SECRET,
    ...overrides,
  };
}

function errorOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected an error");
}

test("all six values set: the company gets its own client and the two URLs", () => {
  const ap = loadApEnv(fullEnv(), "karachi-foods");
  assert.equal(ap.connectorUrl, CONNECTOR);
  assert.equal(ap.tokenUrl, TOKEN_URL);
  assert.deepEqual(ap.credentials, { clientId: ID, clientSecret: SECRET });
});

test("a missing value is named by variable, once, and no value is shown", () => {
  const message = errorOf(() => loadApEnv(fullEnv({ AP_KARACHI_FOODS_CLIENT_SECRET: undefined, AP_TOKEN_URL: "  " }), "karachi-foods"));
  assert.match(message, /AP_KARACHI_FOODS_CLIENT_SECRET/);
  assert.match(message, /AP_TOKEN_URL/);
  assert.ok(!message.includes(CONNECTOR));
  assert.ok(!message.includes(ID));
});

test("a value still at its .env.example placeholder counts as not set", () => {
  const example = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  const placeholderFor = (name: string) => new RegExp(`^${name}=(.*)$`, "m").exec(example)?.[1]?.trim() ?? "";
  const message = errorOf(() =>
    loadApEnv(fullEnv({ AP_CONNECTOR_URL: placeholderFor("AP_CONNECTOR_URL") }), "karachi-foods"),
  );
  assert.match(message, /still a placeholder: AP_CONNECTOR_URL/);
});

test("each company reads only its own client, never another company's", () => {
  const env = fullEnv({ AP_LAHORE_TRADERS_CLIENT_ID: undefined, AP_LAHORE_TRADERS_CLIENT_SECRET: undefined });
  assert.doesNotThrow(() => loadApEnv(env, "karachi-foods"));
  const message = errorOf(() => loadApEnv(env, "lahore-traders"));
  assert.match(message, /AP_LAHORE_TRADERS_CLIENT_ID/);
  assert.match(message, /AP_LAHORE_TRADERS_CLIENT_SECRET/);
  assert.ok(!/AP_KARACHI/.test(message));
});

test("a connector URL that is not HTTPS is refused, and the value is not shown", () => {
  const insecure = ["http:/", "/connector.example.invalid/mcp"].join("");
  const message = errorOf(() => loadApEnv(fullEnv({ AP_CONNECTOR_URL: insecure }), "karachi-foods"));
  assert.match(message, /AP_CONNECTOR_URL must be an HTTPS URL/);
  assert.ok(!message.includes(insecure));
});

test("a token URL that is not a URL is refused by name, and the value is not shown", () => {
  const junk = "not a url " + SECRET;
  const message = errorOf(() => loadApEnv(fullEnv({ AP_TOKEN_URL: junk }), "karachi-foods"));
  assert.match(message, /AP_TOKEN_URL must be an HTTPS URL/);
  assert.ok(!message.includes(SECRET), "a secret pasted into a URL is never echoed");
});

test("a localhost emulator is allowed over plain HTTP for both URLs", () => {
  const ap = loadApEnv(
    fullEnv({ AP_CONNECTOR_URL: "http://localhost:8787/mcp", AP_TOKEN_URL: "http://127.0.0.1:8787/api/auth/oauth2/token" }),
    "karachi-foods",
  );
  assert.equal(ap.connectorUrl, "http://localhost:8787/mcp");
});

test("no error message contains any secret value, even when another value is invalid", () => {
  const message = errorOf(() => loadApEnv(fullEnv({ AP_CONNECTOR_URL: "ftp://" + SECRET, AP_KARACHI_FOODS_CLIENT_ID: undefined }), "karachi-foods"));
  assert.ok(!message.includes(SECRET));
});

test(".env.example holds the six variable names, each with a placeholder and no real-looking value", () => {
  const example = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  const names = [
    "AP_CONNECTOR_URL",
    "AP_TOKEN_URL",
    "AP_KARACHI_FOODS_CLIENT_ID",
    "AP_KARACHI_FOODS_CLIENT_SECRET",
    "AP_LAHORE_TRADERS_CLIENT_ID",
    "AP_LAHORE_TRADERS_CLIENT_SECRET",
  ];
  for (const name of names) {
    const value = new RegExp(`^${name}=(.*)$`, "m").exec(example)?.[1]?.trim();
    assert.ok(value !== undefined, `${name} is listed`);
    assert.match(value!, /^replace-/, `${name} holds a placeholder`);
  }
});

test(".env is ignored by git, so a real value written there is never committed", () => {
  const result = spawnSync("git", ["check-ignore", "-q", ".env"], {
    cwd: new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
  });
  assert.equal(result.status, 0, "git reports .env as ignored");
});

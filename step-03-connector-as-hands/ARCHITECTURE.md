# Step 03 — Architecture

## Purpose

The worker checks a company's supplier invoices. It matches each invoice against the purchase order (PO) and goods receipt (GR), then decides whether the invoice is a Match, a Mismatch, a Mismatch – Possible Duplicate, or Needs a person. Payment approval stays with a person.

## System components

1. **Worker**
   - Runs on the user's computer.
   - Selects Karachi Foods or Lahore Traders at the start of each run.
   - Requests a time-limited access token for that company from the connector's token endpoint, once per run.
   - Sends Messages API requests to Anthropic, including the company access token for the connector.
   - Receives Claude's results and reports the invoice decisions.
   - Holds its Anthropic API key and the selected company's machine-client secret in its local, Git-ignored `.env` file.

2. **Anthropic Platform**
   - Receives requests from the worker and runs Claude.
   - Calls the configured remote MCP connector over HTTPS when Claude requests one of the four tools.
   - *Unconfirmed:* forwards the MCP authorization token to the connector. See "Unconfirmed points".

3. **MCP Connector Server**
   - A Cloudflare Worker named `lsiw-step-03-connector`.
   - **Deployed:** https://lsiw-step-03-connector.azmatzohair15.workers.dev (version `cee6a056-d36d-44ba-9a43-576ad10c6446`, account `13e361db9bf63b0d8288b47f7d03907f`, deployed with `cf deploy`). `/api/auth/ok` returns HTTP 200 with `{"ok":true}`, and `/sign-in` returns HTTP 200. The secret `BETTER_AUTH_SECRET` is configured. No real Anthropic run has been made against the deployed Worker.
   - Based on the Part I MCP server copied from `step-21-done-v3`, which also issues the company access tokens.
   - Verifies each MCP request's access token locally, using the MCP plugin's token verification (`verifyAccessToken` against the JWKS keys). No introspection endpoint is implemented in the connector code.
   - Identifies the company from the authenticated machine client.
   - Exposes four read-only accounts-payable tools.
   - Reads Neon through Hyperdrive configurations, which hold the database credentials. Its only Worker secret is `BETTER_AUTH_SECRET`.

4. **Neon Database**
   - Stores each company's supplier invoices, purchase orders and goods receipts, and the connector's `audit_log` table, on the `step-03` branch of project `lsiw-step-03-connector`.
   - A separate `sales` database on the same branch holds the legacy sales tables. It isn't used by the AP tools.
   - Only the connector connects to it.

## Architecture diagram

```text
USER
  | selects a company and starts a run
  v
WORKER (user's computer; .env holds the Anthropic key and the company client secret)
  | 1. token request to the connector: client credentials, scope mcp:read, resource <base>/mcp
  v
CONNECTOR WORKER (lsiw-step-03-connector, Cloudflare)
  | returns a time-limited JWT: aud <base>/mcp, org_id, machine marker (sub = client ID)
  v
WORKER
  | 2. Messages API request, carrying the company token as the MCP server's authorization_token
  v
ANTHROPIC PLATFORM
  | 3. Claude requests an MCP tool; the platform calls the connector over HTTPS
  |    (UNCONFIRMED: the platform forwards the token)
  v
CONNECTOR WORKER
  | 4. local token verification (signature and claims, via the MCP plugin); no introspection is implemented
  | 5. company taken from the machine client's reference_id, never from Claude or a tool input
  v
NEON (only the connector connects; returns that company's records)
  |
  v
CONNECTOR WORKER -> ANTHROPIC PLATFORM -> WORKER
  | 6. Claude's result; the worker reports Match, Mismatch, Mismatch – Possible Duplicate, or Needs a person
  v
USER
```

## Allowed callers and responsibilities

| Caller | May call | Must not call |
|---|---|---|
| User | Worker | Neon or the connector directly |
| Worker | Anthropic Messages API; the connector's token endpoint, once at the start of each run | Neon; the connector's MCP route directly |
| Anthropic Platform | The connector's MCP route over HTTPS, with the company token | Neon directly |
| MCP connector | Neon | The Anthropic Messages API for this workflow |
| Claude | Only the four configured read-only tools, through the platform | The database; any unrestricted external service |

The worker never calls the connector's MCP route itself. The Anthropic Platform makes those tool calls. Note: the live checks of 31 December 2026 called the connector's MCP route from a test script, not from the worker's run flow.

## Company selection and identity

- The worker selects the company at the start of each run.
- The selected company decides which machine client and secret the worker uses. Each company has its own machine client and its own secret. A secret is never used for another company.
- A machine client is bound to one company through its `reference_id`. The connector's admin endpoints set it when the client is created (`connector/src/machine-clients.ts`). No HTTP route in that file changes it.
- The connector derives the company from the authenticated machine client, never from a company ID supplied by Claude or a tool argument.
- No tool accepts a company ID as an input. Verified by the live check: a Karachi Foods token reading a Lahore Traders invoice gets a tool error, and the two companies share no invoice numbers.
- Claude cannot select, override or change the company.

## Company access token

- **Token endpoint:** `<base>/api/auth/oauth2/token`, where `<base>` is the connector's origin. Verified on the local emulator, where the endpoint issues tokens to both companies. **Production (verified):** token requests to the deployed Worker return HTTP 200 for both companies. The production machine clients were created from the deployed origin. The earlier `invalid_target` failure came from the local clients, which are linked only to `http://localhost:8787/mcp`, and it is resolved. The local clients remain enabled.
- **Discovery document:** served at `<base>/api/auth/.well-known/oauth-authorization-server`. Verified on both the local emulator and the deployed Worker: it returns HTTP 200, names the token endpoint above, and lists `client_credentials` as a supported grant. The path `/.well-known/oauth-authorization-server` (without `/api/auth`) returns 404 on both.
- **Request parameters:**
  - `grant_type=client_credentials`
  - `scope=mcp:read`
  - `resource=<base>/mcp`
  - the client's credentials, sent in the form the client's authentication method requires (see "Client authentication").
- **Token:** a JWT. Verified on the local emulator: `aud` contains `/mcp`, `org_id` matches the company's ID, and the machine marker is present. The `sub` claim equals the client ID (see "Tenant identity and isolation").
- The worker requests a token once at the start of each run.
- **Scope:** the token is issued with `mcp:read`. Runtime evidence: the worker accepts the token only if its scope is `mcp:read` (`worker/src/service-identity.ts`, lines 113–114), and both companies' tokens were accepted in the live check. **FAIL (corrected):** the discovery document does not list `mcp:read` in `scopes_supported` on either the local emulator or the deployed Worker, so the earlier statement that the scope is advertised there is withdrawn. The auth configuration's `scopes` list (`connector/src/auth.ts`, line 130) names only `openid`, `profile`, `email` and `offline_access`. **Pending:** how the server grants `mcp:read` to `client_credentials` clients.
- **Lifetime:** 3600 seconds (`expires_in`), observed on the local emulator on 31 December 2026, and 3600 seconds on the deployed Worker for both companies.
- The worker holds the token in memory for the run. It never writes the token to logs, traces or audit records. Verified by code: the connector audit stores identifiers and counts only (`connector/src/ap/audit.ts`), and the worker's trace records summaries only (see "Audit requirements").

## Client authentication

- **Company machine clients:** `client_secret_basic` is approved. The client secret is sent in the HTTP Authorization Basic header, not in the request body. Verified: the worker's token request uses this method (`worker/src/service-identity.ts`), and both companies' tokens were issued.
- **Introspection client:** not implemented. The connector code has no introspection endpoint, client or secret (no match in `connector/src` outside the widget assets), and the deployed Worker holds only `BETTER_AUTH_SECRET`.
- **Public clients (method `none`):** the claim that they cannot use the `client_credentials` grant is a library statement. **NOT VERIFIED:** not tested here.

## Machine-client administration

- Machine clients are created, configured, rotated, disabled and deleted (revoked) only through dedicated server-side endpoints of the connector (`connector/src/machine-clients.ts`). Verified: the endpoints check admin membership against the database on every call, and return HTTP 401 without a session (test: `connector/test/machine-clients.test.ts:73`, "refuses an unsigned-in request with 401"; test: `connector/test/machine-routing.test.ts:109`).
- Create and rotate calls for each company were run as an authorised admin in this step. Each rotation returns the new secret once and stores only its hash. Disable and delete were not run.
- The admin endpoints write an audit row for each change in the same batch as the change (`machine-clients.ts`, `auditStatement`; tests: `machine-clients.test.ts:194`–`:217`, "audit atomicity (fail closed)").
- **Pending:** the library-level hook described in the earlier design (a `clientPrivileges` pass-through and a `clientReference` hook) is not in the connector code. Whether the library needs any further restriction is pending review.
- **NOT VERIFIED:** the library's `create` action gives no client ID, which is why scopes are set only through the admin path. This is a library claim and is not tested here.

| Action | Who may do it | When it is checked |
|---|---|---|
| Create a machine client for a company | A currently authorised organisation admin of that company | On every call, against the database |
| Configure scopes (maximum `mcp:read`) | Same | Same |
| Rotate a client secret | Same | Same |
| Disable a machine client | Same | Same |
| Delete (revoke) a machine client | Same | Same |
| List machine clients | Admins of that company only | Same |

- A creator who loses organisation-admin membership loses all management access, because membership is checked on every call (test: `connector/test/machine-clients.test.ts:91`, "re-checks membership on every request: a demoted admin is refused on the next call").
- A machine client is never owned by a person.

## Token, audience and revocation rules

- The MCP resource audience is `<base>/mcp`. The protected MCP route passes this explicitly (`connector/src/index.ts`, `mcpResource(baseURL(request))`). Verified by code reference.
- The connector's refusal rules, with the evidence for each:
  - **Missing audience on the machine path: PASS.** Test: `connector/test/machine-identity.test.ts:79`, "a machine token with no audience is refused on the machine path". Code: `connector/src/security.ts`, lines 275–280 (`machineAudienceError`).
  - **Wrong audience: PASS.** Test: `connector/test/security.test.ts:45`, "refuses a token for another audience (another step's server)". Code: `connector/src/security.ts`, lines 47–70 (`tokenClaimsError`).
  - **Opaque token (not a JWT): NOT VERIFIED.** No test title covers it, and the code path for non-JWT tokens has not been traced.
  - **Token without the machine marker on the machine path: NOT VERIFIED.** The machine audience check applies only when `machine === true` (`connector/src/security.ts`, line 276). No test title covers a token without the marker.
  - **Disabled client: PASS.** Tests: `connector/test/machine-identity.test.ts:53` ("a disabled client is refused"); `connector/test/library-token.test.ts:122` (no new token after disable) and `:133` ("a token issued before its client is disabled is refused by /mcp on the next call"). Code: `connector/src/tenant.ts`, the `client.disabled` check.
  - **Deleted client: PASS (direct test).** Test: `connector/test/library-token.test.ts`, "a token issued before its client is deleted is refused by /mcp on the next call" (8 of 8 pass in that file). A deleted client also has no row, so `connector/src/tenant.ts` refuses it (test `machine-identity.test.ts:71`).
- **Introspection:** not implemented. Disabling a client refuses its tokens on the next call through the tenant check above, not through introspection.
- **Per-token revocation: NOT VERIFIED.** The library claim that JWT access tokens cannot be revoked one at a time is not tested here. Per-client disable is covered by the tests above.

## Tenant identity and isolation

- **Machine tokens (`connector/src/tenant.ts`, `resolveMachineContext`, lines 75–100):** a machine token resolves to a company only if:
  - `client_id` is present, `org_id` is present, and `sub` equals `client_id`. **PASS.** Code: `tenant.ts:82`. Test: `connector/test/machine-identity.test.ts:61` ("a token whose sub is not its client_id is refused"). Live: both companies' tokens reached the tools, so `sub` equalled the client ID for those tokens.
  - the stored `reference_id` equals the token's `org_id`. **PASS.** Test: `machine-identity.test.ts:57`.
  - the client is enabled. **PASS.** Test: `machine-identity.test.ts:53`.
  - the scopes are exactly `mcp:read`. **PASS.** Test: `machine-identity.test.ts:65` ("a token with any scope other than mcp:read is refused").
  - the company (organization) exists with a recognised tier. **PASS by code** (`tenant.ts`, the organization lookup, fail closed). Test: `machine-identity.test.ts:75` ("a client whose company does not exist is refused").
- Any failure refuses the request.
- A machine client never has a member row, so the member table is not read on this path (`tenant.ts` comment; test: `machine-identity.test.ts:45`, "a valid machine token resolves to its company, without any member row").
- User tokens keep the existing sign-in, membership and tenancy rules. Those rules are not changed (tests: `machine-identity.test.ts:85` and `:91`).
- **Cross-tenant isolation, both directions: PASS.** Tests: `connector/test/ap/isolation.test.ts:26` ("Karachi's invoice reference returns not_found to Lahore, and Lahore's to Karachi"), `:34` (a PO is not found from the other company), `:42` (each company's invoice list contains only its own invoices); `connector/test/ap/mcp-route.test.ts:183` ("cross-company access is refused in both directions"). These run on the test database, not live. The live check of 31 December 2026 covered one direction through the deployed-style route on the local emulator.

## Demo tenants for this step

- Karachi Foods and Lahore Traders are Step 03 demo tenants. Each is an organization in this step's own auth database (`lsiw-step-03-connector-auth`), with an ID recorded in `config/org-map.json`.
- Part I's D1 database holds Part I's own companies. It holds no record for these two demo companies, and this step does not read, copy or change any Part I record for them.
- The Part I MCP server is still the code this step reuses (see "System components"). Only the identity records for these two demo companies are Step 03's own.
- **How they were created:** the two organizations were inserted into the Step 03 auth database with SQL (`wrangler d1 execute`), using generated IDs. They were not created through the organization plugin.
- **How admin was granted:** the operator's signed-in account was made `admin` of both organizations once, with the organization plugin's server-side `addMember` call. This is recorded as "Operator bootstrap (1)" in `NOTES.md`. Later admin grants should use the normal invitation flow.
- Company machine clients are created by that admin through the admin endpoints.

## Data minimisation

- Send Claude only the information verification needs: invoice number, supplier, PO and GR references, item, quantity, price and totals.
- Do not send phone numbers, addresses, bank details or other personal information.
- Each tool returns only the fields in its schema.

## Secret management

- **Worker secrets** (the Anthropic API key and each company's client secret) stay in the worker's local `.env`, which Git ignores. They are never committed, logged, written to traces, or written to audit records.
- **Connector secrets:** the database credentials are held in the Hyperdrive configurations in Cloudflare. The Worker's only Cloudflare secret is `BETTER_AUTH_SECRET`, which is verified as set. No introspection secret exists.
- If any secret is exposed, rotate it immediately. Deleting the exposed file is not enough.

## Failure handling

- An invoice passes only after all its required data has been retrieved and every check has succeeded.
- **Connector error results: PASS by tests.** An error result from a tool call is not read as facts and is counted as a failure (`worker/src/loop.ts`, line 265; test: `worker/test/loop.test.ts:304`, "an error result does not give facts, and is counted as a failure"). Three errors for one invoice block that invoice (test: `loop.test.ts:322`). A missing result is not a success, and every invoice in that run is Needs a person (test: `loop.test.ts:201`).
- **NOT VERIFIED:** what the Anthropic platform reports, and whether a real run would pass these errors through unchanged, when the connector is down. That needs a real run.
- Run-level stop statuses from Step 02 (such as `finished`, `failed`, `turn_limit`, `cost_cap` and `time_limit`) describe the run, not any invoice. They are kept separate from invoice decisions. Each invoice ends as Match, Mismatch, Mismatch – Possible Duplicate, or Needs a person.
- **Cost estimate and backoff: implemented with tests.** The cost estimate is `pricing-ceiling-v1` (`worker/src/limits.ts`, `estimateCallUsd`), priced from `worker/src/pricing.ts`. The backoff is `exponential-no-jitter-v1` (`backoffWaitMs`), approved under Decision 30. Tests: `worker/test/mechanisms.test.ts` (8 tests) and `worker/test/limits.test.ts`. The worker suite passes 173 of 173.
- **Limits (approved by the learner, git-ignored in `worker/run-limits.json`):** `maxTurns` 20, `costCapUsd` 11, `runTimeSeconds` 600, `requestDeadlineSeconds` 120, `retryMaxAttempts` 3, `maxInputTokensPerCall` 40000, `backoffBaseSeconds` 2. The worker refuses to start while any value is missing or invalid.
- **Input ceiling, enforced (`worker/src/loop.ts`):** a request whose serialised size is above 40,000 bytes is never sent. The run fails, and every invoice in it needs a person. Each token is at least one byte, so the byte count bounds the input tokens. Tests: `worker/test/input-limit.test.ts` (4 tests).
- **Cost cap:** checked before every attempt, against spend, reservations and the next call's estimate (`worker/src/retry.ts`, `preCall`). Test: `worker/test/loop.test.ts`, "cost_cap: the next call's estimate would exceed the remaining budget, so no call is made".
- **Still pending:** the first real run, which needs the Anthropic API key. No `run.md` or `trace.png` exists yet.

## Decision vocabulary

Use these four invoice decisions, the same as Steps 01 and 02:

- Match
- Mismatch
- Mismatch – Possible Duplicate
- Needs a person

## Audit requirements

There are two records, kept apart:

1. **Connector audit (`audit_log`, Neon).** Verified in `connector/src/ap/tools.ts` (line 199) and `connector/src/ap/audit.ts`: one row per AP tool call, written in the same transaction as the call. Each row holds:
   - the company (`org_id`) and the machine client ID;
   - `user_id` = NULL and `actor_type` = `client` (`connector/src/ap/audit.ts`, lines 17–19). **PASS:** a machine activity record never names a human user;
   - the tool name;
   - the result (`ok` or `error`);
   - identifiers and counts only. A list call stores its count and invoice numbers. `get_invoice` stores the invoice reference, its source invoice number, the line count and the credit count. `get_purchase_order` stores the PO ID and line count (`connector/src/ap/tools.ts`, lines 76, 116, 142).
   - It stores no amounts, no free text and no complete tool response.
   - **Not stored by the connector:** the run ID and the final invoice decision. The worker reports decisions in `run.md` only (see `NOTES.md`, Decision persistence).
2. **Worker execution traces**, written by the worker to `worker/traces/`, which Git ignores. Traces record how a run went. They are not evidence of an invoice decision. **Pending:** no trace has been written yet, because no real run has been made. The trace summary keeps only approved input keys, sanitised, at most 160 characters (`worker/src/trace.ts`, lines 55–67).

**Minimisation for tool responses:** the connector audit detail holds only the fields listed above.

Further rules:

- A machine activity record never names a human user. **PASS:** `user_id` is NULL for machine rows (`audit.ts`, line 18), and machine requests do not read a session (`tenant.ts`).
- If a machine action's audit record cannot be written, the action is refused. The connector fails closed. **PASS by test:** `connector/test/ap/mcp-route.test.ts:213` ("each call writes one machine audit row; if the audit cannot be written, the call is refused"), and `connector/test/ap/tools.test.ts:129` ("writes one client audit row per call, with no free text").
- User audit behaviour does not change. A failed user audit write does not block the tool, as in Part I today. **NOT VERIFIED in this step.**
- Passwords, API keys, client secrets and tokens do not appear in the connector audit detail, which holds identifiers and counts only.

## Boundary rules

1. Only the MCP connector accesses Neon. Neither the worker nor Claude receives database credentials or direct database access.
2. Every run is restricted to the company the worker selected. The company comes from the verified token, never from Claude or a tool input.
3. All MCP tools are read-only. They cannot create, update or delete invoices, purchase orders or goods receipts, and they cannot approve payments. Verified: the test "calling each one adds only an audit row" (`connector/test/ap/injection.test.ts:54`).
4. Company credentials and database secrets are never committed to GitHub or written to logs or audit records.
5. If authentication, database access, or a required audit write fails, the connector fails closed. No invoice passes when the required information is unavailable.

## Tools

| Tool | Purpose |
|---|---|
| `list_open_invoices` | Lists the company's open supplier invoices |
| `get_invoice` | Returns one invoice's fields |
| `get_purchase_order` | Returns one purchase order and its lines |
| `get_goods_receipt` | Returns the goods receipt for a purchase order |

All four are read-only, and none takes a company ID. Verified: `connector/src/ap/mcp-server.ts` registers exactly these four tools. The names match the Step 03 README.

## Testing requirements

**Verified results (recorded, not re-run in this review):**

- **Connector full suite:** 382 passed, 18 skipped (the skipped tests are the Postgres checks, which run only when their database URLs are set). This was the last full run, before the `src/pages.ts` change. After that change, `test/index.test.ts` passed 32 of 32, and typecheck passed.
- **Postgres checks (`connector/test/ap/pg-verify.test.ts`):** 18 of 18 passed against local PostgreSQL 18.7. These were not re-run against the Neon branch.
- **Worker suite:** 161 passed, 0 failed.
- **Live checks (31 December 2026, local emulator):** both companies' tokens were issued with the correct company; each company's `list_open_invoices` returned 14 invoices with no tool error; a Karachi Foods token reading a Lahore Traders invoice returned a tool error; the two companies share no invoice numbers.
- **Migrations:** applied to the real Neon `step-03` branch (the AP schema, three files) and to the `sales` database (14 files, with 23 Part I demo-tenant statements skipped). The earlier statement that migrations were only applied to local test databases is withdrawn.

**Status of the checklist items:**

- **Reverse-direction cross-tenant isolation: PASS** (`connector/test/ap/isolation.test.ts:26`, `:34`, `:42`; `connector/test/ap/mcp-route.test.ts:183`).
- **Refusal tests:** missing audience PASS, wrong audience PASS, disabled client PASS, deleted client PASS by equivalent path; opaque token NOT VERIFIED; no-marker token NOT VERIFIED. See "Token, audience and revocation rules".
- **Library-issued tokens only: PASS** (`connector/test/library-token.test.ts:91`, "the real /mcp route accepts the library-issued token", and `:79`, "the issued token carries the company and machine claims, with the audience of this server").
- **A real run per company through the connector:** pending the Anthropic API key. No `run.md` or `trace.png` exists.
- **User behaviour:** the existing user-token tests are in the connector suite (for example `test/index.test.ts`), and the full suite result above covers them.

## Unconfirmed points

These are not stated as fact. Each needs confirmation before a real run.

- **Token forwarding, worker side: PASS.** The worker places the company token only in the MCP server definition, and no other request field (`worker/test/mcp-connector.test.ts:59`, "the service token is sent only in the server definition, and not in any other request field"). The connector accepts the token as a Bearer header on `/mcp`: verified by the live calls of 31 December 2026.
- **Token forwarding, Anthropic side: NOT VERIFIED.** The official connector page says the server definition accepts an `authorization_token`, described as "OAuth authorization token if required by the MCP server". It does not say that the platform sends the token to the server, whether the token is stored or logged, or whether the model can see it. Confirming this needs a real run.
- **Beta status.** The page describes the connector as beta. The learner has approved the beta header `mcp-client-2026-11-21`, which is set in `worker/src/mcp-connector.ts`. It has not yet been confirmed against a real call, because no Anthropic run has been made.
- **Data retention, code: PASS.** The connector audit stores identifiers and counts only (see "Audit requirements"), and the worker's trace summaries are sanitised and capped at 160 characters (`worker/src/trace.ts`, lines 55–67). **Data retention, Anthropic and MCP: NOT VERIFIED.** The official page's data-retention wording for data exchanged with MCP servers has not been confirmed.

## Remaining blockers for Step 03 submission

1. A real Anthropic API run for each company, with `run.md` and `trace.png` (needs the API key).
2. The limits file and cost cap, which the worker needs before any real run (pending real runs).
3. The NOT VERIFIED items above: the opaque-token and no-marker refusals, the Anthropic-side token forwarding, the deployed token lifetime, and the library-level claims.
4. The learner's review, practice questions, reflection, and the Git commit, tag and push.

## Human decisions

The worker reports Match, Mismatch, Mismatch – Possible Duplicate or Needs a person. Payment approval and any write action remain the responsibility of an authorised human.

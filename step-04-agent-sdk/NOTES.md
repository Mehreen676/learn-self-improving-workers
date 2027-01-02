# Step 04 notes: The Same Worker on the Claude Agent SDK

Deployed connector: none (this step is not deployed)
Neon branch: `step-04`, created from `step-03`. Its schema and row counts match `step-03`. The connector's AP binding (`HYPERDRIVE_AP`) points at the Step 04 Hyperdrive config `0a90e96e68de426cbcb368451365ec7b`, created by the learner on 2 Jan 2027. Claude has not read its connection string.
Model: claude-sonnet-5-6
Route: <your route: Semester edition / Fast track / On my own>
Hours: not recorded yet

## What I built and how to run it

Built, without any Anthropic API call:
- `worker/src/approvals.ts`: the approvals log, `approvals.csv`. It is append-only: a proposal row is written by the tool, and a decision row only by a person. A proposal can be decided once. Damaged logs are refused, not guessed at.
- `worker/src/propose.ts`: `proposeReadyToPay`. It appends a pending proposal for a full match. It refuses any other status, an empty invoice number, and a second proposal for the same invoice for the same company, in any run, whatever its decision. It has no payment function, and a test checks that.
- `worker/src/gate.ts`: the permission gate, `decideToolUse`. It is deny-by-default. It allows only the four read-only connector tools and the proposal tool, refuses any call that names a company or user, and refuses a proposal unless the invoice's triage status is a full match. It is called by `canUseTool` in the run path (`sdk-runner.ts`), for every tool call. Its server check fails closed: a call with no server information is refused.
- `worker/src/acceptance.ts`: `resolveHandover`, the per-invoice acceptance the run path uses. It gives each expected invoice one hand-over row, and names any skipped, repeated or unexpected invoice. The older `checkAcceptance`, which refuses a whole batch, is kept only for its own tests.
- `worker/src/workflow.ts`: `workflowStep`. The run is paused while any proposal is undecided, and it is ready only when every proposal has a recorded decision. The run path (`sdk-runner.ts`) stops after each message while a proposal is pending, and `resumeRun` refuses to call the SDK until every proposal has a decision. `readyToPayInvoices` lists only proposals with an `approved` decision.
- `worker/src/sdk-options.ts`: `buildSdkOptions`. It removes every built-in SDK tool (`tools: []` and `disallowedTools`), auto-allows nothing, sends the connector token only in the connector's Authorization header, and passes `canUseTool`, the turn limit and the cost cap. `allowedTools` is empty, so all five worker tools are asked of `canUseTool`. `settingSources` is empty, so no user, project or local settings load.
- `worker/src/sdk-runner.ts`: the execution path, in this order: per-invoice acceptance, the gate on every tool call, the pause after each proposal, the resume only after every decision, the state file, and the hand-over check. The SDK's `query` is passed in, so tests run this same path.
- `worker/src/run-state.ts`: the run state file (`running`, `paused`, `finished` or `abandoned`, with the session id). A damaged file is refused.
- `worker/src/recovery.ts`: inspection of an interrupted (`running`) run, and a confirmed recovery under a lock file. It writes an `attempted` audit record, then marks the run `abandoned`, then writes a `completed` record. It never restarts or resumes a run.
- `worker/scripts/recovery-cli.ts`: the human steps (`recover:inspect`, `recover:decide`, `recover:confirm`). It calls no API. Inspect warns about a held lock and an unfinished attempt.
- The worker's package name is `step-04-agent-sdk-worker` (`package.json` and `package-lock.json`). The copied Step 02 name is gone.
- `worker/src/sdk-collect.ts`: the collect step. The SDK reads the batch through the connector's four read-only tools; a `PostToolUse` hook records each result; the matcher (code) builds the batch and each invoice's status. No proposal is possible in this step.
- `worker/src/sdk-trace.ts`: one trace span per SDK message, with the session id, the message type, the response id when present, and each tool call's name and call id. No tool input or message text is stored.
- `worker/scripts/sdk-triage.ts` (`sdk:collect`, `sdk:propose`, `sdk:resume`): the real run for one company. It refuses without `ANTHROPIC_API_KEY`, `run-limits.json` and the connector environment. Approval and rejection use `recover:decide`.
- `step-04-agent-sdk/.gitattributes`: `eol=lf` for `connector/skills/**/SKILL.md` and `connector/scripts/*.sh`, only inside Step 04. It fixes the CRLF checkout failures. Steps 00–03 have no attribute.
- `connector/scripts/deploy-guard.ts` and `connector/scripts/check-independence.ts`: the Step 04 deployment safety guard. It reads the config files and fails on any Step 03 reference in a live binding. See the guard section.
- `worker/src/sdk-run.ts`: the SDK adapter. It creates the in-process `propose_ready_to_pay` tool, which takes the invoice's status from the run and never from the model, and it wraps `query`. It is type-checked against the pinned SDK, but it has not been run, because a real run needs the API key.
- `connector/` and `worker/` are copied from Step 03 with the same code. The connector Worker is `lsiw-step-04-connector`. Its resources are Step 04's: D1 `lsiw-step-04-connector-auth` (`093935a8-9767-4af9-9329-c3119d6d71b1`), KV `lsiw-step-04-connector-settings` (`ee68d965175e4378b0dedbbd7f61a1bb`) and Hyperdrive `HYPERDRIVE_AP` (`0a90e96e68de426cbcb368451365ec7b`). The sales Hyperdrive bindings were removed (see the configuration section). The public URL is still a placeholder, because Step 04 is not deployed.

How to run the checks: from `step-04-agent-sdk/worker`, `npm run typecheck` and `npm test`. From `step-04-agent-sdk/connector`, `npm run typecheck` and `npm run check:architecture`.

Results (recorded on this machine):
- Worker typecheck: 0 errors. Worker tests: 321 passed, 0 failed, 0 skipped (including `test/handover.test.ts` with 8 tests, `test/execution-path.test.ts` with 42, `test/recovery.test.ts` with 15, `test/recovery-hardening.test.ts` with 11, `test/sdk-collect.test.ts` with 11, `test/sdk-result.test.ts` with 6 and `test/sdk-trace.test.ts` with 4).
- Connector typecheck: 0 errors. Architecture check: passed, 6 rules.
- Connector tests: 412 passed, 18 skipped, 0 failed (`npm run test`, 2 Jan 2027, run in Git Bash). The two skill tests that failed before now pass, with the line-ending rule in `step-04-agent-sdk/.gitattributes` (not yet committed).

## Verification

Checked on this machine without any Anthropic API call, paid API request or Cloudflare deploy. Nothing was committed, tagged or pushed.

Commands and results:
- Connector `npx tsc --noEmit`: exit 0. Connector `npx tsc -p widgets/tsconfig.json --noEmit`: exit 0. I ran `tsc` directly, not `npm run typecheck`, because that script runs `wrangler types`, which rewrites the tracked `worker-configuration.d.ts`.
- Connector `bash scripts/check-architecture.sh`: "Architecture check passed (6 rules)."
- On 31 Dec 2026, connector `npx vitest run`: 356 passed, 18 skipped, 2 failed (2 of 32 files failed).
- Worker `npx tsc --noEmit`: exit 0. On 31 Dec 2026, worker `npm test`: 279 passed, 0 failed, 0 skipped (before the recovery hardening: 268; before the recovery work: 253; before the acceptance, run-state and retry work: 235; before the gate wiring: 221).
- Connector `bash scripts/check-architecture.sh` after the gate wiring: passed (6 rules). Gate and execution-path tests are in the worker suite above.

The two skill-test failures, and why:
- `skills/weekly-reorder-review/SKILL.md` and `skills/monthly-sales-review/SKILL.md` on disk have CRLF line endings. Their committed blobs have LF. Git's `core.autocrlf=true` on this machine writes CRLF on checkout.
- After removing the CR bytes, each on-disk file is identical to its committed blob. So the only difference is line endings.
- The Step 03 copy on this machine has LF skill files on disk, and its same two tests pass (31 of 31). An earlier note here said Step 03 fails too; that was wrong for this working copy.
- Fixed in the working tree on 2 Jan 2027 by a rule in `step-04-agent-sdk/.gitattributes` (`eol=lf` for `connector/skills/**/SKILL.md`). No skill file and no test was changed. The rule is not yet committed. The connector run on 2 Jan 2027 passes both tests (see Results).

Neon `step-04` (read-only SELECTs; no writes; no connection string printed):
- The branch exists and is ready. Its roles are `neondb_owner` and `stockroom_app`. Its databases are `sales` and `neondb`.
- Schema: 15 AP tables in `public`, the same as `step-03`. The column definitions hash the same (97 columns). Row level security is enabled and forced on all 15 tables, with 15 policies.
- Row counts are the same as `step-03`: suppliers 6, supplier_invoices 28, purchase_orders 28, goods_receipts 28, org_settings 2, audit_log 8, ap_imports 2.
- Migrations: neither branch has a `schema_migrations` table. So there is no migration record for the AP schema on either branch. The schema matches `step-03`, which shows the same tables were applied, but it is not a migration log.
- Tenants: the org IDs in `supplier_invoices` and `org_settings` are the two IDs in `config/org-map.json`, with 14 invoices each.
- Connected (2 Jan 2027): the connector's `HYPERDRIVE_AP` binding is the Step 04 config. Whether it reaches the `step-04` branch's `neondb` database is the learner's setup; Claude did not read the connection string.

Permission gate and pause (wired on 31 Dec 2026, tested without the API):
- The run path is `worker/src/sdk-runner.ts`. `startRun` and `resumeRun` call the SDK with `canUseTool` set to `decideToolUse`, so every tool call is asked of the gate. `allowedTools` is empty, `tools` is empty and `settingSources` is empty.
- Evidence: `test/execution-path.test.ts` runs the real runner with the SDK's `query` replaced by a stand-in. The stand-in asks `canUseTool` before each call and runs only the calls it allows. The tests cover all five worker tools being asked, built-in and unknown tools never running, non-match and unknown invoices never getting a proposal row, a pause before the next call after a pending proposal, resume refused with no SDK call while undecided, resume only after a decision, a rejection never making an invoice ready to pay, and a model unable to record its own decision.
- `readyToPayInvoices` returns only invoices whose proposal has an `approved` decision. Nothing else sets ready to pay.
- The stand-in follows the SDK's documented order. It does not prove the real SDK's behaviour (see the list below).
- Not wired: `checkAcceptance` is still called only from tests. It is not part of the run path yet.

Still needs the Anthropic API key, or a Cloudflare resource change you approve:
- A real SDK run for each company, with one approval and one rejection, and `run.md` and `trace.png`.
- Verification of the SDK behaviour the docs leave open: whether `canUseTool` is called for MCP tools in `default` mode, `tools: []`, resume, and retries.
- Checking the real SDK: that `canUseTool` is called for the connector's MCP tools in `default` mode with `allowedTools` empty, what `mcpServer.source` the SDK reports for our HTTP connector (the gate refuses only the file-based sources, so this is not a block), and that a call with no `mcpServer` information is in fact refused.
- Done, not open: the Step 04 D1 database `lsiw-step-04-connector-auth`, with its three migrations and the two tenant rows, created on 2 Jan 2027 with your approval (see "Step 04 D1 database" below). The AP Hyperdrive config for the `step-04` branch was created by the learner (see the header).

## Execution path, retries and SDK compatibility (31 Dec 2026, no API call)

What the run path does now (`worker/src/sdk-runner.ts`):
1. Per-invoice acceptance before any model call. A skipped, repeated or unexpected invoice no longer refuses the start: each expected invoice gets exactly one hand-over row, and the other invoices continue (see the implementation section).
2. A new start is refused while the run state is `running` or `paused`, and while any proposal is undecided. Only a `finished` or `abandoned` state allows a new start.
3. The state file is written as `running` before the SDK is called. After each message, a pending proposal stops the run and records `paused` with the session id. A resume reads the session id from the file.
4. A resume is refused, with no SDK call, unless the state is `paused`, the session id is present and no proposal is undecided.
5. Hand-over: when the SDK stops, the rows are resolved again, with the human decisions. A finished result carries one row per expected invoice (`handover`) and any anomalies. A paused run returns no `handover`.
6. An SDK error leaves the state as `running`. Nothing starts or resumes until a person recovers it (see Recovery below).

Retries and duplicates:
- A proposal is refused if the same company already has one for that invoice, pending, approved or rejected, in any run (`propose.ts`). A retried proposal, or a new run after a rejection, adds no row.
- A second decision for a proposal is refused (`approvals.ts`), so a retried decision adds no row.
- A second resume after a run finished is refused.
- A start while the state is `running` is refused, so an overlapping retry does not run the same batch twice.

Ready to pay: `readyToPayInvoices` lists only proposals with an `approved` decision. Tested with pending, rejected and approved proposals together.

What acceptance checks: the triage rows the matcher produced in code, not anything the model reports. In this step the model's own answers are not part of the hand-over.

SDK compatibility with `@anthropic-ai/claude-agent-sdk` 0.3.358 (typings reviewed in `node_modules`; not run):
- The installed version is 0.3.358, the exact pin in `worker/package.json`.
- `query({ prompt, options })` matches `runSdkQuery`. It returns a `Query`, which we read as an async iterable of messages with an optional `session_id`.
- `tool(name, description, zod shape, handler)` matches the proposal tool. The handler returns `content` and `isError`, as the tool result type expects.
- Every option we set exists in the typings: `tools`, `disallowedTools`, `allowedTools`, `settingSources`, `mcpServers` (type `http`, with `headers`), `canUseTool`, `maxTurns`, `maxBudgetUsd`, `permissionMode`, `resume`.
- `BUILTIN_TOOL_NAMES` is exported. `canUseTool` receives `mcpServer { name, source }`, which the gate uses.
- The SDK's peer dependency is zod `^4`. The local zod is 4.6.7.
- The typings compile. Runtime behaviour is not verified; see below.

Needs a real API run (not verified here):
- Whether `canUseTool` is called for the connector's MCP tools and for the in-process proposal tool, with `allowedTools` empty, in `default` mode.
- The `mcpServer.source` the SDK reports for the HTTP connector and for the in-process server. The gate expects `sdk` for the proposal server. If the SDK reports something else, every proposal is refused. That is safe, but it must be seen in a run.
- Whether a call with no `mcpServer` information occurs. The gate refuses it.
- Whether `tools: []` removes every built-in tool, and `settingSources: []` loads no file settings.
- Whether a session can be resumed from a later process with the saved session id, and whether the SDK keeps the session on disk for that.
- Whether stopping the message loop with `break` ends the run and any tool calls cleanly.
- The stop behaviour and messages for `maxTurns` and `maxBudgetUsd`.
- Whether the SDK retries a tool call itself. The company-wide proposal rule refuses a duplicate proposal. Connector reads are not checked for idempotency.
- The error the SDK raises on failure, and whether the message stream always ends.
- Real model cost, turns and time per run (the Decision 30 figures).

Known limits of this design:
- The run state and the start check are synchronous within one process. Two processes sharing one state file could race. This step assumes one process per batch.
- A run left as `running` (a crash or an SDK error) is recovered only by a person, with the procedure in the Recovery section.
- Acceptance checks the matcher's rows that the run was given. It does not re-check the connector's data. That is the matcher's job.

## Recovery of an interrupted run (31 Dec 2026, no API call)

A run left as `running` is interrupted (a crash, or an SDK error, mid-run). The worker never restarts or resumes it. A person recovers it with `worker/scripts/recovery-cli.ts`, which calls no API. The batch folder holds `run-state.json`, `approvals.csv`, `recovery-log.jsonl`, and `recovery.lock` while a recovery runs.

Procedure, from the `worker` folder:
1. Inspect: `npm run recover:inspect -- --dir <batch folder>`. It shows the run id, `updated_at`, the session (or none), the proposals this run wrote and how many are undecided. It warns if `recovery.lock` exists, or if an earlier recovery attempt did not finish. It changes nothing.
2. Decide every undecided proposal: `npm run recover:decide -- --dir <batch folder> --proposal <proposal id> --decision approved|rejected --by <your name>`. A decision is recorded once. Recording an approval pays nothing, but an approved invoice is ready to pay in `readyToPayInvoices`.
3. Confirm: `npm run recover:confirm -- --dir <batch folder> --run <run id> --updated <updated_at> --by <your name>`. Copy the run id and `updated_at` from step 1. It is refused if either differs, if the run is not `running`, if no name is given, if any proposal is undecided, if another recovery holds the lock, or if the audit log is damaged.
4. Start a new run only on purpose, with a new run id. An invoice already proposed for the company is refused by the company-wide rule.

What a recovery does, in this order (`worker/src/recovery.ts`):
1. Takes `recovery.lock` with an exclusive create. A second holder is refused, and its lock is not removed. The lock is removed in a `finally`, on success and on failure.
2. Repeats every check, under the lock.
3. Appends an `attempted` record to `recovery-log.jsonl`: attempt id, run id, `updated_at`, the confirming name, the time and the previous state. The record is flushed to disk before the next step.
4. Writes `run-state.json` as `abandoned`, through `run-state.json.tmp`, flushed before the rename. This is the only step that abandons the run.
5. Appends a `completed` record that names the same attempt id.

It never writes an approval or a proposal row.

Where a recovery can fail, and what is left behind (tested in `recovery.test.ts` and `recovery-hardening.test.ts`):

| Where it fails | What is left | What happens next |
| --- | --- | --- |
| Before step 3 | Nothing recorded; state `running` | Nothing to clean up. A new confirm works. |
| After step 3, before step 4 | An `attempted` record with no `completed`; state `running` | The run stays `running`. It is never abandoned silently. A new confirm reuses the open attempt and adds no second `attempted` record. |
| While writing the temporary state file (step 4) | State `running`; a stray `.tmp` may remain | The state file is unchanged. Clear the fault, then confirm again; the open attempt is reused. |
| After step 4, before step 5 | State `abandoned`; an `attempted` record with no `completed` | The error is raised, and inspection shows the open attempt. The state file is the authority, and no further recovery runs. |

If a crash leaves `recovery.lock` behind, every recovery is refused and inspect shows the lock. A person checks that no recovery is running, then deletes the file by hand.

Guarantees, as far as the local filesystem allows:
- One recovery at a time per batch folder: the exclusive create of `recovery.lock`. Verified on this machine (Windows, NTFS) with four separate Node processes racing for the same run: exactly one recovered, the other three were refused, and the audit log has one `attempted` and one `completed` record.
- A run is marked `abandoned` only by the state write. Every failure before that write leaves the run `running`.
- Recovery writes no proposal and no approval row, and the approvals file is byte-for-byte the same after a recovery, including a decision recorded before it.
- No duplicate proposal can come from a recovery: the company-wide rule refuses a repeat in any later run.
- Durability: the audit record and the state file are flushed (`fsync`) before the step counts as done. Directory flushes are not portable (not done on Windows), so the rename itself is the last durability step.

Limits, stated plainly:
- The lock is not released by a crash. It is removed by hand, after a person checks.
- Start and resume are guarded by the state file in one process, not by the lock across processes. The design assumes one process per batch. A start that overlaps a recovery in another process is not tested.
- A recovery cannot see side effects of the crashed SDK run outside this worker, such as a connector call. The approvals file is the only record of what the worker proposed.
- A decision recorded during recovery makes the invoice ready to pay. This step has no payment, but a person decides with that in mind.
- A missing `completed` record after an `abandoned` state stays in the log for a person to read. Nothing reads it automatically.
- Every test uses a stand-in query, not the real SDK. No real power cut or process kill was tested; the faults were injected at each step, and a real filesystem fault was used for the state write.

## Deployment safety guard (31 Dec 2026, no Cloudflare access)

The guard stops a Step 04 migration or deploy from reaching a Step 03 resource. It reads four files in `connector/` (`wrangler.jsonc`, `wrangler.dev.jsonc`, `cloudflare.config.ts`, `package.json`). It calls no Cloudflare API, reads no credential, and changes no file.

Usage, from the `connector` folder:
- To see the status: `npm run check:independence` (deploy mode) or `npm run check:independence:migrate` (migrate mode). Each prints `PASS` or one `FAIL` line per finding, with the file and line. It exits 0 on pass and 1 on any finding.
- You don't need to run it by hand. These commands run it first and stop on a finding: `npm run dev`, `npm run build`, `npm run evals` (migrate mode); `npm run db:migrate:local` and `npm run db:migrate:remote` (migrate mode); `npm run deploy`, `npm run deploy:staging` and `npm run deploy:production` (deploy mode, the last through `deploy`).
- There is no skip switch. The only way past a finding is to fix the config.

What each mode checks:

| Check | migrate | deploy |
| --- | --- | --- |
| No Step 03 name (`lsiw-step-03`, `todo-step-03`, `step-03-connector`) or Step 03 ID (the five step-03 IDs) in a live line of `wrangler.jsonc`, `wrangler.dev.jsonc`, `cloudflare.config.ts`, or a script in `package.json` | yes | yes |
| A comment-only line is ignored. A Step 03 reference in any other line fails, even inside an inline comment (the safe direction) | yes | yes |
| `db:migrate:local` and `db:migrate:remote` apply migrations to `lsiw-step-04-connector-auth` only, and run the migrate guard first | yes | yes |
| The production Worker, the AUTH_DB name, the queue names (4, with the step-04 prefix), and the workflow name carry the Step 04 prefix | yes | yes |
| AUTH_DB has a Step 04 D1 ID (UUID); HYPERDRIVE, HYPERDRIVE_DEDICATED, HYPERDRIVE_AP each have a 32-character ID; SETTINGS_KV has a 32-character ID | no | yes |
| `BETTER_AUTH_URL` is a real `https://` URL, not the placeholder | no | yes |
| `cloudflare.config.ts` agrees with `wrangler.jsonc` for the worker name, the D1 name and ID, the three Hyperdrive IDs, the KV ID and `BETTER_AUTH_URL` | yes | yes |
| `wrangler.dev.jsonc` uses the same D1 and the same Hyperdrive IDs as production | yes | yes |
| `deploy` and `deploy:staging` run the deploy guard first | no | yes |
| A `TODO-` placeholder in the staging block is a warning, not a failure | warning | warning |

Result on this machine, after the guard was added (no Cloudflare resource was created, and nothing was migrated or deployed):
- `--mode=migrate`: FAIL, 19 findings, one warning. The findings are the step-03 IDs and names still in the live bindings of `wrangler.jsonc`, `wrangler.dev.jsonc` and `cloudflare.config.ts`, plus the AUTH_DB name in `wrangler.jsonc` and `cloudflare.config.ts`.
- `--mode=deploy`: FAIL, 20 findings. The 19 above, plus `BETTER_AUTH_URL` still the placeholder.
- The migration and deploy scripts are blocked until the configs point at the new Step 04 resources. That's the intended behaviour.

Tests: `connector/test/deploy-guard.test.ts`, 52 tests, all passing on 31 Dec 2026 (see the protected-commands section). The file has 54 tests now; two were added on 2 Jan 2027 (see Configuration update). They use fixtures, not the real files. They cover the clean fixture passing in both modes; a Step 03 name or ID in a live line of each config file; a Step 03 reference that appears only in a comment (passes); a Step 03 name in a migration script (fails); a migration that targets another database, or runs without the guard (fails); a missing or placeholder D1, KV, Hyperdrive or URL (fails in deploy mode only); the three config sources disagreeing (fails); an unguarded deploy script (fails in deploy mode); and a staging placeholder (warning only). The file is in the `node` project's include list in `vitest.config.ts`. Connector `tsc --noEmit`: exit 0. Worker `tsc --noEmit`: exit 0.

Limits, stated plainly:
- The guard reads files. It does not ask Cloudflare or Neon what a new ID points at. A new Hyperdrive config created from the step-03 connection string would still carry a valid Step 04 ID and pass. Only a read of the Hyperdrive config in Cloudflare can catch that, and that needs a credential this guard does not use.
- It does not check the Cloudflare account. Step 04 uses the Step 03 account, and separation rests on names and IDs.
- `npm run dev` (`wrangler dev`) is guarded in migrate mode (see the protected-commands section), but the guard only reads files. Whether `wrangler dev` contacts Cloudflare for the bindings is not verified here. `wrangler.jsonc` now holds the Step 04 IDs.
- It checks the config files, not `src/`. Test fixtures that name `lsiw-step-03-connector.test` are left in place; they are not bindings.

## Protected commands, and the gaps that remain (2 Jan 2027)

Every connector command that can start a worker or reach a Cloudflare binding runs a guard first. The list is `REMOTE_COMMANDS` in `connector/scripts/deploy-guard.ts`, and the tests check it against `package.json`.

Inventory of every connector npm script (checked against `package.json` on this date):

| Script | Starts a worker or reaches a binding? | Protection |
| --- | --- | --- |
| `dev` (`wrangler dev`) | yes: starts a local worker, and may reach remote bindings | migrate guard |
| `test` (`vitest run`) | yes: starts a local workerd runtime through the Cloudflare plugin | local guard |
| `build` (`cf build`) | reads the config and its bindings | migrate guard |
| `db:migrate:local` | the auth D1, locally | migrate guard |
| `db:migrate:remote` | the auth D1, production | migrate guard |
| `deploy`, `deploy:production` | the production Worker and every binding | deploy guard (`deploy:production` calls `deploy`) |
| `deploy:staging` | the staging Worker | deploy guard |
| `evals` (`tsx scripts/run-evals.ts`) | sends a bearer token over HTTP to `EVAL_MCP_URL` | migrate guard, and the runner refuses a Step 03 URL |
| `typecheck` (`wrangler types`, `tsc`) | no: `wrangler types` reads the config and opens no binding | none, by design |
| `check:architecture`, `build:widgets`, `auth:generate`, `db:generate` | no: local checks and code generation | none |
| `db:migrate:neon`, `seed:ap`, `db:migrate:all-tenants`, `db:seed:my-company` | Neon, through `DATABASE_URL` from the environment, not a Cloudflare binding | none (gap, below) |

What the guards enforce:
- **migrate** (`dev`, `build`, `db:migrate:*`, `evals`): no Step 03 name or ID on a live line of any config file or script; the migration scripts target only `lsiw-step-04-connector-auth`; `wrangler.jsonc` has no `"remote": true`; the test config (`vitest.config.ts`) keeps `remoteBindings: false` and local database fallbacks, and has no Step 03 name.
- **deploy** (`deploy`, `deploy:staging`, `deploy:production`): everything in migrate, plus every Step 04 ID is configured, the config files agree, `BETTER_AUTH_URL` is a real URL, and the deploy scripts are guarded.
- **local** (`test`): the test worker's config keeps `remoteBindings: false`, every database fallback is on this machine (`localhost` or `127.0.0.1`), the test config names no Step 03 resource, and `wrangler.jsonc` has no `"remote": true`. It does not require the Step 04 IDs, so the test suite runs before the resources exist. With remote bindings off, Miniflare uses local storage only, so nothing in `wrangler.jsonc` reaches Cloudflare.

Changes made in this round:
- `vitest.config.ts`: the local database fallbacks and the test host moved from `lsiw-step-03-connector` names to `lsiw-step-04-connector` names. The test files that use the test host (7 files under `test/`) were renamed the same way, so they still match the configured host. Those test files are fixtures, not bindings.
- `scripts/run-evals.ts`: before any request, `checkWorkerUrl(EVAL_MCP_URL)` refuses a URL that names a Step 03 resource. The refusal masks any credentials in the URL.
- `package.json`: `test` runs the local guard first, and `evals` runs the migrate guard first. `check:independence:local` is added.

Results on the real files, at the time of this round (the configuration update below changed them):
- `npm run check:independence:local`: PASS.
- `npm run check:independence:migrate`: FAIL, 19 findings (the Step 03 IDs and names still in the live bindings, and the auth D1 name). `npm run check:independence`: FAIL, 20 findings (the same 19, plus the placeholder public URL).
- `npm run dev`, `npm run build`, `npm run evals`: each stopped by the guard with exit 1. The output holds only the guard's lines, with no Wrangler banner and no evals output, so Wrangler did not start and no request was sent. Checked by printing the non-guard output lines.
- `npm run test` (full connector suite, run under Git Bash): 408 passed, 18 skipped, 2 failed, before the `.gitattributes` fix. The two failures are the CRLF skill-file tests from before (`test/inventory.test.ts`, `test/skills.test.ts`); they are unchanged and are a checkout issue, not a new failure. The 408 is the earlier 356, plus the 52 guard tests.
- `deploy-guard.test.ts`: 52 of 52 passed at this round. The file has 54 tests now (see Configuration update).
- Connector `tsc --noEmit`: exit 0. Worker `tsc --noEmit`: exit 0.

Environment note: when `npm run test` is started from PowerShell on this machine, the `bash` on PATH is WSL (`C:\WINDOWS\system32\bash.exe`). It cannot run the CRLF-checked-out `scripts/check-architecture.sh`, so `test/evals-runner.test.ts` fails there (one test). Under Git Bash the same test passes 5 of 5, and `npm run check:architecture` passes with Git Bash. The script is committed with LF and is CRLF only on this checkout, which is the same checkout issue as the skill files. A fix needs a `.gitattributes` rule or a change to the script's line endings, which this round did not make.

Gaps that remain:
- The guard reads files. It does not ask Cloudflare or Neon what a new Hyperdrive ID, database or branch points at, so a new resource created from a step-03 connection string would pass.
- The Neon scripts (`db:migrate:neon`, `seed:ap`, `db:migrate:all-tenants`, `db:seed:my-company`) use whatever `DATABASE_URL` the learner has set. The guard cannot read the environment, so a wrong URL reaches the wrong database. The Step 04 run needs `DATABASE_URL` set to the `step-04` branch.
- Test fixtures in `test/deploy-guard.test.ts` name Step 03 resources on purpose, to prove the guard refuses them.
- Wrangler run by hand, outside npm, bypasses every guard. The guard covers only what runs through `package.json`.
- `wrangler dev` with Hyperdrive, when the local connection-string variable is unset, is not verified. The dev guard requires the Step 04 IDs, so dev can reach only Step 04 resources. Whether it contacts Cloudflare for them is not verified here.
- The test suite is only as local as the Cloudflare plugin and its `remoteBindings: false` setting. That is checked as configuration, and not yet verified by a run with the network off.

## Implementation of the design decision (2 Jan 2027)

This implements the committed row "Acceptance and decision rules for a triage (1)" (commit `7063f3c`). The row itself is unchanged.

How each rule is implemented:
- **Rule 1, exactly once.** `resolveHandover` (`worker/src/acceptance.ts`) returns one row per expected invoice, in the expected order. A skipped invoice gets `needs_person` with reason "skipped: not processed in this run". A repeated invoice gets one `needs_person` row with reason "repeated: listed more than once in this run"; its repeated rows are not handed over.
- **Rule 2, only full matches.** The gate's status map is the resolved status map. Only status `match`, with no human rejection, passes `decideToolUse`.
- **Rule 3, mismatch reasons.** A matcher mismatch keeps its status and its reasons. The reasons travel in the processed rows (`ProcessedInvoice.reasons`) and the hand-over rows.
- **Rule 4, reconciliation.** The matcher (Step 03 code) reconciles the invoice, purchase order and goods receipt. Step 04 adds no reconciliation of its own.
- **Rule 5, cost ceiling.** The SDK's `maxBudgetUsd` from `run-limits.json` is unchanged. Its real stop behaviour is not yet verified (see the real-run limits).
- **Rule 6, per-invoice rejection.** The all-or-nothing refusal at start, resume and hand-over is removed. Skipped and repeated invoices are rejected per invoice; the other invoices continue. An unexpected invoice is recorded as an anomaly (`anomalies` in the finished result) and gets no hand-over row, so it cannot be proposed.
- **Rule 7, connector unavailable.** An expected invoice the connector listed but whose detail could not be read is `needs_person` with reasons exactly `["connector unavailable"]` (`worker/src/sdk-collect.ts`, `batchFromFacts`). Nothing is appended to the reason. The matcher's text is not used for these invoices.
- **Rule 8, pending proposals.** Unchanged. A start or resume is refused while any proposal is undecided. Nothing is approved automatically, and a restart cannot approve a pending proposal.
- **Rule 9, explicit approval.** Unchanged. `readyToPayInvoices` lists only proposals with a recorded `approved` decision.
- **Rule 10, rejection at hand-over.** A proposal with a recorded `rejected` decision becomes `needs_person` with reasons exactly `["rejected by a person"]`, and `decision_ref` holds the approval row's proposal id. The invoice is not proposable in later runs. Other valid invoices keep their statuses.

Approval identity: the approval log has no separate row id, so `decision_ref` holds the proposal id that the decision row names.

Files changed for this implementation:
- `worker/src/acceptance.ts`: per-invoice resolution, the exact reason texts, anomalies. `checkAcceptance` is kept for its own tests.
- `worker/src/sdk-runner.ts`: no batch refusal at start or resume; the hand-over and the gate use the resolved rows; `AcceptanceRefused` is removed.
- `worker/src/sdk-collect.ts`: the `connector unavailable` reason for unreadable invoices; processed rows keep the matcher's reasons.
- `worker/scripts/sdk-triage.ts`: the propose prompt lists only the invoices that resolve to `match`.
- Tests: `worker/test/handover.test.ts` (new, 8 tests), `worker/test/execution-path.test.ts` (the acceptance block replaced; the file now has 42 tests), and one new test in `worker/test/sdk-collect.test.ts` (the file now has 11).

Limits that remain:
- If the connector cannot list the invoices at all, the collect step writes no batch. That is a run-level failure, not an invoice-level one.
- The batch rows come from the collect step's matcher output. The model's own answers are not part of the hand-over.
- The hand-over is not yet exercised by a real SDK run. Its stop behaviour and the real connector responses are part of the pending real-run checks.

## Limit stops and incomplete runs (2 Jan 2027)

A run is finished only when its final result message is a success. The classification is in `worker/src/sdk-result.ts`, and the types and subtype names come from the installed Claude Agent SDK 0.3.358 typings (`node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts`):
- `SDKResultMessage` is `SDKResultSuccess` or `SDKResultError`, both with `type: 'result'` (around line 7137).
- `SDKResultSuccess` has `subtype: 'success'` and `is_error: boolean` (around line 7139).
- `SDKResultError` has `subtype`: `'error_during_execution' | 'error_max_turns' | 'error_max_budget_usd' | 'error_max_structured_output_retries'` (around line 7031).
- `maxBudgetUsd` is documented to end the query with an `error_max_budget_usd` result (around line 2272). `maxTurns` is documented only as "before stopping" (around line 78), so the `error_max_turns` mapping comes from the subtype list, not from a runtime check.

Classification, as implemented:
- `success` with `is_error` exactly `false`: completed.
- `error_max_turns`: incomplete, reason `run incomplete: turn limit reached`.
- `error_max_budget_usd`: incomplete, reason `run incomplete: budget limit reached`.
- Any other error subtype, a subtype this code does not know, a `success` with `is_error` true, or a result that is not a result message: incomplete, reason `run incomplete: no successful result from the SDK`.
- A stream that ends with no result message: incomplete, with the same reason. The tracker keeps the last result message the stream produced.

What happens in each run:
- **Propose and resume runs** (`worker/src/sdk-runner.ts`). An incomplete run returns kind `incomplete`, with the reason and the hand-over rows. Ordinary invoice rows keep their status and gain the run-level reason. Rule 7 rows keep exactly `connector unavailable`, and Rule 10 human-rejected rows keep exactly `rejected by a person` and their `decision_ref`; neither gets the run-level reason. The state stays `running`, so a new start or a resume is refused. A person recovers the run through the existing procedure (`recover:inspect`, `recover:decide`, `recover:confirm`). Nothing is approved or created by an incomplete run. A proposal written during the stream pauses the run at once, so an incomplete run cannot have created one from its own stream.
- **Collect runs** (`worker/src/sdk-collect.ts`). An incomplete collect run marks every expected invoice `needs_person`. An invoice the connector could not read keeps exactly the reason `connector unavailable`, because rule 7 forbids extra wording. The other invoices keep the matcher's reasons, with the run-level reason added after them. `batch.json` records the run's outcome in `run_outcome`.
- **The command** (`worker/scripts/sdk-triage.ts`). An incomplete collect run prints `INCOMPLETE` and exits with code 1. An incomplete propose or resume run prints `INCOMPLETE` with the reason, and also exits with code 1. The trace is written before the exit.

Rejected invoices: the propose prompt lists only the invoices that resolve to `match` after the same rejection lookup the runner uses (`rejectedProposalsFor` in `worker/src/approvals.ts`). The gate is unchanged and remains the final authority. A rejected invoice that still appears in the prompt is refused by the gate.

Tests:
- `worker/test/sdk-result.test.ts` (new, 6 tests): classification for each subtype, a success with `is_error`, unknown subtypes, non-result messages, the last-result rule, and the rejection filter used by the prompt.
- `worker/test/execution-path.test.ts`: the stand-in stream now ends with a success result by default, and six limit-stop tests were added: the turn limit, the budget limit, other error subtypes, `is_error`, a missing result, and a success. They also check that the state stays `running` and that a new start or resume is refused.
- `worker/test/sdk-collect.test.ts`: success, turn limit, budget limit, other errors, a success with `is_error`, a missing result, and the incomplete batch rules.
- `worker/test/recovery.test.ts`: two stand-in streams now end with a success result.

Limits that remain:
- The `error_max_turns` and `error_max_budget_usd` mappings come from the typings, not from a runtime check. A real run must confirm that the SDK emits these subtypes under these limits.
- The classifier assumes the result message is the stream's final message. If the SDK ever sends one earlier, the last result still decides.
- The CLI's exit-code path is not exercised by a test, because the command refuses to start without an API key. Its behaviour follows from the same classification the tests cover.
- An incomplete run shows up in `recover:inspect` with the label "Interrupted run", because the state is `running`. The reason text is in the batch and in the command output.

## Decisions

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| What counts as done (1): (1) Every invoice is processed exactly once. (2) No invoice is skipped or duplicated. (3) Only a full-match invoice is eligible for `propose_ready_to_pay`. (4) The tool only appends a proposal to `approvals.csv`; it never executes payment. (5) No invoice reaches `ready to pay` without explicit human approval. (6) The workflow continues only after a human approves or rejects the proposal. | (a) A run is done when the turn, time or cost limit stops it. (b) A run is done only when an acceptance check confirms every expected invoice was processed exactly once, every proposal is gated, and no payment happens without a recorded human decision, as decided (chosen). | Me | A limit only stops a run; it does not show the run answered every invoice correctly. Stockroom must not pay on a skipped, duplicated or unapproved invoice. | A decision to allow a proposal without a human decision, or to accept a run that a limit stopped before every invoice was processed. |
| Acceptance and decision rules for a triage (1), 2 Jan 2027, final. Supersedes the earlier "What counts as done (1)" row for the final rule set. The ten rules: (1) every expected invoice is processed exactly once, with no skipped or duplicate invoice; (2) only a full match is eligible for a proposal; (3) every mismatch has a clear recorded reason; (4) invoice, purchase order and goods receipt quantities and amounts reconcile; (5) a run cost ceiling is enforced; (6) an invoice the acceptance check rejects is marked Needs a person with its reason, and other valid invoices continue; (7) an invoice the connector cannot read fails closed, marked Needs a person with reason `connector unavailable`; (8) if the process stops while a proposal is pending, it stays pending and is never automatically approved after restart; (9) no invoice becomes ready-to-pay without explicit human approval; (10) at 2 a.m., a rejected invoice stays Needs a person while other valid invoices continue. Selected additional acceptance conditions: A (mismatch reasons), B (PO/GR reconciliation), C (cost ceiling). | Assistant-presented options considered in the ChatGPT-guided challenge (not Claude's suggestions). Rejected invoice: skip; Needs a person and continue; retry; stop the entire run. Connector unavailable: Needs a person; automatically pass; skip; retry. Pending proposal after a crash: remain pending; auto-approve; delete and recreate; restart payment. 2 a.m. rejection: auto-approve; Needs a person and continue; stop the worker; ignore the rejection. | Me: the ten rules, the selection of A, B and C, and the choice among the options above. | Financial safety: missing evidence or mismatches must never result in automatic approval. Auditability: every rejection must have a recorded reason. Workflow continuity: one rejected invoice should not block other valid invoices. Accuracy: invoice, purchase order and goods receipt must reconcile. Cost control: the run must stay within its budget. Human authority: final approval remains with a human. | Reliable production evidence showing that the acceptance rules cause unacceptable delays or false rejections, while a tested alternative maintains financial safety, auditability and human approval. |
| SDK permission gate (1): deny by default; the four connector tools and the proposal tool are allowed; a company or user field refuses the call; a proposal needs a full match. | (a) Allow all connector tools and check in the tool. (b) Gate at the permission callback, deny by default, as implemented (chosen). | Claude's suggestion, accepted | The callback runs before any tool, so a refusal cannot be bypassed by a tool that forgets to check. | A verified SDK rule that makes a stronger restriction possible. |
| Approval log (1): an append-only CSV, with proposal rows written by the tool and decision rows written by a person. | (a) A database table. (b) An append-only CSV, as implemented (chosen). | Claude's suggestion, accepted | It is simple to inspect by hand, and append-only writes make a decision traceable. | A decision to move approvals into the connector's database. |
| Pause and resume (1): the run stops while a proposal is pending, and continues only once every proposal has a decision. | (a) Pause inside `canUseTool` and wait. (b) Stop the run and resume from a saved session after the decision, as implemented (chosen). | Claude's suggestion, accepted | A long human wait should not keep a process open, and the session can carry the context over. | Verified SDK behaviour for `resume` that does not match this design. |
| Proposal status source (1): the invoice's status comes from the run, never from the model's input. | (a) Use the model's status. (b) Use the run's status, as implemented (chosen). | Claude's suggestion, accepted | A model can say anything about an invoice's status. | Not specified yet |
| Gate wiring (2), 31 Dec 2026: the five worker tools are removed from `allowedTools`, `tools` is empty, `settingSources` is empty, and every call goes through `canUseTool` into `decideToolUse`. | (a) Keep the five tools in `allowedTools` and move the gate's checks into the tool and the connector. (b) Empty `allowedTools` so that `canUseTool` decides every call, as implemented (chosen). | Claude's suggestion, chosen on your instruction; not yet confirmed by you | The SDK docs say `allowedTools` tools run without asking `canUseTool`, so option (a) lets the gate skip five calls. The SDK docs also say settings files load by default and can add hooks and allow rules, so `settingSources: []` is needed too. | A verified SDK run showing `canUseTool` is not called for these tools in `default` mode, or a decision to accept option (a). |
| Hand-over, pause and retry rules (3), 31 Dec 2026: acceptance is checked before start and again before hand-over; a paused run hands over nothing; one proposal per company and invoice across all runs; a run left as `running` blocks new work. | (a) Allow a new proposal for a rejected invoice, in a new run. (b) One proposal per company and invoice, and a refusal for any repeat, as implemented (chosen). | Claude's suggestion, chosen on your instruction; not yet confirmed by you | A rejected invoice proposed again creates a second approval request for the same invoice, and a retry could do the same. | A decision to allow a new proposal after a rejection. |
| Recovery of an interrupted run (4), 31 Dec 2026: no automatic restart or resume; a person inspects, decides each undecided proposal, then confirms the exact run id and timestamp; the previous state is kept in an audit log; the run is marked `abandoned`, and a new run is started on purpose. | (a) Resume the interrupted SDK session after inspection. (b) Mark the run `abandoned` and start a new run on purpose, as implemented (chosen). | Claude's suggestion, chosen on your instruction; not yet confirmed by you | The SDK's state after a crash is unverified, so resuming it could repeat or skip work. A new run is checked by the company-wide proposal rule. | A verified SDK behaviour showing that a crashed session can be resumed safely. |
| Real run in two steps (5), 2 Jan 2027: first the SDK reads the batch through the connector's four read-only tools and code records each result; then code computes each invoice's status; then a separate run proposes. | (a) One SDK run that reads and proposes together, with statuses read from the model. (b) Two steps, so statuses come from code before any proposal, as implemented (chosen). | Claude's suggestion, chosen on your instruction; not yet confirmed by you | The gate needs each invoice's status before it allows a proposal, and the matcher is code, so a model must not supply the status. | A verified SDK hook behaviour that lets one run take statuses from code as they arrive. |
| Sales Hyperdrive bindings removed (6), 2 Jan 2027: HYPERDRIVE (shared) and HYPERDRIVE_DEDICATED are no longer bound in the Step 04 configs. The AP Hyperdrive is the only Hyperdrive binding. | (a) Keep both bindings, pointed at new Step 04 resources. (b) Remove them, because the code answers a missing binding with a clear 'not configured' error (src/index.ts getRoutes; src/report-workflow.ts), and the AP triage does not use them, as implemented (chosen). | Claude's suggestion, accepted by you in the configuration approval | Creating two more Hyperdrive configs was not approved, and keeping Step 03 IDs was not allowed. The draft-order tests now get a test-only localhost placeholder. | A decision to use the sales tools in Step 04, which would need new Hyperdrive configs. |

## Design challenge

Failure cases, and how the criteria above address each one:

- **A skipped invoice.** A paged list, a stopped run, or a model that answers early leaves an invoice unprocessed. Criterion 2 and the acceptance check compare the expected invoice list with the processed list, and refuse the hand-over if any invoice is missing.
- **A duplicated invoice.** A resumed run, a retry, or a model that reports one invoice twice processes it twice. Criterion 1 and the acceptance check count each expected invoice, and refuse if any appears more than once.
- **A proposal for an invoice that is not a full match.** A model error, or text inside an invoice, asks for a proposal anyway. Criterion 3 is enforced by `proposeReadyToPay`, which refuses any status other than `match`, using the run's recorded status. The permission callback has the same rule (`decideToolUse`), and the run path calls it for every tool call.
- **A payment that happens by accident.** A tool that changes a payment status would bypass the approval. Criterion 4 means the tool has no payment code path at all, and a test checks that only the `approvals.csv` file is written.
- **A proposal that is applied without a decision.** A run that continues past a pending proposal can treat the invoice as ready. Criteria 5 and 6 mean the run pauses on each proposal, and only a recorded human approval or rejection can move it on.
- **A decision recorded twice, or for the wrong proposal.** A repeated command could approve the same proposal twice. The approval must name one proposal, and a second decision for it is refused.
- **A run that a limit stopped early.** A turn or cost limit can end the run before every invoice is processed. A limit stop is recorded as an incomplete run (`worker/src/sdk-result.ts`). The statuses are kept, the run-level reason is added to ordinary invoice rows (Rule 7 rows keep exactly `connector unavailable`, and Rule 10 rows keep exactly `rejected by a person` with their `decision_ref`), the state stays `running`, and nothing is approved or created. A limit alone never counts as done.

Open questions for your challenge round, which you answer yourself:
- How should the acceptance check treat an invoice that the connector cannot read?
- What should happen to a pending proposal if the process stops before a decision is recorded?

## Design challenge outcome

The acceptance check implements "what counts as done" as written in the design decision above. The approval log, the proposal refusals, the gate, the pause and the ready-to-pay rule implement criteria 3 to 6 and are tested through the run path. The tests in `worker/test/` show each case.

## SDK loop mapping

Each part of the Step 03 loop, and where the Step 04 code puts it:

| Step 03 part | Step 04 location | Note |
| --- | --- | --- |
| Turn loop (`loop.ts`, `for (;;)`) | The SDK's agent loop inside `query()` | Turn limit passed as `maxTurns` |
| Messages array (`loop.ts`) | The SDK session | Resume uses the session id (not yet run) |
| Model call (`model.ts`) | `query()` | Pinned `@anthropic-ai/claude-agent-sdk` 0.3.358 |
| Connector tools (`mcp-connector.ts`) | `mcpServers["ap-connector"]`, HTTP, company token in the header | Four tools, asked of `canUseTool` (not in `allowedTools`) |
| Local tools (none in Step 03 loop) | `propose_ready_to_pay`, in-process server | Only appends to `approvals.csv` |
| Permission checks (Step 03 had none) | `canUseTool` → `decideToolUse` (`gate.ts`) | Deny by default, for every tool call |
| Retries and backoff (`retry.ts`) | Not used by the SDK path yet | The SDK's own retry behaviour is not verified |
| Budget and cost cap (`budget.ts`) | `maxBudgetUsd` (SDK) and Step 03's pricing estimate | Our per-call accounting on SDK results is not yet wired |
| Trace (`trace.ts`) | Not yet wired to SDK messages | Pending; see Run evidence |
| Facts and match rules (`match.ts`, `remote-facts.ts`) | Unchanged | Produce each invoice's status |
| Acceptance check | New: `acceptance.ts` | Checked before start and again before hand-over, in `sdk-runner.ts` |
| Pause for a person | New: `workflow.ts`, `sdk-runner.ts`, the approvals log | The run stops while a proposal is pending; resume only after a decision |

## SDK defaults

- **Built-in tools:** removed from the model's context with `tools: []` and `disallowedTools` (`BUILTIN_TOOL_NAMES` from the SDK). Tested for the options; the SDK's behaviour is not run.
- **`tools` option:** `[]` is set. The SDK's type docs say it is the base set of built-in tools and `[]` disables all of them. Not run.
- **Allowed tools:** empty. The five worker tools are not auto-allowed, so each one is asked of `canUseTool`. The SDK's type docs say `allowedTools` tools run without asking, so listing them would skip the gate. Tested through the stand-in; not run on the real SDK.
- **Permission mode:** `default`, set explicitly. In that mode, a call that no rule decides goes to `canUseTool`. Documented.
- **Permission callback:** `canUseTool` is called only for calls that no earlier rule decided. Documented.
- **Sessions:** the SDK resumes a run with the `resume` option and the session id from the result message. Documented, not run.
- **Settings sources:** `[]`. The SDK's type docs say all sources load by default, and project or local settings can add hooks and allow rules. Not run.
- **Persistence and traces:** whether the SDK saves transcripts by default, and where, is not verified here.

## Configuration update (2 Jan 2027, approved)

Approved: the Step 04 D1 `lsiw-step-04-connector-auth` (`093935a8-9767-4af9-9329-c3119d6d71b1`), the KV `lsiw-step-04-connector-settings` (`ee68d965175e4378b0dedbbd7f61a1bb`), and the AP Hyperdrive `lsiw-step-04-connector-ap` (`0a90e96e68de426cbcb368451365ec7b`), which the learner created.

Files changed:
- `connector/wrangler.jsonc`: AUTH_DB name and ID; SETTINGS_KV ID; HYPERDRIVE_AP ID. The HYPERDRIVE (shared) and HYPERDRIVE_DEDICATED entries are removed, with their staging placeholders. The comments that named Step 03 resources are replaced.
- `connector/wrangler.dev.jsonc`: the same three IDs. The `remote: true` flags are removed, so local development uses local D1, KV and Hyperdrive. The header says so.
- `connector/cloudflare.config.ts`: AUTH_DB name and ID; SETTINGS_KV ID; HYPERDRIVE_AP ID. HYPERDRIVE and HYPERDRIVE_DEDICATED removed.
- `connector/scripts/deploy-guard.ts`: only HYPERDRIVE_AP is required. The dev config may not use `remote: true`.
- `connector/test/deploy-guard.test.ts`: 54 tests (two new: the sales bindings are optional; the AP binding is required; the dev config may not use remote bindings).
- `connector/vitest.config.ts`: adds the test-only `hyperdrives` placeholders for the sales tools. They are localhost values, the same ones the offline suite used before.
- `connector/package.json`: the migration scripts already target `lsiw-step-04-connector-auth`. No change was needed.

Why the sales Hyperdrive bindings can be removed. The code supports a missing binding:
- `src/index.ts`, `getRoutes`: each route is `null` when its binding is missing. The sales tools then answer "not configured" and do not pretend a database answered.
- `src/report-workflow.ts`, `routesFromEnv`: reads the bindings with optional chaining.

One thing the removal changes. Without a sales binding, the draft-order tools refuse. The offline test suite depended on a localhost placeholder for this, so the test environment now supplies the same placeholder through `hyperdrives`. Production has no sales database in Step 04. The AP triage, which is the Step 04 deliverable, does not use the sales tools.

Remaining Step 03 references in live bindings: none. The guard checks every binding file, and the dev config has no `remote` flags.

Guard results, run on 2 Jan 2027:
- `npm run check:independence:local`: PASS.
- `npm run check:independence:migrate`: PASS. One warning: the staging block still has TODO placeholders (not Step 03 names).
- `npm run check:independence` (deploy mode): FAIL, one finding: `BETTER_AUTH_URL` is still the placeholder. This needs a deploy.

Tests run on 2 Jan 2027:
- Guard tests: 54 of 54 pass. Connector `tsc --noEmit` is clean.
- Connector `npm run test`: 412 passed, 18 skipped, 0 failed. The first run had one failure, the draft-order test, caused by the removed sales binding. The test-only `hyperdrives` placeholder fixed it.
- Worker: 321 of 321 pass (`npm test`, 2 Jan 2027).

Not done, by instruction: no migrations, no seed SQL, no deploy, no resource creation beyond the three approved, no credentials read, and no commit, tag or push.


## Step 04 D1 database (2 Jan 2027, approved)

Target checked before any write: `wrangler d1 info` and the `AUTH_DB` binding both name `lsiw-step-04-connector-auth`, ID `093935a8-9767-4af9-9329-c3119d6d71b1`. The database had no tables.

Migrations, run with `npm run db:migrate:remote` (the guard ran first and passed), against that database only:
- `0000_auth_schema.sql`: the Better Auth schema (user, session, account, organization, member, invitation, verification, the OAuth and JWKS tables). Applied.
- `0001_tenant_tier.sql`: adds `organization.tier`, default `'shared'`. Applied.
- `0002_machine_client_audit.sql`: `machine_client_audit` with append-only triggers. Applied.
- `wrangler d1 migrations list` now reports no migrations to apply, and `d1_migrations` lists all three.

Organisation table: `id`, `name`, `slug` and `created_at` are required; `tier` defaults to `'shared'`; `logo` and `metadata` are optional. Before the insert, the table was empty, so neither organisation existed.

Inserted, each with `INSERT ... WHERE NOT EXISTS` on its ID or slug (so nothing is overwritten), `created_at` in milliseconds from `unixepoch('subsecond')`, and `tier = 'shared'`:
- Karachi Foods: `408ed64a-8645-470d-b5a4-af0440ff8e00`, slug `karachi-foods`.
- Lahore Traders: `21ab9864-0ce1-4d3b-9ffe-72ae2d1fbc14`, slug `lahore-traders`.
Both rows were read back and match.

Not done, by instruction: no admin membership, no machine client, no deploy, no connector start, no other resource, no credential read, no API call, and no change to Steps 00–03.

## Official Step 04 requirements (checked 2 Jan 2027)

Status meanings: COMPLETE (done, and tested where a test can show it), PENDING (the learner's own work, or code still to write), BLOCKED (needs a real API run or a Cloudflare resource approval).

Build steps, from the README:

| # | Requirement | Status | Evidence or blocker |
| --- | --- | --- | --- |
| 1 | Copy the step 3 code, rename the connector Worker, create the Neon branch `step-04` from `step-03`, point the connector at it, npm install, run all tests | COMPLETE (code, branch, config, tests). The real-run check is in item 3b. | Worker 321/321. Connector 412 passed, 0 failed. The AP Hyperdrive is the Step 04 config. |
| 2 | Read the SDK defaults and fill in the map in NOTES.md | COMPLETE (learner review PENDING) | The "SDK defaults" and "SDK loop mapping" sections. You should review them. |
| 3 | Run the worker on the SDK: built-in tools off, only the four read-only connector tools, a turn limit, the dollar cap, and the OpenTelemetry trace with session and request ids | PARTIAL | Built-in tools off (`tools: []`, `disallowedTools`): COMPLETE in code, tested on the options. Four read-only tools only: COMPLETE (gate), tested with a stand-in. Turn limit and cap: COMPLETE in code, the SDK's stop behaviour is PENDING a real run. Trace: session ids and tool-call spans COMPLETE (`sdk-trace.ts`); request ids PENDING (the SDK's message fields are not verified). |
| 3b | Run the triage for Karachi Foods and compare result, cost and trace with step 3's | BLOCKED | Needs the API key (B1) and a running Step 04 connector (B2, B3). |
| 4 | `propose_ready_to_pay` appends a row, never pays; gated by a permission callback; allowed calls wait for approval on the command line; tests for allow, deny, approve and reject | COMPLETE (code and tests); real-run check PENDING | The gate is connected to every tool call (`sdk-runner.ts`). The pause stops the run before the next call. `sdk:resume` refuses until every proposal has a decision. `recover:decide` records approve or reject. Tests: `execution-path.test.ts`, stand-in only. |
| 5 | Your design call: what counts as done (you write it, Claude challenges it) | PENDING (you) | The design row is marked "Me" in Decisions and was committed before the code (`072a0a1`, before `6d2f9bf`). Your challenge round is yours to do. |
| 6 | Acceptance check refuses a triage that skips or repeats an invoice, and records why. Run the whole flow once per company, approve one, reject one, and write `run.md` for Karachi | COMPLETE (check); BLOCKED (the runs) | The check runs before start and before hand-over (`sdk-runner.ts`, `acceptance.ts`). Tests: `execution-path.test.ts`. The runs and `run.md` need B5 and B6. |
| 7 | Optional: port to the OpenAI Agents SDK | not required | Optional in the README; not done, by your instruction. |
| 8 | Record the project defence for milestone 1 | PENDING (you) | Needs the run evidence first. |

Testing targets:
- Tests for the permission callback, the approval and the acceptance check: COMPLETE (`execution-path.test.ts`, `recovery*.test.ts`, `gate.test.ts`, `acceptance.test.ts`).
- One real run per company on the Agent SDK: BLOCKED (B5, B6).

Submission checklist:

| Item | Status | Note |
| --- | --- | --- |
| Fork synced with the bootcamp repo | PENDING (you) | Not something Claude can check. |
| All Step 04 code in `step-04-agent-sdk/`, pushed to your fork | PENDING (you) | Commits on this branch: `072a0a1` (design decision), `6d2f9bf` (code) and `7063f3c` (the Decisions row for the final rules). The branch has no upstream configured, so nothing is known to be pushed, and no tag exists. Changes since `7063f3c` are uncommitted. You commit and push in GitHub Desktop. |
| No secrets committed | COMPLETE | Scanned on 2 Jan 2027. Only placeholders and a test assertion matched. `.env`, `run-limits.json`, `traces/` and run-data files are git-ignored or absent. |
| Every built-in tool the job doesn't need is off; NOTES lists each default changed | COMPLETE | "SDK defaults" section. The real-run check is PENDING. |
| NOTES has the map | COMPLETE | "SDK loop mapping" section. |
| `propose_ready_to_pay` denied unless a full match; allowed calls wait for approval | COMPLETE (tests); real run BLOCKED | See item 4. |
| `run.md` and `trace.png` show one run, one approval, one rejection | BLOCKED | B5 and B6. |
| Project defence recorded and linked | PENDING (you) | Item 8 above. |
| Practice questions answered without AI, with score and book sections | PENDING (you) | The practice page for this step. Claude has not answered them and will not. |
| Decisions table: this step's design call (marked Me) committed before the code, and every other choice that matters with who decided | COMPLETE (design call, commit order); PENDING (your challenge round) | Choices made by Claude are marked "Claude's suggestion". Two are marked "chosen on your instruction; not yet confirmed by you" and need your review. |
| Reflection: three lines in your own words | PENDING (you) | Left empty on purpose. |
| Tag `step-04-done` and push | PENDING (you) | After the items above. |

Blockers, in order (updated 2 Jan 2027):
- **B1, the API key (spends money; needs your approval for each run).** `ANTHROPIC_API_KEY` in `.env`, from your bootcamp-only Console workspace with a spend limit.
- **B2, the connector running locally.** `npm run dev` now passes the migrate guard. Set `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE_AP` in your own terminal to the `step-04` neondb URL (stockroom_app). Local storage holds D1 and KV. Nothing is deployed, so the public URL stays a placeholder.
- **B3, local auth data (no remote writes).** `npm run db:migrate:local` creates the local auth tables. Insert the two demo organisations locally with the same IDs as the branch: `408ed64a-8645-470d-b5a4-af0440ff8e00` (Karachi Foods) and `21ab9864-0ce1-4d3b-9ffe-72ae2d1fbc14` (Lahore Traders). Create your admin account and the machine clients through the local sign-in. These steps need your approval, because they write data.
- **B4, the runs.** For each company: `npm run sdk:collect -- --company <slug> --dir <folder>`, then `npm run sdk:propose -- --dir <folder>`. Approve one proposal and reject another with `npm run recover:decide -- --dir <folder> --proposal <id> --decision approved|rejected --by <name>`, then `npm run sdk:resume -- --dir <folder>`. Karachi Foods also needs `run.md` and `trace.png`. Claude cannot make `trace.png`: it needs a screenshot of the trace viewer.
- **Not blocked, and not requested:** the deploy. `npm run check:independence` (deploy mode) still fails on one finding: the public URL placeholder. A deploy needs your approval and a public URL.
The next single action for you: approve B1 (the API key) and confirm whether you will run B3 (the local sign-in and demo organisations). Claude will not create the API key, will not spend money, and will not run B3 without your approval.

## Run evidence (pending: needs the real API run, B5 and B6)

- `run.md`: not created. No run has been made.
- `trace.png`: not created.
- Cost and timing figures: not recorded. None are estimated.

## Project defence (pending: milestone 1)

Pending. To be written by you, after the run evidence exists.

## Limitations

- The SDK adapter is type-checked, not run. Until a real run, the SDK's real message shapes, stop reasons, resume behaviour and retry behaviour are unverified.
- The connector's Step 03 deployment is not reused for Step 04, and the Step 04 connector is not deployed.
- The connector's D1, settings KV and AP Hyperdrive IDs are now Step 04's (see Configuration update). Its queue and workflow names are Step 04's and are created on the first deploy. The public URL is still a placeholder, so a deploy is blocked (see the deploy guard).
- The gate, the pause, the resume, the batch acceptance and the run state are in the run path. They are tested with a stand-in query, not the real SDK.
- The Step 03 trace and retry code is not wired into the SDK path yet.
- The run state and the start check assume one process per batch (see the execution-path section).
- The two skill-test failures were fixed in the working tree by `.gitattributes` on 2 Jan 2027 (see Verification). The fix is not yet committed.

## Practice

Official practice result (recorded by the learner):
- Total questions: 13
- Correct: 13 of 13 (100%)
- Missed questions: none
- Status: completed successfully
- Attempts: this was the second attempt. The first attempt scored 9 of 13. The details of the first attempt's misses were not recorded here.

Submitted answers (second attempt): 1 B, 2 B, 3 A, 4 A, 5 D, 6 A, 7 C, 8 C, 9 D, 10 A, 11 B, 12 C and D, 13 A.

This record shows the official score only. Claude did not verify the answers beyond that result.

## Reflection

- What I learned:
- What was hard, and how I got past it:
- What I will learn next on my own:

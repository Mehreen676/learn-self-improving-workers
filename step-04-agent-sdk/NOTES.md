# Step 04 notes: The Same Worker on the Claude Agent SDK

Deployed connector: none (this step is not deployed)
Neon branch: `step-04`, created from `step-03` (the code does not use it yet)
Model: claude-sonnet-5-6
Route: <your route: Semester edition / Fast track / On my own>
Hours: not recorded yet

## What I built and how to run it

Built, without any Anthropic API call:
- `worker/src/approvals.ts`: the approvals log, `approvals.csv`. It is append-only: a proposal row is written by the tool, and a decision row only by a person. A proposal can be decided once. Damaged logs are refused, not guessed at.
- `worker/src/propose.ts`: `proposeReadyToPay`. It appends a pending proposal for a full match. It refuses any other status, an empty invoice number, and a second proposal for the same invoice in the same run. It has no payment function, and a test checks that.
- `worker/src/gate.ts`: the permission gate, `decideToolUse`. It is deny-by-default. It allows only the four read-only connector tools and the proposal tool, refuses any call that names a company or user, and refuses a proposal unless the invoice's triage status is a full match.
- `worker/src/acceptance.ts`: `checkAcceptance`. A triage is accepted only if every expected invoice was processed exactly once. It names any skipped, repeated or unexpected invoice.
- `worker/src/workflow.ts`: `workflowStep`. The run is paused while any proposal is undecided, and it is ready only when every proposal has a recorded decision.
- `worker/src/sdk-options.ts`: `buildSdkOptions`. It removes every built-in SDK tool, allows exactly the five tool IDs, sends the connector token only in the connector's Authorization header, and passes the gate, the turn limit and the cost cap.
- `worker/src/sdk-run.ts`: the SDK adapter. It creates the in-process `propose_ready_to_pay` tool, which takes the invoice's status from the run and never from the model, and it wraps `query`. It is type-checked against the pinned SDK, but it has not been run, because a real run needs the API key.
- `connector/` and `worker/` are copied from Step 03 with the same code. The connector Worker is renamed `lsiw-step-04-connector`, and the connector's public URL is a placeholder, because Step 04 is not deployed.

How to run the checks: from `step-04-agent-sdk/worker`, `npm run typecheck` and `npm test`. From `step-04-agent-sdk/connector`, `npm run typecheck` and `npm run check:architecture`.

Results (recorded on this machine):
- Worker typecheck: 0 errors. Worker tests: 221 passed, 0 failed (173 copied from Step 03, plus 48 new).
- Connector typecheck: 0 errors. Architecture check: passed, 6 rules.
- Connector tests: 356 passed, 18 skipped, 2 failed. The two failures are the skill tests (`test/inventory.test.ts` and `test/skills.test.ts`), which compare `skills/*/SKILL.md` byte for byte with the served text. The skill files are stored with CRLF line endings, and the served text uses LF. The same two tests failed on the Step 03 code on this machine, so this is not caused by Step 04. The fix belongs in the repository's line-ending setup (a `.gitattributes` rule for the skill files), which needs your approval before it is added.

## Decisions

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| What counts as done (1): (1) Every invoice is processed exactly once. (2) No invoice is skipped or duplicated. (3) Only a full-match invoice is eligible for `propose_ready_to_pay`. (4) The tool only appends a proposal to `approvals.csv`; it never executes payment. (5) No invoice reaches `ready to pay` without explicit human approval. (6) The workflow continues only after a human approves or rejects the proposal. | (a) A run is done when the turn, time or cost limit stops it. (b) A run is done only when an acceptance check confirms every expected invoice was processed exactly once, every proposal is gated, and no payment happens without a recorded human decision, as decided (chosen). | Me | A limit only stops a run; it does not show the run answered every invoice correctly. Stockroom must not pay on a skipped, duplicated or unapproved invoice. | A decision to allow a proposal without a human decision, or to accept a run that a limit stopped before every invoice was processed. |
| Acceptance and decision rules for a triage (1), 2 Jan 2027, final. Supersedes the earlier "What counts as done (1)" row for the final rule set. The ten rules: (1) every expected invoice is processed exactly once, with no skipped or duplicate invoice; (2) only a full match is eligible for a proposal; (3) every mismatch has a clear recorded reason; (4) invoice, purchase order and goods receipt quantities and amounts reconcile; (5) a run cost ceiling is enforced; (6) an invoice the acceptance check rejects is marked Needs a person with its reason, and other valid invoices continue; (7) an invoice the connector cannot read fails closed, marked Needs a person with reason `connector unavailable`; (8) if the process stops while a proposal is pending, it stays pending and is never automatically approved after restart; (9) no invoice becomes ready-to-pay without explicit human approval; (10) at 2 a.m., a rejected invoice stays Needs a person while other valid invoices continue. Selected additional acceptance conditions: A (mismatch reasons), B (PO/GR reconciliation), C (cost ceiling). | Assistant-presented options considered in the ChatGPT-guided challenge (not Claude's suggestions). Rejected invoice: skip; Needs a person and continue; retry; stop the entire run. Connector unavailable: Needs a person; automatically pass; skip; retry. Pending proposal after a crash: remain pending; auto-approve; delete and recreate; restart payment. 2 a.m. rejection: auto-approve; Needs a person and continue; stop the worker; ignore the rejection. | Me: the ten rules, the selection of A, B and C, and the choice among the options above. | Financial safety: missing evidence or mismatches must never result in automatic approval. Auditability: every rejection must have a recorded reason. Workflow continuity: one rejected invoice should not block other valid invoices. Accuracy: invoice, purchase order and goods receipt must reconcile. Cost control: the run must stay within its budget. Human authority: final approval remains with a human. | Reliable production evidence showing that the acceptance rules cause unacceptable delays or false rejections, while a tested alternative maintains financial safety, auditability and human approval. |
| SDK permission gate (1): deny by default; the four connector tools and the proposal tool are allowed; a company or user field refuses the call; a proposal needs a full match. | (a) Allow all connector tools and check in the tool. (b) Gate at the permission callback, deny by default, as implemented (chosen). | Claude's suggestion, accepted | The callback runs before any tool, so a refusal cannot be bypassed by a tool that forgets to check. | A verified SDK rule that makes a stronger restriction possible. |
| Approval log (1): an append-only CSV, with proposal rows written by the tool and decision rows written by a person. | (a) A database table. (b) An append-only CSV, as implemented (chosen). | Claude's suggestion, accepted | It is simple to inspect by hand, and append-only writes make a decision traceable. | A decision to move approvals into the connector's database. |
| Pause and resume (1): the run stops while a proposal is pending, and continues only once every proposal has a decision. | (a) Pause inside `canUseTool` and wait. (b) Stop the run and resume from a saved session after the decision, as implemented (chosen). | Claude's suggestion, accepted | A long human wait should not keep a process open, and the session can carry the context over. | Verified SDK behaviour for `resume` that does not match this design. |
| Proposal status source (1): the invoice's status comes from the run, never from the model's input. | (a) Use the model's status. (b) Use the run's status, as implemented (chosen). | Claude's suggestion, accepted | A model can say anything about an invoice's status. | Not specified yet |

## Design challenge

Failure cases, and how the criteria above address each one:

- **A skipped invoice.** A paged list, a stopped run, or a model that answers early leaves an invoice unprocessed. Criterion 2 and the acceptance check compare the expected invoice list with the processed list, and refuse the hand-over if any invoice is missing.
- **A duplicated invoice.** A resumed run, a retry, or a model that reports one invoice twice processes it twice. Criterion 1 and the acceptance check count each expected invoice, and refuse if any appears more than once.
- **A proposal for an invoice that is not a full match.** A model error, or text inside an invoice, asks for a proposal anyway. Criterion 3 is enforced by the permission callback, which denies the call before it runs, using the invoice's recorded status.
- **A payment that happens by accident.** A tool that changes a payment status would bypass the approval. Criterion 4 means the tool has no payment code path at all, and a test checks that only the `approvals.csv` file is written.
- **A proposal that is applied without a decision.** A run that continues past a pending proposal can treat the invoice as ready. Criteria 5 and 6 mean the run pauses on each proposal, and only a recorded human approval or rejection can move it on.
- **A decision recorded twice, or for the wrong proposal.** A repeated command could approve the same proposal twice. The approval must name one proposal, and a second decision for it is refused.
- **A run that a limit stopped early.** A turn or cost limit can end the run before every invoice is processed. The acceptance check refuses that hand-over, so a limit alone never counts as done.

Open questions for your challenge round, which you answer yourself:
- How should the acceptance check treat an invoice that the connector cannot read?
- What should happen to a pending proposal if the process stops before a decision is recorded?

## Design challenge outcome

The acceptance check implements "what counts as done" as written in the design decision above. The gate, the approval log and the workflow implement criteria 3 to 6. The tests in `worker/test/` show each case.

## SDK loop mapping

Each part of the Step 03 loop, and where the Step 04 code puts it:

| Step 03 part | Step 04 location | Note |
| --- | --- | --- |
| Turn loop (`loop.ts`, `for (;;)`) | The SDK's agent loop inside `query()` | Turn limit passed as `maxTurns` |
| Messages array (`loop.ts`) | The SDK session | Resume uses the session id (not yet run) |
| Model call (`model.ts`) | `query()` | Pinned `@anthropic-ai/claude-agent-sdk` 0.3.358 |
| Connector tools (`mcp-connector.ts`) | `mcpServers["ap-connector"]`, HTTP, company token in the header | Four tools allowed in `allowedTools` |
| Local tools (none in Step 03 loop) | `propose_ready_to_pay`, in-process server | Only appends to `approvals.csv` |
| Permission checks (Step 03 had none) | `canUseTool` → `decideToolUse` (`gate.ts`) | Deny by default |
| Retries and backoff (`retry.ts`) | Not used by the SDK path yet | The SDK's own retry behaviour is not verified |
| Budget and cost cap (`budget.ts`) | `maxBudgetUsd` (SDK) and Step 03's pricing estimate | Our per-call accounting on SDK results is not yet wired |
| Trace (`trace.ts`) | Not yet wired to SDK messages | Pending; see Run evidence |
| Facts and match rules (`match.ts`, `remote-facts.ts`) | Unchanged | Produce each invoice's status |
| Acceptance check | New: `acceptance.ts` | Runs before hand-over |
| Pause for a person | New: `workflow.ts` plus the approvals log | Stops the run while proposals are pending |

## SDK defaults

- **Built-in tools:** removed from the model's context with `disallowedTools`, using `BUILTIN_TOOL_NAMES` exported by the SDK. Tested.
- **`tools` option:** not used. The SDK documentation I read does not define its semantics, so this step does not rely on it. Unverified: whether `tools: []` would also disable every built-in tool.
- **Allowed tools:** exactly the four connector tools and `propose_ready_to_pay`, via `allowedTools`. Tested.
- **Permission mode:** `default`, set explicitly. In that mode, a call that no rule decides goes to `canUseTool`. Documented.
- **Permission callback:** `canUseTool` is called only for calls that no earlier rule decided. Documented.
- **Sessions:** the SDK resumes a run with the `resume` option and the session id from the result message. Documented, not run.
- **Settings sources:** not set. Unverified whether the SDK reads project settings or CLAUDE.md from the working directory.
- **Persistence and traces:** whether the SDK saves transcripts by default, and where, is not verified here.

## Run evidence (pending: needs the Anthropic API key)

- `run.md`: pending. It must show one run through the SDK with one approval and one rejection. Not created, because no real run has been made.
- `trace.png`: pending. Not created, for the same reason.
- Cost and timing figures: pending real runs. None are recorded here.

## Project defence (pending: milestone 1)

Pending. To be written by you, after the run evidence exists.

## Limitations

- The SDK adapter is type-checked, not run. Until a real run, the SDK's real message shapes, stop reasons, resume behaviour and retry behaviour are unverified.
- The connector's Step 03 deployment is not reused for Step 04, and the Step 04 connector is not deployed.
- The copied connector still uses the step-03 Hyperdrive and queue resource names, because Step 04 does not deploy.
- The Step 03 trace and retry code is not wired into the SDK path yet.
- The two skill-test failures described above remain until the line-ending rule is approved.

## Practice

Not yet. Practice questions come after the step is built.

## Reflection

- What I learned:
- What was hard, and how I got past it:
- What I will learn next on my own:

# Step 16: Resilience and the Production Release

Production is where every retry, timeout and partial failure from the earlier steps happens at once, and usually at month-end. In this step you make the worker survive the faults production brings, an overloaded API, rate limits, a slow database, a connector that times out, a Workflow step that crashes, by causing each one on purpose and checking from the ledger that nothing was lost, doubled or done without its approval. Then you carry the whole worker to production with an eval gate, a canary company, a fault drill and a rollback ready. This step ends the fourth milestone.

> 🏬 **Stockroom's ask:** Stockroom's first paying customers go live this month. When something breaks, and something will, the worker must slow down or stop cleanly, never lose an invoice, never pay one twice, and pick up where it left off.

> 🎓 **In a class?** This step is part of **class 13 of 20**. Open the [class 13 workspace](../docs/classes/class-13.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instructions 5 to 7, the run evidence, the practice questions and `NOTES.md`. Record defence 4 at home, then submit milestone 4. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/). What the SDK already retried, and the one move for each error class.
- [30.5 Configuration that travels](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/configuration-that-travels/). Which settings a run reads in each environment, and which one wins.
- [30.6 One change, three environments](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/one-change-three-environments/). One change carried from development through staging to production, and how to go back.
- [30.7 Claude in CI and the release pipeline](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/claude-in-ci/). The checks that must pass before a change reaches staging.
- [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/). Sorting failures, and retrying with backoff.
- [21.11 How do I read an answer that arrives in pieces?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/streaming/). Streaming, and what to do when a stream breaks.
- [23.3 Why did the session go quiet?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/reading-a-session/). Reading a session that stopped.
- [23.4 How do I change the worker so that every change is reviewed?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/resources-as-code/). Carrying a change to production.
- [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/). Three rules for actions that must not happen twice, and recovery that checks the record first.

**Official docs:**

- [Errors](https://platform.claude.com/docs/en/api/errors) and [Rate limits](https://platform.claude.com/docs/en/api/rate-limits).
- [Cloudflare Workflows](https://developers.cloudflare.com/workflows/) and [Queues dead-letter queues](https://developers.cloudflare.com/queues/configuration/dead-letter-queues/).
- [Gradual deployments](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/) on Cloudflare Workers.

## Why this step matters

Retries, idempotency keys and outboxes only prove themselves when something fails halfway. Most teams find out in production, on a customer's money. A fault drill finds out first, on test data, and turns "it should be fine" into evidence a client can read.

## Why this technology in an AI Worker: fault injection

- **What it is.** A setting that makes chosen dependencies fail on purpose (errors, slowness, timeouts, crashes) in local and test runs.
- **Why an AI Worker uses it.** A worker depends on a model API, a database, a connector, queues and Workflows, and each can fail at any step of a long job.
- **What it solves.** Retry logic nobody tested, recovery that repeats an action, and outages that turn into lost or doubled work.
- **Alternatives.** Waiting for real outages (costly), or chaos testing in production (only after the drill passes in test).

## What you will learn

- Cause each fault on purpose, and say what the worker should do for each
- Degrade gracefully: slow down, pause a company, or stop cleanly with a clear reason
- Recover by checking the case record and the ledger before acting again
- Run a fault drill and prove nothing was lost, doubled or done without approval
- Release to production with an eval gate, a canary, a drill and a rollback
- Make your own design call (what the worker does on each fault), defend it against Claude's challenge, and record who decided what

## What you will build

A `FAULTS` setting for local and test runs (`api_overload`, `rate_limited`, `db_slow`, `connector_timeout`, `step_crash`, `dispatcher_crash`) and a `fault-drill` script that runs a month-end payment run under each fault and checks, from the case record, the ledger and the outbox, that every invoice ended in exactly one known state, nothing was settled twice and nothing without its approval. A `RUNBOOK.md` that says what each fault looks like in the trace and what to do. A production release of the whole worker with the step 14 release script, extended with a drill on the canary before releasing to all.

## Key concepts

- **Fault injection**: Making failures happen on purpose, to prove the worker survives them.
- **Graceful degradation**: Doing less, clearly, when a dependency is down, rather than failing or guessing.
- **Recovery from the record**: Checking the case record and the ledger before acting again, never trusting the runtime's memory of where it was.
- **Exactly one known state**: The drill's test that every invoice ends settled, held, waiting or failed, once.
- **Runbook**: What a person on duty does when each fault happens.

## Outline

1. What breaks in production
2. Faults on purpose
3. Slow down, pause or stop
4. Recovery from the record
5. The fault drill
6. The runbook
7. The production release

## Prerequisites

- [Step 15](../step-15-files-in/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 15 code.**

```text
Copy my step-15 code into step-16-resilience-and-production/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers, the R2 bucket and the hosted resources to step 16, create a Neon branch step-16 from step-15, and point everything at it. Run all tests and the eval.
```

**2. Plan for each fault.**

```text
List every dependency of a payment run (the model API, Managed Agents sessions, Neon through Hyperdrive, the connector, the queue, the Workflow, the action layer's dispatcher, R2) and, for each, the faults it can have. For each fault, say what it would look like in a trace and in the portal, but leave what the worker should do blank: that is my design call. Wait for my approval.
```

**3. Your design call: what the worker does on each fault.** The rails: every recovery reads the case record and the ledger before acting again, and nothing is settled twice or without its approval. Yours: for each fault in the plan, whether the worker retries with backoff, slows down, pauses that company or stops with a reason, and how long it tries before it gives up. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-16: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on what the worker does on each fault in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me which fault my plan handles worst when two happen at once, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**4. Faults on purpose.**

```text
Add a FAULTS setting for local and test runs that injects: api_overload, rate_limited, db_slow, connector_timeout, step_crash and dispatcher_crash. Make each part behave as we planned, and make every recovery read the case record and the ledger before acting again. It must be impossible to turn FAULTS on in production.
```

**5. The fault drill.**

```text
Write a fault-drill script that runs a month-end payment run for one company under each fault, then checks from the case record, the ledger and the outbox that every invoice ended in exactly one known state, nothing was settled twice, and nothing was settled without its approval. Fix whatever the drill finds, and write RUNBOOK.md: what each fault looks like in the trace and the portal, and what the person on duty does.
```

**6. Release to production.**

```text
Extend my step 14 release script with a fault drill on the canary company, then release this version: eval gate, canary, drill, a week's comparison, then all companies, with rollback ready. Write eval-report.md with the drill results and run.md for one run that recovered from a fault.
```

**7. Record your project defence** for milestone 4 ([SUBMITTING.md](../SUBMITTING.md#10-defend-your-project)).

## Testing targets

- The fault drill, under each fault
- A release with an eval gate, a canary and a drill

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Thirteen scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 16` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A support app streams answers to the page and ends when `message_stop` arrives. Under heavy load, some answers stop part-way and are shown as complete; the stream had sent an `error` event saying the service was overloaded. What is the defect? *Choose one.*

- **A.** It ignores errors that arrive mid-stream; handle an error at any point, and never show it as finished.
- **B.** The page should wait for the whole answer before showing anything, so that errors are never seen.
- **C.** The output limit is too low, so raise `max_tokens`, and long answers will finish before the load rises.
- **D.** The handler should end on the first `content_block_stop`, which always arrives before any error event.

**2.** A worker streams responses that contain tool calls. Its handler parses each `input_json_delta` chunk as JSON as soon as it arrives, and often throws parse errors. What should it do? *Choose one.*

- **A.** Retry the request whenever a chunk fails to parse, until every chunk is valid JSON.
- **B.** Join the chunks of a tool call's input, and parse them only when that content block ends.
- **C.** Ask the model to send smaller tool inputs, so each chunk holds a complete object.
- **D.** Turn streaming off for every request, since tool calls can't be streamed reliably.

**3.** An app falls back to a smaller model on any error from the API. One bad request was retried on three models, and the fallback model, never run on the suite, gave wrong answers for a day. What is the correct policy? *Choose one.*

- **A.** Fall back on every error, and log which model answered so the team can review the day afterwards.
- **B.** Never fall back, and show the user an error for every failed call, so that nothing untested ever answers.
- **C.** After the SDK's retries, fall back only on overload, a server error or timeout, to a model the suite has run.
- **D.** Fall back on every error, but to the largest model available, which is the least likely of all to give wrong answers.

**4.** At 9 a.m. every weekday, a payroll worker sends a sudden burst of requests and gets 429 errors with code `ramp_limit_exceeded`, though it is under its rate limit. Which TWO responses are right? *Choose two.*

- **A.** Wait as the `retry-after` header says before trying again.
- **B.** Treat it as a spend cap, stop all calls, and ask for a higher usage tier.
- **C.** Fall back to a different model for the rest of the morning's work.
- **D.** Grow the load gradually, at most one step a minute, instead of in one sudden burst.

**5.** A team keeps one configuration file, with the model pin, for development, staging and production. A developer changes the pin to try a new model locally, and production starts using it that night. What should change? *Choose one.*

- **A.** Read the model pin from an environment variable that each developer sets on their own laptop and on the servers.
- **B.** Lock the shared file so that only the team lead can edit it, for every environment at once.
- **C.** Ask developers not to change the shared file without first telling the rest of the team about it.
- **D.** Let each run read only its own environment's configuration, pinned apart.

**6.** A prompt change passes the suite on a developer's laptop and is deployed straight to production, where it breaks a client's invoices. What release practice was missing? *Choose one.*

- **A.** A longer test on the laptop, running the whole suite three times before the change is deployed.
- **B.** A message to the client before each change, asking them to watch their invoices closely for a week after the deploy.
- **C.** Moving it through development, staging and production, with a gate at each, keeping the old version.
- **D.** A second developer's approval of the prompt diff before each deploy, with the laptop's suite result attached.

**7.** A team runs its Claude evaluation as a pull-request check, with the production API key in the workflow. Anyone can open a pull request from a fork. What is the risk, and the fix? *Choose one.*

- **A.** None, since the key is stored as an encrypted repository secret and is masked whenever it appears in the workflow's logs.
- **B.** Code from a fork could misuse the key; give pull-request checks no key, and keep the suite required.
- **C.** The risk is cost, so cap the key's spending at a low amount each month and accept the rest.
- **D.** The risk is speed, so run the check only on the main branch after each merge.

**8.** A team has written a runbook for its worker's outages. How should they find out whether it works before a real outage? *Choose one.*

- **A.** Cause faults on purpose in staging, such as overloads and timeouts, and follow the runbook to recover.
- **B.** Ask a second team to read the runbook and say whether the steps look complete and clear.
- **C.** Run the full test suite against staging, and treat a passing suite as proof the runbook works.
- **D.** Ask the model to review the runbook against its own knowledge of the platform's errors and limits.

**9.** Claude must never run `npm run pay:live`, which sends real supplier payments, in any local Code tab session on this repository, however a prompt is worded. Which control actually enforces that? *Choose one.*

- **A.** A `SessionStart` hook that prints a warning about live payments into every new session's context.
- **B.** A `PostToolUse` hook on Bash that exits with code 2 when the command matches, and logs the attempt.
- **C.** A `PreToolUse` hook in the committed `.claude/settings.json` that exits with code 2 on a match.
- **D.** A line at the top of CLAUDE.md saying payments must never be run, repeated in each step's prompt.

**10.** During an incident, a team can't tell which version of its prompt answered the failing requests, because the prompt was edited twice that day. What should every run record? *Choose one.*

- **A.** The request id of each run, so the team can ask the provider which prompt each request carried.
- **B.** The named prompt version and the pinned model id, so any answer can be traced to what produced it.
- **C.** The time of each run, so the team can work out from the deploy log which prompt was live at that moment.
- **D.** The full prompt text in every trace, so that the team can compare the text across the day's runs.

**11.** A distributor's accounting API is down for two hours. Meanwhile, the worker keeps deciding invoices using the purchase-order details it read yesterday. What should it do instead? *Choose one.*

- **A.** Stop all companies' runs until the accounting API is back, and discard the events that arrive meanwhile.
- **B.** Keep deciding invoices from yesterday's data, and mark each decision so it can be checked later.
- **C.** Retry each call to the accounting API in a tight loop until it answers, so no time is lost on recovery.
- **D.** Hold affected invoices with a clear reason, keep the events queued, and resume when the API returns.

**12.** A payment step crashed after sending the payment but before recording it. On restart, the runtime replays the step from its last checkpoint. What must happen before the payment is sent again? *Choose one.*

- **A.** Nothing, since the runtime's checkpoint knows exactly which steps finished before the crash.
- **B.** Check the case record and the ledger, and the bank by the idempotency key, for what happened.
- **C.** Wait an hour, so that any payment that was in flight has time to appear in the bank's statement.
- **D.** Ask the worker whether it remembers sending the payment before the crash, and act on its answer.

**13.** After a fault drill, a team reports: "No errors in the logs, so nothing was lost." A reviewer isn't convinced. What evidence should the drill produce? *Choose one.*

- **A.** A query showing each invoice in exactly one known state: none doubled, lost or unapproved.
- **B.** A longer log, at debug level, showing every step the worker took during the drill from start to end.
- **C.** A statement from the engineer on duty that the worker behaved as expected throughout the drill.
- **D.** A count of the faults that were injected, matched against the count of the alerts that fired.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. A.** Stream text as it arrives, and handle an error at any point in the stream. (B) hides the defect and gives up streaming, without handling the error; (C) the stream failed on overload, not on the output limit; (D) that event closes one block, not the message, and errors can come later. *Domain 2, Integration Resilience. Read:* [21.11 How do I read an answer that arrives in pieces?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/streaming/)

**2. B.** Join a tool call's input and parse it only when its block ends. (A) each chunk is a fragment, so parsing one will keep failing; (C) chunk boundaries aren't the model's to choose; (D) tool calls stream fine when the input is joined before parsing. *Domain 2, Integration Resilience. Read:* [21.11 How do I read an answer that arrives in pieces?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/streaming/)

**3. C.** Move by the error's class: never retry a bad request; fall back only on overload, a server error or a timeout, to a model the suite ran. (A) keeps sending bad requests to untested models, and reviews later; (B) throws away a safe recovery for the service's own faults; (D) a bad request fails on any model, and an untested model is still untested. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**4. A, D.** A ramp limit follows a sharp rise in load: wait as `retry-after` says, then grow the load step by step. (B) a ramp limit is about how fast load rises, not about spend; (C) the limit is on your load, so another model doesn't fix it. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**5. D.** Let each run read only the configuration written for it; set every default that loads files to empty and pin what may change. (A) makes production depend on whoever set the variable last; (B) still lets one edit change all three environments together; (C) relies on a habit instead of separating the environments. *Domain 2, Configuration and SDLC Integration. Read:* [30.5 Configuration that travels](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/configuration-that-travels/)

**6. C.** Move one change column by column, with a gate between columns and a proof in every cell; keep the old version until production has run the new one. (A) still skips staging, where production's configuration is tested; (B) moves the testing onto the client; (D) a review reads the change, but nothing runs it against production's configuration before clients see it. *Domain 2, Configuration and SDLC Integration. Read:* [30.6 One change, three environments](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/one-change-three-environments/)

**7. B.** Make the check required beside the suite, and give the pull request's checks no key. (A) a pull request's own code can use the key while the job runs; (C) limits spend but still hands a production key to strangers' code; (D) stops checking pull requests, which is what the check is for. *Domain 2, Configuration and SDLC Integration. Read:* [30.7 Claude in CI and the release pipeline](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/claude-in-ci/)

**8. A.** Faults are planned for by class; the way to know a recovery works is to cause the fault on purpose and run it. (B) reading is not recovering; gaps show up only when the steps are run; (C) a passing suite tests the code, not whether people can follow the runbook through a fault; (D) checks the text, not whether the team can recover. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**9. C.** A `PreToolUse` hook runs before the tool call, and exit code 2 blocks it with the hook's message shown to Claude; a hook is deterministic, an instruction is not. (Threads in a Claude project don't run repository hooks, so this covers local sessions.) Checked against Anthropic's docs in December 2026. (A) it warns once at the start and blocks nothing; (B) it runs after the command has already run; (D) CLAUDE.md is guidance the model reads, not enforcement. *Domain 3, Claude Code Customization and Extension. Read:* [28.5 Hooks as deterministic enforcement](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/hooks-as-deterministic-enforcement/)

**10. B.** A prompt reaches production only as a named version, and the report says which version ran. (A) the provider keeps no version name for your prompt; record it yourself; (C) reconstructs the version by guesswork when it could be recorded; (D) stores bulky text instead of a version that can be looked up. *Domain 2, Configuration and SDLC Integration. Read:* [25.1 A prompt is code: versioned, reviewed and tested](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/a-prompt-is-code/)

**11. D.** Graceful degradation: do less, clearly; hold the work with a reason and lose nothing, rather than guess or fail. (A) stops companies the outage doesn't touch, and loses events; (B) acts on stale data, which is guessing; (C) hammers a failing service and slows its recovery. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**12. B.** Recovery starts from the record, never from the runtime's memory of where it was. (A) the checkpoint was taken before the send, so it can't know the payment went; (C) waiting is a guess, and a payment may not show on a statement that day; (D) the model's memory isn't a record, and it may be gone. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**13. A.** The drill passes only if every invoice ends settled, held, waiting or failed, once, as the records show. (B) a log shows what ran, not the state each invoice ended in; (C) a statement isn't evidence; (D) alerts firing shows detection, not that nothing was lost or doubled. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-16-resilience-and-production/` and pushed to your fork
- [ ] No secrets are committed
- [ ] The fault drill passes under every fault: every invoice in exactly one known state, nothing settled twice or without approval
- [ ] `FAULTS` can't be turned on in production
- [ ] `RUNBOOK.md` covers every fault
- [ ] Tenant isolation: a fault at one company pauses only that company, and the cross-tenant suite passes
- [ ] `eval-report.md`, `run.md` and `trace.png` show a run that recovered from a fault
- [ ] **Project defence** recorded and linked in NOTES.md (milestone 4)
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-16-done` and pushed

## References

- [Errors](https://platform.claude.com/docs/en/api/errors)
- [Chapter 30. Shipping Claude Applications: Files, Surfaces and Resilience](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/)

---

← [Step 15: Invoices as Files](../step-15-files-in/) · [Roadmap](../README.md#roadmap) · [Step 17: Versioned Memory](../step-17-versioned-memory/) →

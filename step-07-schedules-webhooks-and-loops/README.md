# Step 07: Schedules, Webhooks and the Outer Loop

A worker that only runs when someone clicks a button is a tool, not a worker. In this step the AP worker starts work with nobody there: a morning triage on a schedule in each company's own time zone, and a run when a supplier's invoice arrives by webhook, checked, deduplicated and queued. An outer loop checks each run's result with code, sends specific feedback when it falls short, and stops by itself. And when a person's access ends, the portal turns the refused refresh into "sign in again", not an error. This step ends the second milestone.

> 🏬 **Stockroom's ask:** Customers expect their invoices triaged before the office opens, and new invoices picked up as they arrive. Nobody at Stockroom will be watching, so the worker must check its own work, and stop when a customer's access is gone.

> 🎓 **In a class?** This step is part of **class 6 of 20**. Open the [class 6 workspace](../docs/classes/class-06.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instructions 5 to 7, the run evidence, the practice questions and `NOTES.md`. Record defence 2 at home, then submit milestone 2. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [23.14 What happens when a person's access ends?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/when-a-refresh-is-refused/). Refresh, rotation and a refusal for good.
- [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/). Schedules in a named time zone, and webhooks that are checked, deduplicated, fetched and reconciled.
- [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/). A trigger, a check by code, specific feedback, and every way the loop stops.
- [23.18 What is still mine to design?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/designing-a-hosted-worker/). Context, harness, graph and loop design on a hosted worker.

**Official docs:**

- [Scheduled deployments](https://platform.claude.com/docs/en/managed-agents/scheduled-deployments) and [Webhooks](https://platform.claude.com/docs/en/managed-agents/webhooks) in Managed Agents.
- [Define outcomes](https://platform.claude.com/docs/en/managed-agents/define-outcomes). A checked result for a session.
- [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) and [Queues](https://developers.cloudflare.com/queues/) on Cloudflare, as in Part I.

## Why this step matters

Unattended work is where agents go wrong quietly: a webhook delivered twice becomes two runs, a schedule in UTC runs at midnight for a company in Karachi, a run that "finished" was never checked, and a run keeps going for a clerk who left last week. This step closes each of those gaps before the worker ever touches money.

## Why this technology in an AI Worker: an event inbox on Queues

- **What it is.** Cloudflare Queues, which you used for bulk imports in Part I, now as the worker's inbox: every event that should wake the worker becomes a message.
- **Why an AI Worker uses it.** Events arrive in bursts and sometimes twice. A queue lets the webhook answer at once, and lets the worker take events one at a time, deduplicated.
- **What it solves.** Lost events, duplicate runs and webhook timeouts.
- **Alternatives.** The hosted platform's own schedules and webhooks alone, a database table polled on a timer, or Workflows when one event starts a long job (step 11).

## What you will learn

- Schedule a run for each company in its own time zone
- Receive a webhook, check its signature, drop duplicates by the rule you choose, and fetch the real record before acting
- Put events on a queue with the tenant envelope, and start one session per event
- Build an outer loop: a check by code, specific feedback, and a limit on attempts
- Handle a refused refresh by stopping and asking the person to sign in again
- Make your own design call (how duplicates are caught and how often the outer loop retries), defend it against Claude's challenge, and record who decided what

## What you will build

The step 6 portal Worker gains: a cron trigger that, every 15 minutes, finds the companies whose morning has come and queues their triage; a `/webhooks/invoice` endpoint that checks a signature, drops duplicates, fetches the invoice from the connector and queues a run for that company; and a queue consumer (`ap-inbox`, with a dead-letter queue) that starts a session for each event under the tenant envelope. An outer loop checks every finished triage with code (every open invoice covered once, every mismatch has a reason) and gives the session the feedback rounds you chose before marking the run failed. A test revokes a clerk's access mid-week and shows the next run refusing and asking them to sign in again.

## Key concepts

- **Trigger**: What starts a run with nobody there: a schedule, a webhook or a timer.
- **Deduplication**: Dropping an event you have already seen (by its source id, a hash of its content, or both), because webhooks arrive more than once.
- **Fetch, don't trust**: Reading the real record from the source before acting on a webhook's body.
- **Outer loop**: Code around the worker that checks its result, gives feedback and stops.
- **Refused refresh**: A token that can't be renewed because access has ended, which must stop the work cleanly.

## Outline

1. Work that starts with nobody there
2. A schedule in each company's time zone
3. Webhooks: checked, deduplicated, fetched
4. The inbox queue and the tenant envelope
5. The outer loop: check, feedback, stop
6. When access ends
7. Reading a night of runs

## Prerequisites

- [Step 6](../step-06-identities-and-vaults/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 6 code.**

```text
Copy my step-06 code into step-07-schedules-webhooks-and-loops/, skipping README.md, NOTES.md, run.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers to lsiw-step-07-connector and lsiw-step-07-portal and the hosted resources to step 7, create a Neon branch step-07 from step-06, and point both Workers at it. Run all tests, including the session matrix.
```

**2. Plan the triggers.**

```text
From book lessons 23.15 and 23.16, plan three triggers for the AP worker: a morning triage per company in its own time zone, a webhook when a supplier invoice arrives, and a retry from the outer loop. For each, say how it is checked, how a duplicate is dropped, what goes on the queue (with the tenant envelope: orgId, the person or service identity, requestId), and what identity the run uses. Add a time_zone column for each company. Wait for my approval.
```

**3. Your design call: how duplicates are caught and how often the outer loop retries.** The rails: every webhook is checked, a duplicate never starts a second run, and the consumer re-checks the tenant envelope. Yours: what makes two events the same (the source id, a hash of the invoice, or both), where that is remembered and for how long, and how many feedback rounds the outer loop gets before it gives up. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-07: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on how duplicates are caught and how often the outer loop retries in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what my rule does when a supplier resends the same invoice with a corrected total, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**4. Build the inbox.**

```text
Add the cron trigger, the signed /webhooks/invoice endpoint (with a test signing secret in .dev.vars), and an ap-inbox queue with a dead-letter queue. The webhook drops duplicates the way my design call chose, fetches the invoice from the connector instead of trusting the body, and queues the event. The consumer re-checks the tenant envelope and starts one session per event. Add tests for a duplicate webhook, a bad signature and a webhook naming a company the sender doesn't belong to.
```

**5. The outer loop.**

```text
Add an outer loop around each triage session: a check by code that every open invoice appears exactly once and every mismatch has a reason, the number of feedback rounds from my design call, each with specific feedback to the same session, if the check fails, and a final status of passed or failed with the reason. Record each attempt in the runs table.
```

**6. When access ends.**

```text
Add a test that removes the Lahore Traders clerk from their company, then triggers their next run. The refresh must be refused, the run must stop before any tool call, the runs table must record why, and the portal must show the clerk "sign in again", not an error. Then run a night of triggers for both companies and write run.md for one webhook-started run.
```

**7. Record your project defence** for milestone 2 ([SUBMITTING.md](../SUBMITTING.md#10-defend-your-project)).

## Testing targets

- Tests for duplicates, signatures, the outer loop and a refused refresh
- The session matrix and the cross-tenant suite, still passing
- A night of scheduled and webhook-started runs

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Twelve scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 7` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A courier company's worker starts a run for every "invoice received" webhook from its accounting system. The system retries a webhook when it doesn't get a reply in five seconds, and some invoices were processed twice. What is the best fix? *Choose one.*

- **A.** Turn off the accounting system's retries, so each webhook arrives exactly once and is never repeated.
- **B.** Raise the reply timeout on the accounting system's side to thirty seconds, so it stops retrying slow replies.
- **C.** Reply at once, skip repeats by event id, fetch the invoice's current state, and make each write safe to repeat.
- **D.** Queue each webhook, process the queue once an hour, and have a person compare that hour's invoices for duplicates.

**2.** A clinic's worker accepts any POST to its webhook address as a new lab result and starts a run. A security review sends a fake result from a laptop, and the worker files it. What should the endpoint do first? *Choose one.*

- **A.** Keep the address secret, and change it each month so that only the lab system knows where to send.
- **B.** Check each webhook's signature and timestamp against the sender's secret, and reject anything that fails.
- **C.** Accept only requests whose body looks like a real lab result, with every field the system usually sends.
- **D.** Ask the worker to judge whether each result looks genuine before it files the result in the record.

**3.** A marketing agency's report worker has an outer loop: it writes a report, asks the model "is this report good?", and repeats until the model says yes. Some runs loop thirty times; others stop after one poor draft. What is missing? *Choose one.*

- **A.** A "done" that code can check, a check by code, feedback that names what failed, a round limit and a budget.
- **B.** A higher temperature on the writing step, so that each new draft differs more from the one before.
- **C.** A rubric in the review prompt listing what a good report contains, so the model's yes or no is better informed.
- **D.** A stronger model for the review step, so the answer to "is this good?" is more reliable and consistent from round to round.

**4.** A sales assistant's nightly run uses each salesperson's own sign-in. One salesperson left the company; every night since, the refresh of her token is refused, and the run retries it until it times out. What should happen? *Choose one.*

- **A.** Store her password in the vault, so the run can sign in again by itself whenever a refresh fails.
- **B.** Keep retrying each night, since a refused refresh is usually a short outage at the sign-in server that clears by the next run.
- **C.** Switch her runs to an administrator's token, so that her nightly reports keep arriving on time.
- **D.** When a refresh is refused for good, stop her schedules and ask a current member to sign in.

**5.** A worker's morning run is set for "07:00". The team in Karachi gets its report at noon, and after a daylight-saving change, a team in London gets theirs an hour late. What is the fix? *Choose one.*

- **A.** Move all runs to midnight, so differences in time zone matter less to the people reading reports.
- **B.** Ask each team to convert the schedule's hour to their own local time when they plan their day.
- **C.** Run the job every hour, and let the worker decide whether it is morning for each team.
- **D.** Give every schedule an explicit time zone, and a budget, in the schedule's own definition.

**6.** A retailer's worker updates stock only from "stock changed" webhooks. Twice this month a webhook never arrived, and the worker's view was wrong for days. What should be added? *Choose one.*

- **A.** An instruction to the worker to estimate stock levels when no webhook has arrived for a day.
- **B.** A reconcile on a timer that fetches the current state and corrects anything the webhooks missed.
- **C.** A second webhook address, so that each event is sent twice and one copy is likely to arrive.
- **D.** A longer retention period for webhook logs, so the team can find missing events afterwards.

**7.** A grant-writing worker's outer loop runs a code check on each draft and, when it fails, sends back only "Check failed, try again." The model often repeats the same mistake for all five rounds. What should change? *Choose one.*

- **A.** Lower the temperature, so each attempt is more consistent with the attempt that came before it.
- **B.** Raise the round limit to twenty, so the model has more attempts to find the fix by trial and error before the run gives up.
- **C.** Name the check that failed, where in the draft it failed, and what it expects.
- **D.** Remove the code check, and ask the model to review its own draft against the rules instead.

**8.** A team launched a hosted worker without writing down its retention, network or budget settings. Months later they find sessions kept far longer than their client contract allows. What practice would have prevented this? *Choose one.*

- **A.** Writing the design down, one row per discipline, each held in a file or a check, so no default decides.
- **B.** Asking the client to confirm which settings matter to them before every change to the worker's design goes to production.
- **C.** Keeping the hosted worker small, since a small worker has fewer settings that need decisions.
- **D.** Reading the platform's release notes every week, so any change to a default is noticed when it ships.

**9.** A nightly job marks matched invoices ready to pay. After a crash, the job was restarted, and some invoices were marked twice. Which TWO changes make a rerun safe? *Choose two.*

- **A.** Give each run a longer timeout, so the job is less likely to crash part-way through the list.
- **B.** Agree as a team never to restart the job by hand after a crash, and wait for the next night's run instead.
- **C.** Before retrying an action, ask the system whether it already happened, and act only if it hasn't.
- **D.** Give each action a stable id and pass it as the provider's idempotency key, so a repeat is carried out once.

**10.** A worker's connector issues access tokens valid for 90 days, and refresh tokens that never change. What is the better token policy? *Choose one.*

- **A.** Short-lived access tokens, and refresh tokens that rotate on every use.
- **B.** No refresh tokens at all, so each person signs in again every morning.
- **C.** Keep 90-day access tokens, and revoke them all when anyone leaves.
- **D.** One shared token per company, which an administrator renews each quarter.

**11.** A webhook handler puts each event on a queue. The consumer reads the company id from the event's body, which the sender's system wrote, and then starts a session. What should change? *Choose one.*

- **A.** Validate the company id in the body against a list of the company ids that the system knows about.
- **B.** Set the tenant envelope from the verified sender, and re-check it in the consumer before any data.
- **C.** Ask the worker, at the start of each session, to confirm which company the event belongs to.
- **D.** Encrypt the event body on the queue, so nobody can change the company id once it was received.

**12.** A webhook from a supplier portal says "invoice INV-7710 updated, amount $9,800". The worker records the new amount from the webhook body. A week later, the portal shows $8,900. What rule was missing? *Choose one.*

- **A.** Store every webhook body exactly as it arrived, so the team can compare the amounts later on.
- **B.** Ask the supplier to confirm each changed amount by email before the worker records the update.
- **C.** Treat the webhook as a notice only, and fetch the current record from the source before acting.
- **D.** Accept an amount from a webhook only when it differs from the stored amount by under ten percent.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. C.** Delivery is at least once: check each webhook, skip repeats, fetch the current state, and make results safe to receive twice. (A) a lost webhook is then never delivered, and duplicates can still arrive; (B) makes duplicates rarer, but any retry still processes the invoice twice; (D) delays the work and still relies on a person to catch duplicates. *Domain 2, Integration Resilience. Read:* [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/)

**2. B.** Check every webhook before acting on it; a payload proves nothing until its signature does. (A) a leaked address still accepts anything sent to it; (C) anyone can copy the shape of a real message; (D) leaves the trust decision to a model reading attacker-written text. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/)

**3. A.** Design the loop, not only the prompt: a trigger, a checkable "done", a check by code, specific feedback, a round limit and a budget. (B) more variety doesn't tell the loop what to fix or when to stop; (C) a rubric helps the judge, but there is still no check by code, no feedback to the writer, no round limit and no budget; (D) a stronger judge of a vague question still has no checkable definition of done. *Domain 1, Agent Pattern Diagnosis. Read:* [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/)

**4. D.** Keep access tokens short and refresh tokens rotating; when a refresh is refused for good, stop the schedules and ask for a new sign-in. (A) a worker never holds passwords, and her access has ended on purpose; (B) a refusal for good won't clear, so each night wastes a run and hides the problem; (C) lets one person's access stand in for another's after she has gone. *Domain 7, API Key and Credential Handling. Read:* [23.14 What happens when a person's access ends?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/when-a-refresh-is-refused/)

**5. D.** Give every schedule a time zone and a budget. (A) every team still gets its report at the wrong local hour; (B) moves a configuration fault onto the people the report serves; (C) spends 24 runs a day and leaves timing to the model. *Domain 2, Configuration and SDLC Integration. Read:* [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/)

**6. B.** Webhooks can be lost: reconcile on a timer against the current state. (A) replaces a missing fact with a guess; (C) doubles the duplicates and still can't recover an event that was never sent; (D) shows the gap later instead of closing it. *Domain 2, Integration Resilience. Read:* [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/)

**7. C.** Feedback must be specific: the loop tells the model what failed, where, and what was expected. (A) makes the repeated mistake more consistent, not less likely; (B) more blind attempts cost more and still don't say what to fix; (D) drops the one reliable check in the loop. *Domain 1, Agent Pattern Diagnosis. Read:* [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/)

**8. A.** A hosted platform runs what your design says, and its defaults decide whatever your design leaves out. (B) hands the team's design decisions to the client; (C) every worker has retention, network and budget, however small it is; (D) notices changes, but the original gaps were never decided at all. *Domain 1, Architecture and Runtime Selection. Read:* [23.18 What is still mine to design?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/designing-a-hosted-worker/)

**9. C, D.** Make every result safe to receive twice: a stable id with an idempotency key, or a check of the provider's state before a retry. (A) fewer crashes still leave the next one unsafe to rerun; (B) relies on people never making a mistake, and leaves the night's work undone. *Domain 2, Integration Resilience. Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**10. A.** Keep access tokens short and refresh tokens rotating. (B) safe, but it breaks the nightly runs the worker exists for; (C) a stolen token still works for up to 90 days, and refresh tokens are never replaced; (D) can't say who called, and one leak exposes the company. *Domain 7, API Key and Credential Handling. Read:* [23.14 What happens when a person's access ends?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/when-a-refresh-is-refused/)

**11. B.** The company comes from what your code verified (the signed sender), travels in the tenant envelope with the user and request id, and is re-checked before any data is touched. (A) a known id can still be the wrong company's; (C) the model can be told any company by the text it reads; (D) encryption protects the body on the queue, but doesn't make the sender's claim true. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/)

**12. C.** Fetch, don't trust: a webhook says that something changed, and the source's own record says what is true now. (A) keeping the body helps afterwards, but the wrong amount was still recorded; (B) adds days and a manual step, and an email can be forged too; (D) a threshold still records wrong amounts, just smaller ones. *Domain 2, Integration Resilience. Read:* [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-07-schedules-webhooks-and-loops/` and pushed to your fork
- [ ] No secrets are committed (the webhook signing secret is in `.dev.vars` only)
- [ ] Each company's triage runs in its own time zone, and a duplicate webhook never starts a second run
- [ ] Tenant isolation: every queue message carries the tenant envelope, the consumer re-checks it, the session matrix passes, and a webhook can't start a run for another company
- [ ] Authority at run time: a removed clerk's next run stops before any tool call, with a recorded reason
- [ ] `run.md`, `trace.png` and `portal.png` show a webhook-started run checked by the outer loop
- [ ] **Project defence** recorded and linked in NOTES.md (milestone 2)
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-07-done` and pushed

## References

- [Chapter 23. Hosted Agents](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/)
- [Lab 23](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/lab/)

---

← [Step 06: Three Identities and a Vault per Person](../step-06-identities-and-vaults/) · [Roadmap](../README.md#roadmap) · [Step 08: Golden Sets, Judges and Failure Modes](../step-08-golden-sets-and-judges/) →

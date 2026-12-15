# Step 12: The Action Layer

Until now the worker could only read and propose. In this step it gets real actions, marking an invoice ready to pay and applying a supplier credit, and every one of them goes through an action layer you build: a Worker that checks the company's policy, requires the right approval, writes an idempotency key, a ledger row and an outbox row, and only then carries the action out. Every step of every case is also written to an append-only case record, so you can always say where an invoice stands and how it got there.

> 🏬 **Stockroom's ask:** Stockroom will now be responsible for money moving. No invoice may be marked ready to pay without the approval its policy requires, no action may happen twice, and for every invoice Stockroom must be able to show who decided what, and when.

> 🎓 **In a class?** This step is part of **class 10 of 20**. Open the [class 10 workspace](../docs/classes/class-10.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instructions 5 to 7, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [28.1 An agent that reads untrusted content and can act](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/an-agent-that-reads-and-acts/). What changes when the worker that reads supplier text can also pay.
- [28.4 Least privilege for tools, data and network](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/least-privilege/). Who may propose a payment, why approving is never a scope, and how one approval pays once.
- [28.5 Hooks as deterministic enforcement](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/hooks-as-deterministic-enforcement/). A check in code that every payment must pass, and the route it can miss.
- [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/). Authorization in layers, and approvals that hand the call back.
- [23.8 Which tools may run without asking?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/permission-policies/). Why only "ask" puts a person behind the call.
- [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/). The four kinds of state, and who is the authority for each.
- [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/). The three governed records: the action layer, the case record and the knowledge record.
- [Chapter 31 reference: How does one action stay safe?](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-does-one-action-stay-safe). The lifecycle of one action through the action layer.

**Official docs:**

- [Custom tools in Managed Agents](https://platform.claude.com/docs/en/managed-agents/tools). A tool that runs in your own application, not on the platform.
- [Neon row-level security](https://neon.com/docs/guides/row-level-security). The rule under the ledger, the outbox and the approvals.
- [Durable Objects](https://developers.cloudflare.com/durable-objects/). An option for serialising actions on one case, which step 20 uses fully.

## Why this step matters

A worker that can act is only as safe as the place its actions pass through. If policy lives only in the prompt, the model can be talked out of it. If an action can be retried, a timeout can pay a supplier twice. If nothing records how a case got where it is, nobody can answer a customer's "why?". The action layer moves all three guarantees out of the model and into code you can test.

## Why this technology in an AI Worker: an action layer (DSoR)

- **What it is.** A Worker service that offers the agent governed actions as custom tools, and carries each action through a fixed lifecycle: check, approve, record, do, confirm.
- **Why an AI Worker uses it.** Every outside action must obey policy and happen exactly once, whatever the model says or however often a call is retried.
- **What it solves.** Policy bypass, double actions, missing approvals and actions nobody can trace.
- **Alternatives.** Permission policies alone (step 5, which only say whether a tool may run), or a well-secured MCP server with the same lifecycle (the book notes either works, as long as policy is enforced apart from the agent).

## What you will learn

- Build an action layer with idempotency keys, an action ledger and an outbox in Neon
- Keep each company's AP policy in the knowledge record, and check every action against it
- Record every approval as a row made by a signed-in person, never by the worker
- Keep an append-only case record of every step of every invoice
- Re-check the person's authority at the moment of each write
- Make your own design call (which actions need a person's approval), defend it against Claude's challenge, and record who decided what

## What you will build

`step-12-action-layer/actions/`, a Worker (`lsiw-step-12-actions`) offering two custom tools to the hosted worker, `mark_ready_to_pay` and `apply_supplier_credit`. Each call gets an idempotency key, is checked against the company's `ap_policies` (approval thresholds, a supplier on hold, an amount over the purchase order), waits for an `approvals` row made by the AP manager in the portal when policy requires it, and writes the action and its outbox row in one transaction. A dispatcher sends the outbox to the company's (mocked) accounting system and records its confirmation. A `case_events` table, append-only, records every step of every invoice: received, matched, held, asked, approved, acted, confirmed.

## Key concepts

- **Action layer (DSoR)**: The service every governed action passes through, outside the model.
- **Idempotency key**: A key per intended action, so a retry is recognised and done once.
- **Outbox**: A row written with the action, then delivered, so an action is never done without a record or recorded without being done.
- **Approval as a row**: A person's approval, with who, when and for what, made by that person signed in.
- **Case record (SSoR)**: The append-only history of each piece of work, the authority on where it stands.
- **Knowledge record (KSoR)**: The company's policies, the authority on what is allowed.

## Outline

1. From proposing to acting
2. The lifecycle of one action
3. Idempotency, the ledger and the outbox
4. Policy in the knowledge record
5. Approvals as rows
6. The case record
7. Authority at the moment of the write
8. The action layer as a boundary a check enforces

## Prerequisites

- [Step 11](../step-11-workflows-agents-subagents/)
- Part I step 16 (security hardening) is helpful

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 11 code.**

```text
Copy my step-11 code into step-12-action-layer/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers and hosted resources to step 12, create a Neon branch step-12 from step-11, and point everything at it. Run all tests and the eval.
```

**2. Plan the action lifecycle.**

```text
Read the Chapter 31 reference sections "What does a complete stack look like?" and "How does one action stay safe?", book lesson 31.11, and the Managed Agents custom tools docs. Plan an action layer Worker for two actions, mark_ready_to_pay and apply_supplier_credit: the lifecycle of one action, the idempotency key, the ledger, outbox and approvals tables, an ap_policies table as the knowledge record and an append-only case_events table as the case record, all with org_id and forced row-level security. Explain why policy must live here and not in the prompt. Wait for my approval.
```

**3. Your design call: which actions need a person's approval.** The rails: every governed action goes through the action layer with an idempotency key, an outbox and an approvals row, and the worker can never approve. Yours: what needs a person. Every action? Payments over a threshold you set? Every credit, however small? A second approver above some amount? Write the answer as rows in ap_policies, so each company can differ. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-12: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on which actions need a person's approval in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what stops someone splitting one large payment into several below my threshold, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**4. Build the action layer.**

```text
Build actions/ as lsiw-step-12-actions, offered to the hosted worker as custom tools. Each call: derive an idempotency key, check the company's ap_policies, create a pending action, wait for an approval row when policy requires one, re-check the person behind the run, then write the action and its outbox row in one transaction. Add a dispatcher that delivers the outbox to a mocked accounting API, records its confirmation, and is safe on retry. Remove propose_ready_to_pay. Add tests: the same action sent three times runs once, and a crash between the ledger and the dispatcher loses nothing.
```

**5. Approvals in the portal.**

```text
Add an approvals page to the portal for the AP manager role only: pending actions for their company, with the evidence from the TriageResult, and approve or reject buttons that write an approvals row as that signed-in person. The worker must have no way to write an approval. Add tests: a clerk can't approve, a manager can't approve for another company, an action over the threshold never runs without an approval, and a manager demoted after approving is refused at the moment of the write.
```

**6. The case record.**

```text
Add the append-only case_events table and write an event at every step of every invoice, from the Workflow, the agent's tools, the action layer and the portal. Add a case page in the portal that shows one invoice's full history. Make updates and deletes on case_events impossible for the connector role. Then run a payment run, approve one action and reject one, and write eval-report.md and run.md for the approved one.
```

**7. Make the action layer a boundary a check enforces.** First add the action layer's boundaries to your `ARCHITECTURE.md` yourself, in plain words.

```text
Read the rules I added to my ARCHITECTURE.md. Don't add rules yourself: compare mine with this list and tell me what I missed, then I'll decide. The list: only actions/ writes ledger, outbox or approvals rows; only the dispatcher calls the accounting API; no file outside actions/ imports its database or accounting client; nothing the worker can call writes an approvals row; case_events is only ever inserted into. I decide each rule. Then write scripts/check-architecture.sh, which searches the source for each rule a search can check and fails, naming the rule, file and line, when it finds the thing outside the files the rule allows. It must fail, not pass, if a folder is missing or a search fails, and its top comment must say what it cannot catch. Run it in CI with the tests. Then, on purpose, add a direct call to the accounting API in one of the worker's tools without committing it, run the check to show it fails, and undo that edit.
```

Coding agents will write most of the changes to this worker from here on, and a policy check inside the action layer protects only the calls that go through it. The architecture check protects the route around it: it blocks any change that lets money move without passing the action layer. Write the failure it printed in `NOTES.md`. `ARCHITECTURE.md` and the check are yours: an agent may propose a change to a rule, but never change a rule and the code it governs in one commit.

## Testing targets

- Idempotency: the same action sent three times runs once
- Approvals: role, company, threshold and demotion tests
- The case record: every step of a payment run recorded, and no update or delete possible

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Twelve scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 12` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A purchasing worker's action service checks an `approvals` table before releasing a payment. The worker's own service account can insert rows into that table. What is the weakness, and the fix? *Choose one.*

- **A.** Approvals last too long; make each one valid for an hour, so a stale approval can't release a payment.
- **B.** The worker could approve itself; make approval a row only a signed-in person can write.
- **C.** The rows lack timestamps; add a time column so that every approval can be audited afterwards.
- **D.** None, since the service account is used only by the worker and nobody else can reach its credentials.

**2.** An action service calls a bank's API to send a supplier payment. The call times out, and nobody knows whether the payment went. The service's retry logic sends the request again. What should it do instead? *Choose one.*

- **A.** Mark the payment as sent, since most timeouts happen after the bank has already accepted a request.
- **B.** Mark the payment as failed, and let the next day's run send it again with the other unpaid invoices.
- **C.** Retry at once with backoff, since a timeout is a service-side fault and retrying is the documented response to one of those.
- **D.** Ask the bank whether the payment happened before any retry, and if that can't be confirmed, ask a person.

**3.** An action layer sends a payment, then writes the result to the case record in a separate call. Once, the payment went through but the case-record write failed, and the two records disagreed for a week. What design prevents this? *Choose one.*

- **A.** Write each step to a durable ledger before the next, and check every open entry before a new action.
- **B.** Write the case record first and the payment second, so the record is always ahead of the bank.
- **C.** Run both calls inside one database transaction, so that they both succeed or both fail together.
- **D.** Retry the case-record write until it succeeds, and alert someone after ten failed attempts.

**4.** A team writes an Agent SDK `PreToolUse` hook that must block any payment over $10,000. The hook matches tools named `pay`, but the tool's full name is `mcp__actions__mark_ready_to_pay`, and large payments still run. What does the rule miss? *Choose one.*

- **A.** Rename the tool to `pay`, so that the existing hook matches it without being changed at all.
- **B.** Move the check into the system prompt, where it applies to every tool whatever its name is.
- **C.** Name the tool in full in the hook's matcher, and deny the call there when the amount is over $10,000.
- **D.** Add a second hook that matches every tool, and let it decide from the arguments when a call looks like a payment.

**5.** A team's only guard against unapproved payments is a hook in its Agent SDK worker. A new portal button lets staff ask for payments through another route, and an unapproved payment goes out. Where should the check live? *Choose one.*

- **A.** In the worker's instructions, so the model refuses any payment request that it hasn't been told about by an approver.
- **B.** In the action service, which every route passes, with route guards as earlier layers.
- **C.** In the hook only, with a rule that staff must never use the portal button for payments.
- **D.** In a second hook, added to the portal's code, that copies the first hook's logic exactly.

**6.** A worker must be able to propose that an invoice be marked ready to pay, but over $2,500 a manager must approve. How should the tool behave above that amount? *Choose one.*

- **A.** Return an error telling the worker to stop working on the invoice until a manager contacts it directly.
- **B.** Ask the worker to confirm twice that it is sure, then carry out the action as requested.
- **C.** Record the proposal and a pending approval, return its id to the worker, and act only after approval.
- **D.** Carry out the action at once, and send the manager a message so they can reverse it if they disagree.

**7.** A worker's memory has a note: "Sunrise Packaging is paid on Net 45." The company's current vendor-terms policy says Net 15. Which source should the worker follow, and what happens to the note? *Choose one.*

- **A.** The worker should ask the supplier which terms apply, and follow the supplier's answer.
- **B.** Whichever is newer wins, so the worker should compare the two documents' dates each run.
- **C.** The note wins, since it records what the worker learned from real runs with this supplier.
- **D.** The policy wins; the note is wrong even if it seldom matters, and it is corrected or removed.

**8.** An AP worker's action layer uses one administrator key for the accounting system. Which TWO changes follow least privilege? *Choose two.*

- **A.** Only the dispatcher holds the accounting credential; no tool the model calls ever sees it.
- **B.** Give the model a read-write key, so that it can correct small accounting errors itself.
- **C.** The dispatcher's credential can mark invoices ready and record payments, and nothing else.
- **D.** Share one admin key between the action layer and the reporting tools, so it is rotated once.

**9.** An action service inserts a ledger row, then calls the accounting API in the same function. A crash between the two left rows saying "sent" for actions never sent. What is the better design? *Choose one.*

- **A.** Write the action to an outbox with the ledger row, then let a dispatcher send it with its idempotency key.
- **B.** Wrap the function in a retry loop, so a crash simply runs the whole function again from the start.
- **C.** Write the ledger row only at the end of the day, once all the day's actions have been confirmed.
- **D.** Call the accounting API first, then write the ledger row, so that the row only ever exists once the call has worked.

**10.** To keep the case record tidy, a developer's code updates each case's row in place as the work moves on. An auditor asks how a case reached its current state, and nobody can say. What should the case record be? *Choose one.*

- **A.** A row per case, plus the worker's full transcripts, which explain every change it made to the rows and why.
- **B.** A daily snapshot of every case, kept for a year, so changes can be compared day by day.
- **C.** A single row per case, with a free-text history field that the worker updates as it works.
- **D.** Append-only: each step a new entry, and each correction a new entry pointing back.

**11.** A manager approved a $14,000 payment on Monday and was removed from the company's approvers on Tuesday. On Wednesday the action layer releases the payment, citing Monday's approval. What should it have done? *Choose one.*

- **A.** Released it, since the approval was valid when it was given and the approval row was made correctly.
- **B.** Re-checked the approver's current role at the moment of the write, and held it for a new approval.
- **C.** Asked the worker whether the approval still looked right, given what it knew about the company.
- **D.** Released it and emailed the removed manager, so that they can object within a day if it was wrong.

**12.** A developer adds a new tool that calls the accounting API directly from the worker's code, skipping the action layer, "just for credit notes". How should the team stop this kind of change? *Choose one.*

- **A.** A line in the contributing guide asking developers to send every write through the action layer.
- **B.** A prompt rule telling the worker to use only action-layer tools when it changes anything in accounting.
- **C.** A monthly audit in which a person reads all new tools and removes any that skip the action layer.
- **D.** A check in CI that fails any code outside the action layer that imports the accounting API client.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. B.** Make each approval a row that no token the worker holds can write; a person approves as themselves. (A) the worker can still write a fresh approval for itself whenever it needs one; (C) an audit trail of self-approvals is still self-approval; (D) the worker is exactly who must not be able to approve its own payments. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [28.4 Least privilege for tools, data and network](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/least-privilege/)

**2. D.** An action with an unclear outcome is reconciled with the outside system first; one that can't be confirmed goes to a person. (A) assumes success the record can't support, and may leave a supplier unpaid; (B) assumes a failure that may not have happened, and may pay twice tomorrow; (C) a blind retry of an action with an unknown outcome may pay twice. *Domain 2, Integration Resilience. Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**3. A.** An outside action and a record update can't share one transaction, so each step is written to a durable ledger first. (B) the record then claims payments that may never happen; (C) a bank call can't join your database's transaction; (D) still leaves no durable trace if the process dies between the two. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [Chapter 31 reference: self-improving AI workers, in detail](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-does-one-action-stay-safe)

**4. C.** Put a required action and a deny in one `PreToolUse` callback, in that order, naming the tool in full. (A) fixes this name while leaving the rule fragile for the next tool; (B) an instruction is advice, and the model can be argued out of it; (D) guessing which calls are payments is the gap that let these through. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [28.5 Hooks as deterministic enforcement](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/hooks-as-deterministic-enforcement/)

**5. B.** A hook decides on its own route; the check that must hold everywhere goes where every route passes. (A) the portal route doesn't pass through the model at all; (C) relies on people avoiding a route instead of guarding it; (D) every new route needs another copy, and one will be missed. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [28.7 Guardrails in Claude Code settings, the Agent SDK and Managed Agents](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/guardrails-in-each-place/)

**6. C.** A governed action goes through prepare and authorize before it executes; the tool records the proposal and waits for the approval row. (A) drops the proposal, so the manager has nothing to approve; (B) the worker confirming itself is not a manager's approval; (D) moves money before the approval the policy requires. *Domain 8, Tool Design and Response Shaping. Read:* [Chapter 31 reference: self-improving AI workers, in detail](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-does-one-action-stay-safe)

**7. D.** Memory never overrides policy: active policy and permissions sit at the top of the order of authority. (A) the company's policy, not a supplier, sets its payment terms; (B) the order of authority doesn't depend on dates; (C) memory never overrides active policy. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/)

**8. A, C.** Give each part the fewest scopes it needs, and keep keys where no tool returns them. (B) hands the model the power the action layer exists to govern; (D) one key with every scope, in two places, widens what a leak can do. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [28.4 Least privilege for tools, data and network](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/least-privilege/)

**9. A.** Record the intent durably first, then deliver it once: an outbox and a dispatcher with an idempotency key. (B) may send the action twice, or log it twice, with no record of which; (C) leaves a whole day of actions unrecorded if anything fails; (D) a crash then leaves a sent action with no record at all. *Domain 2, Integration Resilience. Read:* [Chapter 31 reference: self-improving AI workers, in detail](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-does-one-action-stay-safe)

**10. D.** The case record is append-only: where each piece of work stands, and how it got there. (A) transcripts say what the model said, not what changed and who changed it; (B) misses every step between snapshots; (C) the worker can rewrite its own history in that field. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/)

**11. B.** Authority is checked at the moment of each write, not when the work began; if the right is gone, the action stops with a recorded reason. (A) is the stale-authority mistake this step tests; (C) the model's view isn't the authority on who may approve; (D) the manager no longer has the authority, and the money would already have moved. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [Chapter 31 reference: self-improving AI workers, in detail](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-does-one-action-stay-safe)

**12. D.** A boundary holds only if something deterministic enforces it, so the build fails on any change that crosses it. (A) a guide is read once and forgotten, and a coding agent may never read it; (B) the prompt governs the model, not the developer's code; (C) a monthly audit finds the bypass after it has run in production. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [28.5 Hooks as deterministic enforcement](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/hooks-as-deterministic-enforcement/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-12-action-layer/` and pushed to your fork
- [ ] No secrets are committed
- [ ] Every governed action goes through the action layer, with an idempotency key, a ledger row and an outbox row
- [ ] An action that policy requires approval for never runs without an approvals row made by a signed-in manager
- [ ] The case record holds every step of every invoice and can't be changed
- [ ] `ARCHITECTURE.md` makes the action layer a boundary, the architecture check runs in CI, and `NOTES.md` shows the failure it printed for your deliberate call around it
- [ ] Tenant isolation: actions, approvals, outbox rows and case events are per company under forced row-level security, and a manager can't approve for another company
- [ ] Authority at run time: a demoted manager's approval is refused at the moment of the write
- [ ] `eval-report.md`, `run.md`, `trace.png` and `portal.png` show one approved action and its case history
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-12-done` and pushed

## References

- [Chapter 31 reference](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/)
- [Chapter 28. Guardrails and Agent Security](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/)

---

← [Step 11: Workflows, Agents and Subagents](../step-11-workflows-agents-subagents/) · [Roadmap](../README.md#roadmap) · [Step 13: Guardrails and Prompt Injection](../step-13-guardrails-and-injection/) →

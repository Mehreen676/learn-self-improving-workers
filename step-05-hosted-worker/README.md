# Step 05: A Hosted Worker on Claude Managed Agents

The worker leaves your laptop. In this step you move the AP worker to Claude Managed Agents, where Anthropic runs the loop, the tools and a sandbox for each session, and you keep everything that is still yours: what the agent is, where its sandbox may reach, which tools run without asking, and how much a run may spend. You keep the agent and its environment as reviewed files, applied with a plan and a lock file, so no change reaches the worker without going through git.

> 🏬 **Stockroom's ask:** Stockroom can't run its customers' work on an engineer's laptop. Host the worker, cap every run at a few cents, and make every change to it something a reviewer can read in a pull request.

> 🎓 **In a class?** This step is part of **class 4 of 20**. Open the [class 4 workspace](../docs/classes/class-04.md) for the day's plan and prompts. In class: instructions 1 to 5. At home: instruction 6, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [23.1 What moves when the worker leaves my laptop?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-worker-leaves-the-laptop/). What moves, and what stays yours.
- [23.2 What is a hosted worker made of?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/four-resources/). The agent, the environment, the session and its events.
- [23.3 Why did the session go quiet?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/reading-a-session/). Reading a session's stop reasons from its events.
- [23.4 How do I change the worker so that every change is reviewed?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/resources-as-code/). Resources as files, applied with a plan and a lock file.
- [23.5 What stops a run from spending too much?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-budget-on-every-run/). A dollar cap on every session.
- [23.7 Where can the worker send data?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-sandbox-and-its-network/). A sandbox with a network allow list, where every host is a whole open door.
- [23.8 Which tools may run without asking?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/permission-policies/). Allow, ask and decide, per tool.

**Optional viewing** (Anthropic describing its own product, so read its claims as Anthropic's):

- [Claude Managed Agents and the evolution of agentic surfaces](https://www.youtube.com/watch?v=K0X9QDRkIdg) (Gagan Bhat and Isabella Kai He of Anthropic, AI Engineer, 31 minutes), with the write-up [Scaling Managed Agents: decoupling the brain from the hands](https://www.anthropic.com/engineering/managed-agents). Why Anthropic moved from the Messages API and the Agent SDK to a hosted runtime, the agent, environment and session from 23.2, and the session's events from 23.3. It also shows features this step doesn't use (memory, outcomes, scheduled agents); build what the step asks.
- [Claude Managed Agents on Cloudflare Sandboxes](https://blog.cloudflare.com/claude-managed-agents/) (Cloudflare blog, May 2026). The same brain-and-hands split with the hands on Cloudflare: each session's tools run in a Cloudflare sandbox, with outbound traffic through proxies or Workers that can add credentials and allow only certain endpoints. Useful when a client wants execution on their own cloud account. Optional; this step uses Managed Agents' own environment. Read it as Cloudflare's description of its product.

**Official docs:**

- [Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview) and [quickstart](https://platform.claude.com/docs/en/managed-agents/quickstart).
- [Agent setup](https://platform.claude.com/docs/en/managed-agents/agent-setup), [Environments](https://platform.claude.com/docs/en/managed-agents/environments) and [Sessions](https://platform.claude.com/docs/en/managed-agents/sessions).
- [Budgets](https://platform.claude.com/docs/en/managed-agents/budgets) and [Permission policies](https://platform.claude.com/docs/en/managed-agents/permission-policies).
- [MCP connector in Managed Agents](https://platform.claude.com/docs/en/managed-agents/mcp-connector) and [Events and streaming](https://platform.claude.com/docs/en/managed-agents/events-and-streaming).

## Why this step matters

A hosted runtime takes the loop off your hands, but not the responsibility. Every host on the sandbox's allow list is a door data can leave by, every tool on "allow" runs with nobody watching, and every change made in a console instead of a reviewed file is a change nobody approved.

## Why this technology in an AI Worker: Claude Managed Agents

- **What it is.** Anthropic's hosted agent service: you define an agent and an environment, and start sessions, each with its own sandbox, while Anthropic runs the loop.
- **Why an AI Worker uses it.** A worker that serves many companies around the clock needs a runtime that scales, isolates each session and keeps an event log, without you running servers for the loop.
- **What it solves.** Hosting, isolation per session, budgets, permission policies and a readable record of every session.
- **Alternatives.** Self-hosting the Agent SDK (step 4) in your own runtime, OpenAI's Agents API, or an open-source runtime (book lesson 23.17 compares them).

## What you will learn

- Define the agent and its environment as files, and apply them with a plan and a lock file
- Give the hosted agent your connector, the skill it needs and nothing else
- Set a dollar budget on every session and a network allow list on the sandbox
- Set a permission policy for each tool
- Read a session's events and say why it stopped
- Make your own design call (what the hosted worker may do alone), defend it against Claude's challenge, and record who decided what

## What you will build

`step-05-hosted-worker/agent/` holds the AP worker as files: `agent.yaml` (model, instructions and tools), `environment.yaml` (the sandbox, with a network allow list of exactly one host, your connector), `policies.yaml` (allow, ask or deny for each tool, as you decide; at least, `propose_ready_to_pay` is never allowed without a person) and a lock file. A small `apply` script shows a plan and refuses to apply a change made outside the files. A `start-session` script starts a session for one company with a budget you set from your step 4 costs, streams its events, and writes the run record. The connector is copied and renamed `lsiw-step-05-connector`.

## Key concepts

- **Agent, environment, session, events**: The four resources of a hosted worker: made once and shared, or one per run.
- **Resources as code**: The agent and its environment kept as files, so every change is reviewed and applied the same way.
- **Session budget**: A dollar cap checked between model calls.
- **Network allow list**: The only hosts a session's sandbox may reach.
- **Permission policy**: Whether each tool is allowed, needs a person, or is decided by your code.

## Outline

1. What moves, and what stays yours
2. The four resources
3. The agent and its environment as files
4. Plan, apply and the lock file
5. One open door
6. A budget on every session
7. Reading a session

## Prerequisites

- [Step 4](../step-04-agent-sdk/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 4 code.**

```text
Copy my step-04 code into step-05-hosted-worker/, skipping README.md, NOTES.md, run.md, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the connector Worker to lsiw-step-05-connector, create a Neon branch step-05 from step-04 and point the connector at it. Keep the step 4 worker in worker/ for comparison, and create an empty agent/ folder.
```

**2. Your design call: what the hosted worker may do alone.** The rails: your connector is its only MCP server, its network allow list holds only your connector's host, every session has a budget, and propose_ready_to_pay never runs without a person. Yours: for each tool, allow, ask or deny, and the size of a session's budget, worked out from your step 4 costs. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-05: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on what the hosted worker may do alone in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me why each tool I set to allow shouldn't be ask instead, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**3. Plan the hosted worker.**

```text
Read the Managed Agents overview, agent setup, environments, sessions, budgets and permission policies docs, and book lessons 23.2 and 23.4. Explain the four resources and which are shared or per run. Then plan agent.yaml, environment.yaml and policies.yaml for my AP worker: my connector as its only MCP server, a network allow list of my connector's host only, the permission for each tool from my design call. Name every resource with the step number. Wait for my approval.
```

**4. Resources as code.**

```text
Write the files and an apply script that prints a plan of what would change, applies it only when I confirm, records the resource ids and versions in a lock file, and refuses if the live resources differ from the lock file (a change made outside the files). Show me the plan before you apply anything.
```

**5. A session with a budget.**

```text
Write start-session: it takes a company, gets the worker's service token for that company, starts a session with the budget from my design call, streams its events into my OpenTelemetry trace, and writes run.md from the events: trigger, company, tools called, the stop reason, cost and ids. Run it for Karachi Foods. Then run it once with a budget too small to finish, and explain from the events alone why the session stopped.
```

**6. Prove the open door.**

```text
Add a test session that asks the worker to fetch a page from a host not on the allow list, and show from the events that the sandbox refused it. Then explain in NOTES.md why every host I add to the allow list is a whole open door, using book lesson 23.7.
```

## Testing targets

- The apply script's plan and its refusal of out-of-band changes
- One finished session, one stopped by its budget, one refused by the allow list

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Thirteen scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 5` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A small insurer wants its claims worker to run unattended for an hour at a time, in a sandbox, keeping its history if the office's connection drops, without the team running servers of its own. Its tools are all reachable over the internet. Which runtime fits best? *Choose one.*

- **A.** A hand-written loop inside a serverless function, since every model call finishes within a few seconds and the function scales by itself.
- **B.** The Agent SDK on a developer's laptop, started by a scheduled task on that laptop each morning.
- **C.** A managed, sandboxed agent runtime, with the agent, environment and each session kept as reviewed files.
- **D.** A container the team runs on a rented virtual machine, with the Agent SDK inside and its disk kept between runs.

**2.** A developer sets up a hosted worker and, to save time, writes the operations manager's API token into the agent definition's instructions and the runtime environment's variables. What is wrong with this, and what should change? *Choose one.*

- **A.** The token is fine, but the environment variables should be encrypted at rest by the platform.
- **B.** Nothing is wrong if the agent definition is private, since only the team can open it in the console.
- **C.** The token should move into the system prompt only, where the model can read it when it needs to call a tool.
- **D.** Secrets and people belong in neither; each session names the person's vault, which keeps the token.

**3.** A portal shows a hosted session's events as they stream. The stream went silent for ten minutes, and the portal marked the task "done". The next morning, the work turned out to be half finished. What should the portal do? *Choose one.*

- **A.** Ask the model to send a "still working" message every minute, so silence always means it has finished.
- **B.** Never treat quiet as finished: read the stop reason, and re-read the history when the stream drops.
- **C.** Mark a session done after five quiet minutes instead of ten, so that people see the result sooner.
- **D.** Restart the session from the beginning whenever the stream drops, so the work is always done in full, however long the silence.

**4.** Two developers change a hosted worker's instructions and tools directly in the console. A week later nobody can say which change made the worker stop citing invoice lines, or undo it. Which practice prevents this? *Choose one.*

- **A.** Keep every resource as a file in the repository, show a plan before every apply, and commit the lock file.
- **B.** Take a screenshot of the console after each change, and keep the screenshots in a shared folder.
- **C.** Allow only one developer to edit the console, so there is never more than one person's change in play at any one time.
- **D.** Export the agent's configuration from the console each night into the repository, so every change is in git.

**5.** A hosted research worker sometimes spends $30 on one session, and once a month's bill doubled. Which TWO limits should the team set? *Choose two.*

- **A.** A rule that the portal shows each session's cost to the person after it finishes.
- **B.** A monthly spending limit on the workspace the worker's key belongs to.
- **C.** A budget on every session, set from the worker's contract and checked by CI.
- **D.** A line in the instructions asking the worker to keep each session under $2 of spend.

**6.** A hosted worker's environment allows outbound traffic to any host, because its first version fetched public exchange rates. It now reads clients' contracts. What should change? *Choose one.*

- **A.** Block only the hosts on a public list of known malicious domains, and allow the rest as before.
- **B.** Tell the worker in its instructions to send data only to the exchange-rate site and nowhere else.
- **C.** Keep open access, and log every outbound request so that the team can spot unknown hosts after the fact.
- **D.** Start the host allow list empty, add only hosts trusted with every operation, and turn off unneeded tools.

**7.** A team adds a new connector tool, `export_customer_list`, to a hosted worker that runs at night. To avoid waking anyone, they set its permission policy so the platform judges each call itself. What is the risk, and the better policy? *Choose one.*

- **A.** A platform's judgment replaces the person who must own the export; keep the tool on "ask", or off, until reviewed.
- **B.** The risk is cost, so set the policy to "allow" instead, which runs the tool faster with no judgment step at all.
- **C.** There is no risk, since the platform blocks clearly harmful calls; the policy can stay as it is.
- **D.** The risk is noise, so keep the platform's judgment but log each export for a weekly review.

**8.** A team moves a plugin to a hosted runtime. The plugin has two skills, a connector, and a hook that blocks any write to a closed accounting period. The hosted runtime runs skills and connectors but not that hook. What should the team do with the hook's check? *Choose one.*

- **A.** Move it into a permission policy or into the connector itself, where it holds on every route.
- **B.** Keep it in the plugin unchanged, since a hook that doesn't run still documents the rule for reviewers.
- **C.** Drop it, since the hosted runtime's sandbox already keeps the worker away from closed periods.
- **D.** Rewrite it as a sentence in one of the skills, so the worker reads the rule whenever the skill loads.

**9.** A teammate is tired of approving every command while Claude sets up the hosted agent's resources in a local Code tab session, and wants Bypass permissions. The session runs on their everyday laptop, which holds their Neon and Stripe keys. What do you advise? *Choose one.*

- **A.** Use Bypass permissions in a cloud session instead, where it is safe because nothing runs locally.
- **B.** Use Bypass permissions, with a CLAUDE.md rule telling Claude never to open credential files.
- **C.** Use Bypass permissions for this one session only, since the mode resets once the session ends.
- **D.** Use Accept edits or Auto instead, and keep Bypass permissions for an isolated container or VM.

**10.** A hosted AP worker must mark invoices ready to pay through the company's own action service, which checks approvals and keeps a ledger. Where should that tool run? *Choose one.*

- **A.** As a script inside the worker's sandbox, holding the accounting system's key so it can call the system directly.
- **B.** As a built-in tool of the platform, configured with the accounting system's address and key.
- **C.** As a custom tool the team's application carries out, so every call passes the action service.
- **D.** As a skill whose instructions tell the worker to check approvals before marking invoices ready.

**11.** A team moves its worker from an SDK on a laptop to a hosted runtime. They plan to drop their approval checks and evals, "because the platform runs it now". What stays theirs? *Choose one.*

- **A.** Nothing that matters for safety, since the platform's sandbox now limits whatever the worker does.
- **B.** The decisions: whom each run acts for, its tools, what needs approval, and checking the work.
- **C.** Only the prompt, since the platform takes over tools, permissions, budgets and the record of work.
- **D.** Only the instructions and the budget, since the platform enforces permissions and checks results.

**12.** A team keeps its hosted agent's definition in a file, but each developer applies changes from their own laptop without seeing what will change. One apply quietly removed a tool. What practice prevents this? *Choose one.*

- **A.** Let only the team lead apply changes, from the console, after reading the file in the repository.
- **B.** Apply every change twice, once in the morning and once at night, so a bad change is quickly undone.
- **C.** Copy the definition into the console by hand, field by field, so each value is checked as it is typed.
- **D.** Plan first to preview the difference, review it, then apply from CI and commit the updated lock file.

**13.** A developer's code creates a new agent and a new environment for every invoice it processes, then starts a session. The platform's list of agents now runs to thousands. What is the right shape? *Choose one.*

- **A.** One agent, environment and session per company, kept open all month so that it can hold every invoice.
- **B.** A new agent per invoice, but one shared environment, since the environment is the costly part to make.
- **C.** One agent and one environment, made once and shared by every run, with a new session for each run of work.
- **D.** One session for all companies, with each invoice sent as a new message so the history stays complete.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. C.** Choose where a worker runs from what its work needs: here a sandbox, durable sessions and no servers to run point to a managed runtime. (A) an hour-long run doesn't fit a short-lived function, and the team keeps every limit by hand; (B) ties hour-long runs to one laptop that may sleep, with no sandbox and no durable history; (D) works, but it is a server the team must run, patch and watch, which the insurer wants to avoid. *Domain 1, Architecture and Runtime Selection. Read:* [23.17 Which extras are worth their cost, and where should the worker run?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/patterns-and-when-to-host-it-yourself/)

**2. D.** Keep secrets and people out of the agent definition and the environment; put the person, the vault and the budget on the session. (A) still shares one person's token with every session of every user; (B) every session of that agent then carries one person's secret, whoever it runs for; (C) puts a secret in front of the model, where it can be repeated or leaked. *Domain 2, Application Boundary and Surface Behavior. Read:* [23.2 What is a hosted worker made of?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/four-resources/)

**3. B.** A session's state comes from its stop reason and its history, not from a quiet stream. (A) makes completion depend on the model remembering to speak; (C) still guesses completion from silence, just sooner; (D) may repeat actions already taken, and ignores what the history says. *Domain 4, Failure-Mode Diagnosis. Read:* [23.3 Why did the session go quiet?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/reading-a-session/)

**4. A.** Resources as code: every change is a reviewed file with a plan and a lock file, never a web-form edit. (B) records what it looked like, not what changed, and can't be applied again; (C) still leaves changes unreviewed and with no history to compare or roll back; (D) records changes after they happen, unreviewed and with no plan; git holds a copy, not the source. *Domain 2, Configuration and SDLC Integration. Read:* [23.4 How do I change the worker so that every change is reviewed?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/resources-as-code/)

**5. B, C.** Put a budget on every session and bound the month with a workspace limit; expect the last call to cross the session budget. (A) shows the cost after it is spent, without capping it; (D) an instruction is not a limit; the model can't see or stop its own spend. *Domain 5, Cost Diagnosis and Optimization. Read:* [23.5 What stops a run from spending too much?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-budget-on-every-run/)

**6. D.** Every host allow list starts empty; a sandbox that can reach anywhere can send data anywhere. (A) any unlisted host can still receive the contracts; (B) an instruction can be overridden by text inside a contract; (C) logging shows a leak after it happens instead of preventing it. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.7 Where can the worker send data?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-sandbox-and-its-network/)

**7. A.** Ask by default, allow only tools you reviewed, and never let the platform's judgment stand in for a person who must own the action. (B) runs an unreviewed export with nobody asked at all; (C) an export to the wrong place can look routine; a judgment is not an owner; (D) a weekly review finds a bad export days after the data has left. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.8 Which tools may run without asking?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/permission-policies/)

**8. A.** Reuse skills and connectors unchanged, and move every check a hook or settings file made into a policy or the connector. (B) a hook that never runs enforces nothing; (C) the sandbox limits where the worker runs, not which periods it may write to; (D) turns a rule enforced in code into advice the model may skip. *Domain 8, Capability Mechanism Selection. Read:* [23.6 Which parts of my plugin can a hosted worker use?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/what-travels/)

**9. D.** Bypass permissions skips the prompts, like `--dangerously-skip-permissions`, and is meant only for sandboxed containers or VMs; cloud sessions don't offer it. Checked against Anthropic's docs in December 2026. (A) Bypass permissions is not offered in cloud sessions at all; (B) a rule in a prompt is not a permission, and Bypass removes every prompt; (C) one session is long enough to run a harmful command unasked. *Domain 3, Claude Code Operation. Read:* [12.3 Permissions, and plan before you act](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/permissions-and-plan/)

**10. C.** In a managed runtime, a custom tool runs in your own application, so a governed action passes your checks before it happens. (A) puts the key in the sandbox and skips the service that checks approvals; (B) hands the effect to a tool the team doesn't control or audit; (D) a skill is guidance; nothing enforces the check. *Domain 8, Capability Mechanism Selection. Read:* [22.4 Which tools can the worker see, and where does each call run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/tools-and-where-each-call-runs/)

**11. B.** Hosting moves the machinery (the loop, the sandbox, the sessions), not the product's decisions. (A) a sandbox limits where code runs, not whether an action is right or approved; (C) tools, permissions and the record of work stay the team's to choose; (D) the platform enforces the policy you set, but choosing it and checking the results stay yours. *Domain 1, Architecture and Runtime Selection. Read:* [23.1 What moves when the worker leaves my laptop?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-worker-leaves-the-laptop/)

**12. D.** A plan shows what an apply would change before it happens, and the lock file records which version of each resource is live. (A) one person in the console still makes unreviewed changes that no file records; (B) applying more often doesn't show what a change does; (C) copying by hand adds typos and leaves no record. *Domain 2, Configuration and SDLC Integration. Read:* [23.4 How do I change the worker so that every change is reviewed?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/resources-as-code/)

**13. C.** The agent and the environment are made once and reused; a session is one run, and its events are what happened in it. (A) a month-long session mixes many runs and grows without end; (B) the agent is a definition too, and shouldn't be remade for each invoice; (D) one session for all companies breaks the rule of one person and one company per session. *Domain 1, Architecture and Runtime Selection. Read:* [23.2 What is a hosted worker made of?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/four-resources/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-05-hosted-worker/` and pushed to your fork
- [ ] No secrets are committed, and the lock file holds ids, not keys
- [ ] The agent, environment and policies are files, applied by your script, which refuses out-of-band changes
- [ ] Every session has a budget, and the sandbox allows exactly one host
- [ ] `run.md` and `trace.png` show a finished session, and NOTES.md explains a budget stop from its events
- [ ] NOTES.md lists the agent and environment ids for this step
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-05-done` and pushed

## References

- [Chapter 23. Hosted Agents](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/)
- [Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview)

---

← [Step 04: The Same Worker on the Claude Agent SDK](../step-04-agent-sdk/) · [Roadmap](../README.md#roadmap) · [Step 06: Three Identities and a Vault per Person](../step-06-identities-and-vaults/) →

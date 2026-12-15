# Step 25: Capstone: A Self-Improving Worker, Sold as Work

This is the bootcamp's final project. You build a new self-improving AI Worker, from a brief rather than ready-made prompts, for a job you choose, and you sell what it does as finished work. You decide the problem, the outcome a client pays for, the parts of the stack it really needs and the evidence that it is safe, measured and getting better. You start from a new folder and a new Neon project or branch, and you may reuse your own code from steps 1 to 24.

> 🏬 **Stockroom's ask:** The AP desk is selling. Stockroom now wants its next desk, or, if you bring your own client, that client wants theirs. Either way, the client pays for outcomes, so show them a worker that does the job, learns from its mistakes under a gate, and earns a margin.

> 🎓 **In a class?** This step is part of **class 19 of 20** (two meetings). Open the [class 19 workspace](../docs/classes/class-19.md) for the day's plan and prompts. In class: instructions 1 and 2 in meeting 1, and instruction 3 started in meeting 2. At home: the rest of instruction 3, instructions 4 to 6, the run evidence, the practice questions and `NOTES.md`. Record defence 6 at home, then submit milestone 6. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Choose your job

Pick one, and write your choice and why at the top of `CLIENT.md`:

- **Stockroom's next desk** (the default): collections for its customers' unpaid customer invoices, purchase-order follow-up with late suppliers, or month-end reconciliation of payments to bank lines.
- **An AI-native services vertical** from the kinds Y Combinator has asked founders to build ([Requests for Startups](https://www.ycombinator.com/rfs)): accounting, tax or audit preparation; insurance brokerage paperwork; compliance evidence collection; or healthcare administration such as prior authorisations. Use made-up data only, and never real health or personal data.
- **Your own client**, with their written permission, working only on made-up or anonymised data.

## Learn first

Re-read the lessons behind the parts you use, and these:

- [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/). Build in the six steps' order, and dream last.
- [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/). The job definition and the three governed records.
- [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/). Your risk list.
- [Chapter 31 reference](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/). The reference stack, and how to test the whole design.
- [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/) and [Selling the work](../docs/selling-the-work.md).
- [Automating Repeatable Processes with AI](https://agentfactory.panaversity.org/automating-repeatable-processes/overview/), a case study for FDEs and AI-native startup founders. Read it before you hand the worker to a client. Its playbook and [starter templates](https://agentfactory.panaversity.org/automating-repeatable-processes/starter-templates/) (`gate-policy.md`, `evaluation.md`) cover the process around your worker: who approves what, and when a gate may relax.

## Why this step matters

Clients and investors don't hire you for a tutorial you followed. They hire you for a worker you designed for a problem you understood, with numbers that show it works and a price that shows it pays. This capstone is that portfolio piece, and a rehearsal for the company you may start.

## What you will build

A complete, deployed self-improving AI Worker for your chosen job, built from the core below plus at least two extras you justify for your client.

| Requirement | Core or extra | What it means | Bootcamp steps |
| --- | --- | --- | --- |
| A verified loop with a budget | Core | Every run stops by itself within turns, time and dollars, with a trace and a run record | 1, 2 |
| Governed reads through a connector | Core | The worker reads the client's records through an MCP server with tenant-scoped, read-only tools | 3 |
| A hosted worker, as reviewed files | Core | The agent, environment and policies are files applied with a plan and a lock file | 5 |
| One session, one person, one company | Core | Three identities, vaults chosen by the server, and a session matrix that passes | 6 |
| Triggers with nobody there | Core | A schedule or webhook, deduplicated, with an outer loop that checks the result | 7 |
| A golden set and a checked judge | Core | At least 40 cases you confirmed, failures named by cause, in CI | 8 |
| Output a program can trust | Core | A schema, validated in code, with evidence checked against the data | 9 |
| Governed actions | Core | Every outside action goes through an action layer with idempotency, approvals as rows, layered guardrails and an injection set | 12, 13 |
| Versioned, read-only memory | Core | Per company, mounted read-only, scratch per run, with a flag tool | 17 |
| Dreaming and the promotion protocol | Core | Candidates with evidence, validation, a regression run on a Neon branch, tiers, approval and rollback | 18, 19 |
| Priced by the outcome | Core | A defined billable outcome, metered from the record, in Stripe test mode, with a margin per company | 23 |
| Long runs | Extra | A progress file and context editing, measured on a long golden set | 10 |
| A Workflow around the agent | Extra | Rules and fixed steps in a Workflow, the agent only for judgement | 11 |
| Model routing and a release gate | Extra | A model per part, chosen by measurement, released to a canary first | 14 |
| Files in | Extra | Documents read into validated records, unsure fields sent to a person | 15 |
| Faults survived | Extra | A fault drill that ends every case in one known state, and a runbook | 16 |
| Always on | Extra | An inbox per company, a lease per case, timers and answers as events | 20 |
| A review desk | Extra | A sampled human review of finished work, with corrections fed to the dream | 21 |
| Service levels | Extra | Written service levels measured from the case record, with alerts and a status page | 22 |
| A second company's pilot | Extra | A company onboarded by data, with its own golden set and a pilot report | 24 |
| A port | Extra | The same worker, or one part of it, on OpenAI or an open model, with what changed | 1, 4 |

Your capstone folder also holds:

- `CLIENT.md`: the client, the job, the outcome they pay for, and their acceptance tests (at least five, each pass or fail)
- `JOB.md`: the job definition, with what enforces each line
- `ARCHITECTURE.md`: a diagram and one paragraph per part, with why each extra was worth its cost
- `PRICING.md`: the billable outcome, the price, the margin per company and what you credit when the worker is wrong
- `eval-report.md`: the golden set before learning and after at least one promoted lesson
- `HANDOVER.md`: how to run, release, roll back and pause the worker, for the person who takes it over
- A demo video of up to three minutes, for the client

## Prerequisites

- [Step 24](../step-24-pilot-for-a-new-company/), or at least steps 1 to 23

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** In the capstone you define the problem and write the briefs yourself. Save each brief as Markdown in `briefs/`, so it is versioned with the work.

**1. Start a new thread for the capstone, and define the problem.**

```text
I'm starting my capstone in step-25-capstone-self-improving-worker/. Read AGENTS.md and this step's README. Interview me, as a cautious client would, about the job I chose: who does it today, what one finished outcome is, what a mistake costs, what the worker may never do, and how the client will judge the pilot. Then draft CLIENT.md with at least five pass-or-fail acceptance tests, and JOB.md. Don't write code yet. Never commit or push.
```

**2. Choose the parts, and justify the extras.** Choose your extras yourself first, in the Decisions table of `NOTES.md`, with the reason your client needs each, and commit them in GitHub Desktop before you ask Claude ([how](../docs/design-calls.md)).

```text
From the capstone requirements table, plan the core for my job. Then read the extras I chose in the Decisions table of NOTES.md. Don't propose your own: challenge mine, tell me what each costs, and name anything I should leave out. I decide. Draft ARCHITECTURE.md with a diagram. Wait for my approval.
```

**3. Build in the book's order.** Write your own briefs, one per part, in `briefs/`, in the order of lesson 31.10: the verified loop, the instructions file, the trigger, memory with its guardrails, then dreaming last. For each brief, ask Claude to plan before it writes code, and to run the tests, the golden set and the cross-tenant suite after each part.

**4. Learn one lesson, properly.** Run enough simulated work for a dream to find a real pattern, and take one candidate through every stage of the promotion protocol, with your approval as the client. Record the golden set before and after in `eval-report.md`.

**5. Price it and hand it over.**

```text
Using my cost and eval reports, help me finish PRICING.md with the margin per company, and write HANDOVER.md for the person who will run this worker after me: how to run it, release a change, roll back memory or a release, pause one company, and read a trace when something goes wrong. Then go through CLIENT.md's acceptance tests one by one and report pass or fail with evidence.
```

**6. Improve, review and defend.** Use the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step), get a second AI's independent review, record your demo video and your project defence ([SUBMITTING.md](../SUBMITTING.md#10-defend-your-project)), then commit, tag and push yourself.

## Testing targets

- Every acceptance test in `CLIENT.md`
- The golden set, the injection set, the session matrix and the cross-tenant suite
- One promoted lesson, and one rollback

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Ten scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check all ten against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 25` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A developer building a capstone worker asks Claude Code to "build the whole worker". It writes 4,000 lines in one go, and nobody can say which parts were tested. What way of working fits better? *Choose one.*

- **A.** Ask a second model to review all 4,000 lines at once, and accept the code if it finds no bugs.
- **B.** Ask for a plan first, then build one part at a time, running the tests after each part.
- **C.** Ask for the whole worker again with a longer, more detailed prompt, so the second try is correct.
- **D.** Let Claude Code commit after every file, so there is a history of what it wrote and when.

**2.** A team wants Claude Code to follow the same project rules (test commands, folders it must not touch, naming) in every session, for every developer on the repository. Where should the rules go? *Choose one.*

- **A.** In each developer's first message of every session, pasted from a shared document.
- **B.** In a comment at the top of the main source file, where Claude Code will probably see it.
- **C.** In the project's instructions file checked into the repository, which every session reads.
- **D.** In each developer's personal settings on their own machine, so everyone can adjust them.

**3.** A team wants Claude Code to be blocked, every time, from running a deploy command, even if a prompt asks for it. Which mechanism gives that guarantee? *Choose one.*

- **A.** A permission rule or hook in the settings that denies the command before it runs.
- **B.** A line in the project instructions saying "never deploy", in capital letters.
- **C.** A reminder in each prompt that deploying is not allowed in this repository.
- **D.** A `PostToolUse` hook that flags any deploy command in the session log and alerts the team at once.

**4.** A capstone worker's tools return whole database rows with 60 columns, and the model often picks the wrong field. Which two changes to the tools help most? *Choose two.*

- **A.** Return every row of the table, so no record is missing.
- **B.** Merge all the tools into one tool with a mode argument.
- **C.** Describe in each tool what it returns and when to use it.
- **D.** Return only the fields the task needs, named clearly.

**5.** A capstone worker reads a client's records through an MCP server. A reviewer asks how the worker is stopped from reading another company's records. Which answer is right? *Choose one.*

- **A.** The server returns all companies' records, and the worker filters out the ones it shouldn't see.
- **B.** The server sets the company from the verified token, and its tools take no company id as input.
- **C.** The worker's prompt tells it which company it is serving, and it passes that id to each tool.
- **D.** Each tool checks that the company id in its arguments looks like a valid id before it runs.

**6.** A worker needs a client's standard procedure for disputed invoices: a few pages of steps used in some runs only. Which capability mechanism fits best? *Choose one.*

- **A.** A skill, loaded only when a run needs the procedure, instead of text in every prompt.
- **B.** The full procedure pasted into the system prompt, so the worker always has it ready.
- **C.** A fine-tuned model trained on the procedure, so it knows the steps without reading them.
- **D.** A tool that returns the whole procedure as its result every time the worker starts.

**7.** A capstone worker's answers cite source documents. A client finds an answer citing a page that does not contain the quoted words. What change makes this failure visible before the client sees it? *Choose one.*

- **A.** Store each source's page count, and reject any citation that points past its last page.
- **B.** Ask the model in the prompt to be more careful about its quotes and to double-check each citation.
- **C.** Use a larger model, since larger models quote their sources more accurately than smaller ones.
- **D.** Check in code that each quote appears in the cited source, and reject answers that fail.

**8.** A team building a capstone worker can't decide between a fixed workflow and an autonomous agent. The job has six known steps, and only one step needs judgement about free text. Which design fits? *Choose one.*

- **A.** A fixed workflow for all six steps, with a rule-based parser for the free text as well.
- **B.** An autonomous agent for all six steps, so it can change the order whenever it thinks best for a given document.
- **C.** Two agents in a debate for every step, so each one can check the other's work.
- **D.** A workflow for the fixed steps, calling an agent only for the judgement step.

**9.** A worker's long runs start following its rules less well after an hour, as the context fills with tool output. Which change targets the cause? *Choose one.*

- **A.** Switch to a model with a larger context window, so the growing tool output fits more comfortably for the whole run.
- **B.** Prune old tool output and keep a progress file, so the rules stay in view.
- **C.** Make the run stop after an hour, and start the whole task again from the beginning.
- **D.** Repeat every rule in each user message, so the model sees them again before every turn.

**10.** A client asks a capstone team to prove the worker improved after its first promoted lesson. Which evidence answers that best? *Choose one.*

- **A.** Screenshots of a few runs after the lesson where the worker handled cases well.
- **B.** A list of the lessons now in memory, with the date each one was promoted.
- **C.** The same golden set run before and after the lesson, with the change and its cost.
- **D.** The dream's report of how many patterns it found in the runs, and how confident it was in each lesson it proposed.

### Answers

<details>
<summary>Open the answers only after you have answered all ten</summary>

**1. B.** Plan before you act, and build in small verified steps; each part is tested before the next one starts. (A) one review of a huge change misses what step-by-step tests catch; (C) a bigger single change is still too large to check; (D) a history of untested changes is still untested, and commits are the learner's. *Domain 3, Claude Code Operation. Read:* [12.3 Permissions, and plan before you act](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/permissions-and-plan/)

**2. C.** Project rules live in the instructions file in the repository, so every session and every developer shares them. (A) people forget, and the rules drift between sessions; (B) not a file Claude Code reads as instructions in every session; (D) personal settings are not shared, so the rules differ per person. *Domain 3, Claude Code Customization and Extension. Read:* [12.4 Rules the agent reads](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/rules-the-agent-reads/)

**3. A.** Settings and hooks enforce deterministically; instructions and prompts only ask. (B) instructions guide the model; they don't block a command; (C) a prompt can be ignored or overridden by later text; (D) a hook, but it runs after the command, so the deploy has already happened. *Domain 3, Claude Code Customization and Extension. Read:* [28.7 Guardrails in Claude Code settings, the Agent SDK and Managed Agents](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/guardrails-in-each-place/)

**4. C, D.** Tools are prompts: shape the response to the task and say clearly what the tool does and returns. (A) floods the context and makes the wrong pick likelier; (B) one vague tool is harder for the model to choose and call well. *Domain 8, Tool Design and Response Shaping. Read:* [17.2 How does the model pick the right tool?](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/a-tool-is-its-description/)

**5. B.** Tenant comes from the verified token on the server side, never from tool input the model controls. (A) other companies' data has already reached the model; (C) the model could pass any id, and a prompt is not a control; (D) a valid-looking id can still be another company's. *Domain 8, MCP Server Development and Integration. Read:* [18.10 Which company is this request for?](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/where-the-tenant-comes-from/)

**6. A.** A skill carries a reusable procedure that loads on demand; tools act, and prompts carry what every run needs. (B) pays for the tokens in every run that doesn't need it; (C) costly, slow to change, and the procedure will change; (D) loads it into every run, needed or not. *Domain 8, Capability Mechanism Selection. Read:* [16.2 Choosing the right piece](https://agentfactory.panaversity.org/building-ai-workers/skills-and-plugins/choosing-the-right-piece/)

**7. D.** Grounding is checked in code: a citation must match its source, or the answer is rejected or abstains. (A) catches impossible pages, but not a real page that lacks the quoted words; (B) a request is not a check; the bad quotes still reach the client; (C) better odds, but still no check on each quote. *Domain 6, Grounding and Source Citation. Read:* [25.9 Validate before downstream code uses it](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/validate-before-use/)

**8. D.** Use code where the path is known and an agent only where judgement is needed. (A) rules can't make the judgement the free text needs; (B) fixed steps lose their predictability and their tests; (C) doubles the cost for steps that need no judgement. *Domain 1, Architecture and Runtime Selection. Read:* [27.1 Workflow or agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-or-agent/)

**9. B.** Context engineering keeps the window lean: prune stale output and carry state in a file, not the transcript. (A) a bigger window fills too, and drift still sets in; (C) loses the work done so far instead of keeping the context clean; (D) adds tokens to a context that is already too full. *Domain 6, Context Management for Long-Running Sessions. Read:* [26.3 Tool-output pruning and context editing](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/tool-output-pruning-and-context-editing/)

**10. C.** An improvement is shown by the same measure before and after, on the same golden set, with its cost. (A) hand-picked runs are not a before-and-after measure; (B) shows what changed, not whether the work improved; (D) the proposer's confidence is not a measured result. *Domain 4, Evaluation Design. Read:* [24.3 Behavioral checks and regression tests in CI](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/checks-and-regression-tests-in-ci/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for the capstone is in `step-25-capstone-self-improving-worker/` and pushed to your fork
- [ ] No secrets are committed, and all data is made up or anonymised with permission
- [ ] Every Core row of the requirements table is built, with the evidence for each listed in `NOTES.md` (each is pass or fail: one missing returns the capstone as incomplete), and at least two extras are justified in `ARCHITECTURE.md`
- [ ] `CLIENT.md`, `JOB.md`, `ARCHITECTURE.md`, `PRICING.md`, `HANDOVER.md` and `eval-report.md` are committed
- [ ] Every acceptance test in `CLIENT.md` is reported pass or fail with evidence
- [ ] Tenant isolation: the session matrix and cross-tenant suite pass, memory and lessons stay per company, and no company can be billed for another's outcomes
- [ ] No governed action can happen without its approval, or twice
- [ ] `run.md`, `trace.png` and `portal.png` show one run end to end
- [ ] Demo video (up to three minutes) and **project defence** (up to ten minutes) linked in NOTES.md
- [ ] **Required reading:** you read [Sell the work, not the software](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/) and the three pages after it, and `NOTES.md` says in a short paragraph which service you would sell first, to whom, and at what price per result
- [ ] **Practice questions:** you answered this step's ten practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` covers your capstone's main choices, each with the options you weighed, who decided it and why
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-25-done` and pushed, and the submission form updated

## References

- [Part III. Building AI Workers](https://agentfactory.panaversity.org/building-ai-workers/overview/)
- [Chapter 31 reference](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/)
- [Y Combinator Requests for Startups](https://www.ycombinator.com/rfs)

---

← [Step 24: A Pilot for a New Company](../step-24-pilot-for-a-new-company/) · [Roadmap](../README.md#roadmap) · [Step 26: Know the Exam](../step-26-know-the-exam/) →

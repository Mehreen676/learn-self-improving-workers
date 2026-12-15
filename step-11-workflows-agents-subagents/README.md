# Step 11: Workflows, Agents and Subagents

Not every part of accounts payable needs an agent. Matching an invoice that agrees with its purchase order and receipt to the cent is a rule, and a rule is cheaper, faster and more predictable in code. In this step you split the job: a fixed Cloudflare Workflow runs the payment run's steps in order, settles what code can decide, and hands only the exceptions to the agent; the agent can hand a hard exception to a subagent with a narrow brief and its own context. This step ends the third milestone.

> 🏬 **Stockroom's ask:** Most invoices match. Stockroom doesn't want to pay a model to confirm what a rule can, or to explain why a simple match took a minute. Use the agent where judgement is needed, and nowhere else.

> 🎓 **In a class?** This step is part of **class 9 of 20**. Open the [class 9 workspace](../docs/classes/class-09.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instructions 5 and 6, the run evidence, the practice questions and `NOTES.md`. Record defence 3 at home, then submit milestone 3. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [27.1 Workflow or agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-or-agent/). Who decides what happens next, your code or the model, for each step of the job.
- [27.2 Workflow patterns](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-patterns/). Chaining, routing, running side by side and a loop that checks its own work.
- [27.3 An orchestrator and its subagents](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/an-orchestrator-and-its-subagents/). What the orchestrator decides at run time, and the limits your code still sets.
- [27.4 What a subagent gets, and what it hands back](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/what-a-subagent-gets/). The narrow brief, tools and limits, and what is lost at each handoff.
- [27.5 Where it runs](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/where-it-runs/). Which decisions you can hold in your own code on each runtime.
- [27.6 Diagnosing a misbehaving agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/diagnosing-a-misbehaving-agent/). Reading a trace for the step nobody decided, and choosing the fix.
- [23.17 Which extras are worth their cost, and where should the worker run?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/patterns-and-when-to-host-it-yourself/). Patterns inside a session, and what each costs.
- [23.18 What is still mine to design?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/designing-a-hosted-worker/). Context, harness, graph and loop design.
- [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/). Why one worker with two loops beats a fleet.
- [Chapter 31 reference: What does a complete stack look like?](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#what-does-a-complete-stack-look-like). Workflows only where a business process runs for days across many steps.

**Official docs:**

- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents). Workflows versus agents, and the common patterns.
- [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system). When subagents help, and what they cost.
- [Multiagent orchestration](https://platform.claude.com/docs/en/managed-agents/multiagent-orchestration) in Managed Agents, and [Subagents](https://code.claude.com/docs/en/agent-sdk/subagents) in the Agent SDK.
- [Cloudflare Workflows](https://developers.cloudflare.com/workflows/). Durable, ordered steps, as in Part I step 13.

## Why this step matters

The most common architecture mistake is making everything an agent. The second is a fleet of agents where one would do. Each costs money, adds failure modes and makes a run harder to explain to a client. Choosing the simplest shape that works, and measuring it, is a skill CCDV-F tests and clients pay for.

## Why this technology in an AI Worker: a Workflow around the agent

- **What it is.** A Cloudflare Workflow: a job with ordered, retried, durable steps, which can wait and which reports its status.
- **Why an AI Worker uses it.** The steps around the judgement (gather, match by rule, hand off exceptions, collect answers, prepare the run) are fixed and must not be skipped or repeated.
- **What it solves.** Paying a model for rules, unpredictable ordering, and lost progress when a step fails.
- **Alternatives.** All-agent (simple to write, costly and less predictable), Managed Agents' own workflow runs, or a queue of independent jobs (Part I step 12) when the steps don't depend on each other.

## What you will learn

- Decide, part by part, whether the job needs a rule, a workflow step, an agent or a subagent
- Run the payment run as a Workflow that settles exact matches by code
- Hand only exceptions to the agent, with the tenant envelope
- Give the agent one subagent for hard exceptions, with a narrow brief and its own context
- Compare cost, time and accuracy of the old and new shapes on the golden set
- Make your own design call (the shape of the job), defend it against Claude's challenge, and record who decided what

## What you will build

A `PaymentRun` Workflow in the portal Worker: gather the company's open invoices, match exact three-way matches by code (recorded with the rule that matched), start one agent session for the exceptions, wait for its structured result, and prepare a payment-run proposal for the AP manager. The agent can call an `investigate_exception` subagent with only the invoice, its purchase order, receipts and supplier history, which returns a structured finding. The golden set now runs through the Workflow, and `eval-report.md` compares step 10's all-agent shape with this one.

## Key concepts

- **Workflow**: Fixed steps in a fixed order, written in code.
- **Agent**: A model choosing its own steps with tools, used where judgement is needed.
- **Subagent**: An agent the main agent calls with a narrow task and a fresh context, which returns only its result.
- **Exception**: An invoice a rule can't settle, which goes to the agent.
- **The simplest shape that works**: The design principle this step measures.

## Outline

1. Rule, workflow, agent or subagent?
2. The payment run as a Workflow
3. Exact matches by code
4. The exceptions to the agent
5. A subagent for the hard ones
6. Measuring the new shape
7. Explaining it to the client

## Prerequisites

- [Step 10](../step-10-context-engineering/)
- Part I step 13 (Cloudflare Workflows) is helpful

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 10 code.**

```text
Copy my step-10 code into step-11-workflows-agents-subagents/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers and hosted resources to step 11, create a Neon branch step-11 from step-10, and point everything at it. Run all tests and the eval.
```

**2. Your design call: the shape of the job.** First, without Claude, write the table yourself in the Decisions table of `NOTES.md`: each part of the AP job as a rule, a Workflow step, the agent's judgement or a subagent's narrow task, with your reason, and commit it in GitHub Desktop (`step-11: design call`) before you ask Claude ([how](../docs/design-calls.md)). Then let Claude challenge it.

```text
Read Anthropic's "Building effective agents" and the Chapter 31 reference section on the complete stack. Then read my table in NOTES.md. Don't redo it. For each row, say whether you would put that part somewhere else and why, name any part I missed, and ask me about the row you disagree with most, one question at a time. I decide. Record my final table, marked "Me", and wait for my approval.
```

**3. The payment run.**

```text
Build a PaymentRun Cloudflare Workflow in the portal Worker, in the shape of my table (where my table differs from this prompt, my table wins, and you tell me what changes), started from the morning trigger and the portal: gather open invoices for one company, settle exact three-way matches by code and record the rule, start one agent session for the rest with the tenant envelope, wait for its TriageResult, and prepare a payment-run proposal for the AP manager. It never pays. Every step is idempotent and re-checks the person or service identity behind the run before it writes.
```

**4. A subagent for hard exceptions.**

```text
Give the agent one subagent, investigate_exception, with a narrow brief, only the read-only tools it needs, and its own context: it gets one invoice and returns a structured finding with evidence. Explain how its cost and trace show up in the parent session.
```

**5. Measure.**

```text
Run the golden set through the PaymentRun Workflow and compare it with step 10's all-agent shape: accuracy, cost per invoice, time per run, and how many invoices reached the agent. Write eval-report.md. If the subagent doesn't pay for itself, say so and remove it. Then write run.md for one payment run.
```

**6. Record your project defence** for milestone 3 ([SUBMITTING.md](../SUBMITTING.md#10-defend-your-project)).

## Testing targets

- The golden set, through the Workflow, compared with step 10
- A Workflow step that fails and retries without settling an invoice twice

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Twelve scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 11` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A lender processes mortgage files in fixed steps: check identity, pull the credit file, compute ratios by formula, and file the result. About one file in twenty has an exception that needs open-ended investigation. Which architecture fits? *Choose one.*

- **A.** A workflow in code for the fixed steps, and an agent only for exceptions, with its own stop and check.
- **B.** A workflow for every file, with each exception sent back to the start of the workflow until it passes.
- **C.** One agent per step, coordinated by an orchestrator agent that decides the order for each file.
- **D.** One agent for every file, so that the same design and the same tests handle both the usual files and the exceptions.

**2.** A help desk sends each ticket to one of three handlers written in code. A model reads the ticket and picks one of the three by name. A colleague calls this an agent. What is it? *Choose one.*

- **A.** An agent: any design in which a model makes a decision is an agent, whatever the code does next.
- **B.** A multi-agent system, because each of the three handlers counts as a separate agent in the design.
- **C.** A workflow: the model chooses among arrows the code already drew, so no agent loop is needed.
- **D.** An agent: the ticket text varies, and varied input means the next step can't be known in advance.

**3.** A team splits its document-review agent into an orchestrator and five subagents. Cost per document rises fourfold, and accuracy on the golden set is unchanged. What should they do? *Choose one.*

- **A.** Add a sixth subagent to check the other five, which should raise accuracy to justify the cost.
- **B.** Move every subagent to a smaller model, so the split costs the same as the single agent did.
- **C.** Keep all five, but cache each subagent's system prompt so the extra calls cost far less.
- **D.** Keep a subagent only where a measurement shows it is worth its cost, and fold the rest back.

**4.** An orchestrator hands each supplier dispute to a subagent. The subagents keep approving price differences above the company's 2 percent tolerance, which is in the orchestrator's system prompt. What is the fix? *Choose one.*

- **A.** Run the subagents on the orchestrator's model, so that they share what the orchestrator already knows.
- **B.** Put every rule it needs, the tolerance included, in the subagent's own definition, and check its brief.
- **C.** Ask the orchestrator to remind each subagent of the tolerance in the middle of its task.
- **D.** Review every dispute the subagents approve, and reverse the ones above the tolerance later on by hand.

**5.** A research orchestrator's subagents each return their full working transcripts. After a few subagents, the orchestrator's context is full, and its final report drops findings. What should the subagents return? *Choose one.*

- **A.** The full transcript, but compressed, so that the orchestrator can rebuild the details when needed.
- **B.** The transcript of only the last five turns, since that is where the subagent's conclusions are.
- **C.** Nothing, while writing their findings to a shared file the orchestrator reads only at the very end.
- **D.** A short answer in a fixed form that code can test against the subagent's own tool results.

**6.** A worker must strip patient identifiers from each tool result before the next model call sees it. The team plans to run it on a managed runtime that lets their code act only between sessions. What is the issue? *Choose one.*

- **A.** The issue is speed, so the redaction should be moved into the system prompt as an instruction.
- **B.** A step between model calls needs a runtime where your code runs there; one between sessions fits any.
- **C.** There is no issue, since the identifiers can be removed from the session's transcript after it ends.
- **D.** The issue is cost, so the team should batch all the redaction into one pass at the end of the day.

**7.** In a claims system, a triage agent passes a disputed claim to a review agent, which passes it back as "needs triage", over and over until the budget runs out. What is the right diagnosis and fix? *Choose one.*

- **A.** Find where the loop began and give that hand-off one owner and a stop, in code.
- **B.** Merge both agents into one larger agent, so there is nobody else to hand the claim back to.
- **C.** Give both agents a larger budget, so that one of them eventually resolves the claim on its own after enough rounds.
- **D.** Ask both agents in their prompts to try not to send claims back to the other agent.

**8.** You run two Code tab sessions on one repository at once: one builds the orchestrator, the other a subagent's tools. Both need the git-ignored `.env` file. Which two steps keep them apart and both working? *Choose two.*

- **A.** Run both in the same folder, giving each a different branch name in its first prompt.
- **B.** Commit `.env`, so every worktree gets it from Git like any other file.
- **C.** List `.env` in `.worktreeinclude`, so each new worktree gets a copy.
- **D.** Turn on a worktree for each session, so each one edits its own checkout.

**9.** A payment run built as an agent costs $0.40 per invoice. A version with the fixed steps in code and one model call, for the line-matching judgment, costs $0.03, with the same golden-set score. What does this show? *Choose one.*

- **A.** Fixed steps belong in code; the cheaper design gives the same measured result at a fraction of the cost.
- **B.** The agent is better value, since it can adapt to new kinds of invoice that the workflow will miss.
- **C.** The cost gap comes from the model tier, so the agent should move to the same tier as the workflow.
- **D.** The golden set is too easy, so the team should ignore the comparison until a harder set exists.

**10.** Three parallel subagents each update the same case record when they finish. Some updates overwrite others, and the record ends up missing findings. What is the best design? *Choose one.*

- **A.** Run the subagents one after another, so their writes are always in order.
- **B.** Let subagents only return their answers, and have the orchestrator alone write the record.
- **C.** Let each subagent write directly, but have it retry its write whenever it detects an overwrite.
- **D.** Give each subagent its own copy of the record, and merge the copies into the case record once a week.

**11.** A grant firm's code asks one model call to draft a proposal, a second call grades it against a rubric, and a failed draft goes back with the grader's notes, for at most three rounds. Which workflow pattern is this? *Choose one.*

- **A.** Routing: code sorts each proposal first, then sends it down one of a fixed set of paths to follow.
- **B.** Parallel calls: independent pieces of the work run side by side and are then combined at the end.
- **C.** Check and retry: one call writes, another call judges it, and code holds the round limit and the stop.
- **D.** An autonomous agent: the model chooses each next step itself, and decides on its own when it is done.

**12.** A payment Workflow hands each exception to an agent with only the invoice text. The agent finds the company by searching for the supplier's name, and once picked the wrong company. What should the handoff carry? *Choose one.*

- **A.** The tenant envelope and the case id, so the agent's tools are scoped to that company from the start.
- **B.** The supplier's name in bold at the top, so the agent searches for the exact name and not a near match.
- **C.** A list of all companies that buy from the supplier, so the agent can pick the most likely of them.
- **D.** A rule in the agent's prompt to ask a person whenever more than one company matches a supplier's name.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. A.** Ask, for each step, who decides what happens next; code decides fixed steps, and only open-ended steps need an agent. (B) loops the exceptions through steps that can't resolve them; (C) turns a fixed order into model decisions at every step; (D) hands fixed, auditable steps to a model that may vary them, at higher cost. *Domain 1, Architecture and Runtime Selection. Read:* [27.1 Workflow or agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-or-agent/)

**2. C.** In a workflow, a model's answer may choose among the arrows your code drew; drawing a new arrow is an agent's job. (A) a model choosing among fixed paths is routing, a workflow pattern; (B) the handlers are code, not agents; (D) the next step is always one of three known handlers. *Domain 1, Architecture and Runtime Selection. Read:* [27.2 Workflow patterns](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-patterns/)

**3. D.** Let the model split work only inside limits your code holds, and keep a subagent only when a measurement says it is worth its cost. (A) adds cost again without evidence it helps; (B) changes quality to rescue a split that added nothing; (C) trims the cost of a split that adds nothing measurable, instead of removing it. *Domain 1, Architecture and Runtime Selection. Read:* [27.3 An orchestrator and its subagents](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/an-orchestrator-and-its-subagents/)

**4. B.** A subagent sees only its own window: fix what you can in its definition, and read the brief it got in the trace. (A) models share nothing; a subagent sees only what it is given; (C) leaves a required rule to the orchestrator's memory on each hand-off; (D) fixes the damage afterwards instead of giving the subagent the rule. *Domain 1, Agent Pattern Diagnosis. Read:* [27.4 What a subagent gets, and what it hands back](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/what-a-subagent-gets/)

**5. D.** Ask a subagent for a short answer, in a form code can test against its own tool results. (A) still sends far more than the orchestrator needs to decide; (B) cuts on position, not on what the orchestrator needs; (C) hides findings from the steps that need them, with no check on what was found. *Domain 6, Context Management for Long-Running Sessions. Read:* [27.4 What a subagent gets, and what it hands back](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/what-a-subagent-gets/)

**6. B.** Choose where the loop runs by the steps your table gives to code: between sessions fits any runtime; between model calls needs your own. (A) an instruction to ignore data is not a redaction; (C) by then the model has already read them; (D) the identifiers have reached the model long before the batch runs. *Domain 1, Architecture and Runtime Selection. Read:* [27.5 Where it runs](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/where-it-runs/)

**7. A.** Name the failure, find where it began, then find the step with no owner or the wrong value, and correct it in code. (B) hides the missing owner instead of naming it; (C) feeds the loop instead of breaking it; (D) leaves the cycle to the models' discretion. *Domain 1, Agent Pattern Diagnosis. Read:* [27.6 Diagnosing a misbehaving agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/diagnosing-a-misbehaving-agent/)

**8. C, D.** Each worktree is a separate checkout under `.claude/worktrees/`; git-ignored files are not copied unless `.worktreeinclude` lists them. Checked against Anthropic's docs in December 2026. (A) one folder is one checkout, so both still edit the same files; (B) puts secrets into Git history. *Domain 3, Claude Code Operation. Read:* [12.6 Many sessions at once: a coordinator, threads and side chats](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/many-sessions/)

**9. A.** Make the fixed parts fixed, and count the cost of each design on the same suite. (B) no measurement shows that gain, and the golden set scores the same; (C) the gap comes from many model calls doing work code can do; (D) dismisses the only measurement they have. *Domain 5, Cost Diagnosis and Optimization. Read:* [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/)

**10. B.** A subagent hands back an answer; one writer per record keeps shared state whole. (A) gives up the parallel work instead of fixing who writes; (C) keeps three writers racing on one record; (D) leaves the record wrong for a week, then merges conflicts by hand. *Domain 1, Agent Pattern Diagnosis. Read:* [27.4 What a subagent gets, and what it hands back](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/what-a-subagent-gets/)

**11. C.** This is the evaluator-optimizer pattern, which the book calls check and retry; code, not the model, holds the stop as a round limit. (A) nothing is sorted into paths; (B) each round depends on the one before, so the calls can't run side by side; (D) code fixes the order and the stop, so the model chooses neither. *Domain 1, Architecture and Runtime Selection. Read:* [27.2 Workflow patterns](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-patterns/)

**12. A.** An exception goes over with its tenant envelope (company, user, request id) and its case id, so the agent never has to guess whose work it is. (B) any search by name can match the wrong company; (C) handing over other companies' names widens what the agent can reach; (D) asking helps only when two matches are seen, and the wrong company can be the only match. *Domain 1, Agent Pattern Diagnosis. Read:* [27.4 What a subagent gets, and what it hands back](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/what-a-subagent-gets/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-11-workflows-agents-subagents/` and pushed to your fork
- [ ] No secrets are committed
- [ ] NOTES.md has your table of rule, Workflow, agent and subagent, with reasons
- [ ] Exact matches are settled by code, and only exceptions reach the agent
- [ ] `eval-report.md` compares the two shapes on accuracy, cost and time
- [ ] Tenant isolation: every Workflow run and subagent call carries the tenant envelope, and the cross-tenant suite passes
- [ ] `run.md` and `trace.png` show one payment run, with the Workflow's steps and the agent's session
- [ ] **Project defence** recorded and linked in NOTES.md (milestone 3)
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-11-done` and pushed

## References

- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Chapter 27. Agent Architecture: Workflows, Agents and Subagents](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/)

---

← [Step 10: Context Engineering for Long Runs](../step-10-context-engineering/) · [Roadmap](../README.md#roadmap) · [Step 12: The Action Layer](../step-12-action-layer/) →

# Step 20: The Always-On Worker

The worker now learns, but it still mostly wakes at 7 a.m. A worker that holds a job wakes for every event that matters: a supplier's invoice at noon, the clerk's answer at four, a follow-up it set for itself on Thursday. In this step you put the whole worker together around a written job definition: an event inbox per company, timers that put follow-ups into the inbox, one writer per case so no two runs work on the same invoice, rules so no action happens twice, and an honest count of what the worker, including its dreams, costs. This step ends the fifth milestone.

> 🏬 **Stockroom's ask:** Customers want their AP desk to feel staffed: answers acted on within minutes, follow-ups that happen when promised, and never the same invoice handled twice. Stockroom also wants to know whether learning pays for itself.

> 🎓 **In a class?** This step is part of **class 16 of 20**. Open the [class 16 workspace](../docs/classes/class-16.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instructions 5 and 6, the run evidence, the practice questions and `NOTES.md`. Record defence 5 at home, then submit milestone 5. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/). The seven parts around the loop, and three rules for actions that must not happen twice.
- [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/). The six steps in order, and what dreaming costs.
- [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/). A role above, three governed records beneath.
- [31.13 How today's tools realize it](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/how-todays-tools-realize-it/). Which product fits which part, and what stays yours.
- [Lab 31, Sitting 3](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/lab/#sitting-3-the-worker-on-the-job). The job definition, an event inbox and the cost.

**Official docs:**

- [Building always-on agents](https://claude.com/resources/articles/building-always-on-agents). Anthropic's article behind lesson 31.9.
- [Durable Objects](https://developers.cloudflare.com/durable-objects/) and [Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/). One writer per case, and timers.
- [Queues](https://developers.cloudflare.com/queues/). The inbox from step 7.

## Why this step matters

Everything since step 1 has been a part. This step is the whole that a client buys: a worker with a job, that is reachable all day, remembers, improves under a gate, and never acts twice. It is also where you find out whether the parts fit, because events arrive out of order, answers come while a run is still working, and two runs want the same invoice.

**Ambient, not unwatched.** A client can't depend on a worker that has to be prompted every morning. Here it becomes [ambient](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/#outcome-as-a-service-the-theme-of-this-book): "always on in the background," in Shawn Kanungo's phrase. What makes it safe to sell is everything you build around the loop here: the job definition, one writer per case, actions that never happen twice, and escalations that a person answers.

## Why this technology in an AI Worker: a Durable Object per case

- **What it is.** A Cloudflare Durable Object named from the company and the case (`org:<orgId>:case:<invoiceId>`), which holds a lease so only one run works on that case at a time, and an alarm for its next follow-up.
- **Why an AI Worker uses it.** Events for the same invoice can arrive together, and two runs acting on one invoice can double an action or contradict each other.
- **What it solves.** Races between runs, lost follow-ups, and timers that start runs directly.
- **Alternatives.** Row locks in Neon (fine for short work, awkward across a session), or the hosted platform's own scheduling for timers.

## What you will learn

- Write the worker's job definition: what it owns, what it may never do, when it escalates, who it reports to, its goals and its budget
- Keep one inbox per company, and drop duplicate events by source id
- Hold a lease per case, so one run works on a case at a time
- Keep timers in their own store and put due timers in the inbox, never start a run from a timer
- Turn a person's answer into a new inbox event that wakes the worker
- Count the cost per invoice closed, including dreams, and compare it with weeks before learning
- Make your own design call (the job definition), defend it against Claude's challenge, and record who decided what

## What you will build

`JOB.md`, the AP worker's job definition, and code that enforces each line of it. A `CaseLease` Durable Object per case with a lease and an alarm; the step 7 inbox, now one per company, fed by webhooks, due timers and people's answers from the portal; a `set_follow_up` custom tool that writes a timer; and a dispatcher that ends every run in one of three ways (sends a message, decides nothing needs sending, or asks a person) with one report per company per morning. A `cost` report for four simulated weeks (two before learning, two after) shows the cost per invoice closed, minutes of clerk correction per week, and first-time-right rate.

## Key concepts

- **Job definition**: The written role the worker holds, enforced by code and policy, not by the prompt.
- **Event inbox**: The true list of what is waiting for the worker.
- **Lease**: A claim on one case, so only one run works on it.
- **Timer**: A follow-up the worker set for itself, put in the inbox when due.
- **Governed records**: The action layer (DSoR), the case record (SSoR) and the knowledge record (KSoR), each the authority for its own kind of fact.
- **First time right**: The share of invoices closed without a person's correction.

## Outline

1. Always reachable, not always awake
2. The job definition
3. An inbox per company
4. One writer per case
5. Timers and follow-ups
6. Answers that wake the worker
7. Does learning pay for itself?

## Prerequisites

- [Step 19](../step-19-promotion-protocol/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 19 code.**

```text
Copy my step-19 code into step-20-always-on-worker/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers, the R2 bucket and the hosted resources to step 20, create a Neon branch step-20 from step-19, and point everything at it. Run all tests and the eval.
```

**2. Your design call: the job definition.** Write `JOB.md` yourself first: what the worker owns, what it may never do, when it escalates, who it reports to at each company, its goals measured over weeks, and its budgets per run, per company per month and for dreams, and commit it in GitHub Desktop (`step-20: design call`) before you ask Claude ([how](../docs/design-calls.md)). Then let Claude check it.

```text
From book lesson 31.11, read my JOB.md. Don't rewrite it. Challenge any line that is vague, can't be measured or contradicts a rail in AGENTS.md, one question at a time; I decide every change, and you record the main ones in the Decisions table in NOTES.md. Then, for each line, name the code, policy or table that enforces it, and list any line nothing enforces yet. Wait for my approval.
```

**3. One writer per case.**

```text
Add a CaseLease Durable Object named with the tenant helper as org:<orgId>:case:<invoiceId>. A run must take the case's lease before it acts on an invoice and release it when done, with an expiry if the run dies. Add tests: two events for the same invoice at once lead to one run acting, and a run that dies mid-case lets the next run take over without repeating an action.
```

**4. Timers and answers as events.**

```text
Add a set_follow_up custom tool that stores a timer on the case's Durable Object, and an alarm that puts the follow-up into the company's inbox when due, never starting a run directly. When a clerk answers a question in the portal, put the answer into the inbox as a new event, so the worker wakes and acts within minutes. Add the dispatcher: every run ends by sending one message, deciding nothing needs sending, or asking a person, with one report per company per morning.
```

**5. Does learning pay?**

```text
Simulate four weeks for both companies on the step-20 branch, two with memory frozen at v1 and two with dreams and promotion on. Write a cost report: cost per invoice closed (including dreams and regression runs), first-time-right rate, and minutes of clerk correction per week, for each period. Say plainly whether learning paid for itself here, and why. Then write eval-report.md and run.md for a run woken by a clerk's answer.
```

**6. Record your project defence** for milestone 5 ([SUBMITTING.md](../SUBMITTING.md#10-defend-your-project)).

## Testing targets

- Lease, timer and answer-event tests
- Four simulated weeks, with the cost report

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Twelve scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 20` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A logistics firm's claims worker runs on a schedule. A customer's reply arrives at 10:05, but the next run is at 14:00, and some replies get lost between runs. Which design fixes this? *Choose one.*

- **A.** A shorter schedule, so the worker runs every five minutes and is less likely to miss a reply.
- **B.** A larger context window, so each run can read back further through the customer's mail history and catch late replies.
- **C.** A rule in the system prompt telling the worker to check for replies it may have missed.
- **D.** An event inbox recording every webhook, timer and reply, read by each run as its work list.

**2.** Two runs of an always-on worker pick up the same supplier dispute at the same moment, and both send the supplier an email. Which mechanism stops this happening again? *Choose one.*

- **A.** A prompt rule telling each run to check the sent folder for an email to that supplier before it writes to them.
- **B.** A lease per case, so only the run holding it may work on it until it ends or expires.
- **C.** A longer delay between runs, so one run has usually finished before the next one starts.
- **D.** An idempotency key on each email, built from the case id and the run id, so the mail service drops repeats.

**3.** A worker sends a payment instruction to a bank API. The request times out, and the worker doesn't know whether it went through. What should it do before retrying? *Choose one.*

- **A.** Check the recorded state of the action, then retry only with the same idempotency key if needed.
- **B.** Wait an hour and then retry, so the bank has time to finish whatever it was doing.
- **C.** Retry at once with a new request id, since a timeout usually means the request was lost.
- **D.** Mark the case failed and start it again from the beginning in the next scheduled run.

**4.** An always-on worker promises a customer an update "by Thursday". Nothing in the system reminds it, and Thursday passes with no update. What should the worker have used? *Choose one.*

- **A.** A note in its memory saying to follow up on Thursday, which every run reads at the start of its work.
- **B.** A longer session that stays open until Thursday, so the worker remembers its promise.
- **C.** A tool that sets a follow-up timer, which puts the case back in the inbox when it falls due.
- **D.** A line in the reply asking the customer to write again on Thursday if nothing has arrived.

**5.** You add a Neon MCP server with `claude mcp add`. Teammates who clone the repository should get the same server, but your personal API key must stay off Git. Which setup fits? *Choose one.*

- **A.** Add it to `.claude/settings.local.json`, which Git ignores but is copied to each teammate's clone.
- **B.** Add it with the default scope, which writes `.mcp.json` at the repository root for the team to share.
- **C.** Add it with `--scope user`, which shares it through Git with everyone who clones the repository.
- **D.** Use `--scope project` for the shared `.mcp.json`, reading the key from a `${VAR}` each teammate sets.

**6.** A team writes the worker's job as a long paragraph in its system prompt: "you may approve credits up to $200, never pay a new supplier, report each morning". Which change makes the job dependable? *Choose one.*

- **A.** Put the job in capital letters and add "this is critical" to every line of the paragraph.
- **B.** Write the job as a definition and enforce each line in code and policy, leaving guidance in the prompt.
- **C.** Move the job into the worker's memory, so it is read on every run like any other lesson.
- **D.** Repeat the job paragraph at the start and at the end of the prompt, so the model sees every rule in it twice.

**7.** A team wants to show a client that their worker's learning paid off. Which two measures, compared before and after learning, make the strongest case? *Choose two.*

- **A.** The share of cases closed without a person's correction.
- **B.** The average length of the worker's replies to customers.
- **C.** The cost per case closed, from the usage and case records.
- **D.** The number of lessons the dream has proposed so far.

**8.** A startup wants an always-on worker and plans to build dreaming first, "because learning is the exciting part". The action layer and case record don't exist yet. What is the better order? *Choose one.*

- **A.** All the parts at once, so the system is designed as a whole from the first day.
- **B.** The work with its records and gates first, then memory, then dreaming once records exist.
- **C.** Dreaming first, since it decides what the worker learns and the records can be added later.
- **D.** Memory and dreaming first, then the action layer only once the worker is learning well.

**9.** Your personal `invoice-triage` skill lives in `~/.claude/skills/` and works in local Code tab sessions. In a cloud session on your fork, Claude doesn't use it. What explains this, and what fixes it? *Choose one.*

- **A.** Cloud sessions can't use skills at all, so paste the skill's text into every prompt instead.
- **B.** The skill needs a plugin at user scope, which cloud sessions load, so wrap it in one.
- **C.** The cloud session hasn't restarted, so stop it and start again to reload `~/.claude/skills/`.
- **D.** Cloud sessions don't read `~/.claude/skills/`; enable the skill on your claude.ai account.

**10.** An always-on worker now runs for every company around the clock, and its monthly model bill has doubled. Most runs find nothing new in the inbox. Which change cuts cost without missing work? *Choose one.*

- **A.** Start a run only when the company's inbox has a due event, instead of running on a fixed timer.
- **B.** Switch every run to the largest model, so each one finishes in fewer turns and so costs less.
- **C.** Run each company only once a day, so the number of runs and the bill both fall a lot.
- **D.** Remove the morning report, since it is the longest output the worker writes each day.

**11.** An always-on worker starts a run directly from each due follow-up timer. At month-end, 500 timers fall due at once, and two runs work on the same case. What should change? *Choose one.*

- **A.** Spread the timers out by adding a random delay of up to an hour to each one, so fewer fall due together.
- **B.** Let a run started by a timer skip the lease, since the timer was set by the worker for that same case.
- **C.** Keep timers in their own store, and put each due timer in the inbox, where it is worked under a lease.
- **D.** Allow only one timer per company, and drop any later timer that the worker sets for that company.

**12.** A run holding the lease on a supplier dispute crashed. Three days later the case is still locked, and the supplier is still waiting. What was missing from the lease? *Choose one.*

- **A.** An expiry the working run renews, so a crashed run's lease lapses and another run can take the case.
- **B.** A second lease on the same case, so a backup run can work on it alongside the first run at all times.
- **C.** A rule that only a person may take over a locked case, after reading the crashed run's whole trace.
- **D.** A longer lease, so that a run has enough time to finish even the slowest dispute before it is released.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. D.** The inbox is the true list of what is waiting. Webhooks, due timers and people's answers all land there, so no event is lost. (A) replies can still be lost between runs; nothing records them; (B) the problem is that events are not recorded, not that the run can't read far enough; (C) a prompt can't recover an event nobody stored. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**2. B.** One writer per case: a lease gives one run the case at a time, and its expiry frees a case whose run died. (A) two runs can both check and both send in the same instant; (C) makes overlap rarer, not impossible; (D) two runs have different run ids, so their keys differ and both emails go out. *Domain 1, Architecture and Runtime Selection. Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**3. A.** Never act twice: a stable id per action, the state checked before any retry, and a stop to ask when the state is unclear. (B) waiting does not tell the worker whether the payment happened; (C) if the first request went through, a new id pays twice; (D) the next run may resend the payment with no record of the first. *Domain 2, Integration Resilience. Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**4. C.** A worker keeps its own promises by writing a timer; when it is due, it arrives in the inbox like any other event. (A) memory is for lessons, and nothing makes a run happen on Thursday; (B) an open session costs money and is not a schedule; (D) it hands the worker's promise back to the customer. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**5. D.** Local scope (the default) is private to you in this project, project scope writes the shared `.mcp.json`, and user scope covers all your projects. Checked against Anthropic's docs in December 2026. (A) an ignored file is not copied to anyone's clone; (B) the default is local scope, private to you in `~/.claude.json`; (C) user scope is all your own projects, stored in `~/.claude.json`. *Domain 3, Claude Code Customization and Extension. Read:* [17.11 How do you connect it in your own coding agent?](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/both-ai-vendors/)

**6. B.** A job definition is enforced by code and policy. The prompt can describe the role, but it never holds a limit alone. (A) emphasis is still a request the model may not follow; (C) memory can be changed by dreaming; a limit belongs in code and policy; (D) repetition helps attention, not enforcement. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/)

**7. A, C.** Count the cost and the quality of the work: cost per outcome and first-time-right rate, before and after, from records. (B) length says nothing about whether the work was right; (D) counts proposals, not whether the work got better. *Domain 5, Cost Diagnosis and Optimization. Read:* [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/)

**8. B.** Build it in order: a worker that does the job safely and keeps records comes first, because everything after reads from those records. (A) nothing can be tested on its own, so faults are hard to find; (C) dreaming has nothing reliable to read without case records; (D) a worker that learns but can't act safely can't be put in front of a client. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/)

**9. D.** Local sessions read `~/.claude/skills/`; cloud sessions load your account's enabled skills instead, and user-scope plugins don't reach them; committing the skill to the repository's `.claude/skills/` also works. Checked against Anthropic's docs in December 2026. (A) cloud sessions do load skills, from your account; (B) plugins at user or local scope are not available in cloud sessions; (C) a restart still runs in the cloud, away from your home folder. *Domain 3, Claude Code Customization and Extension. Read:* [16.7 One skill, three bundles](https://agentfactory.panaversity.org/building-ai-workers/skills-and-plugins/one-skill-three-bundles/)

**10. A.** The inbox tells you when there is work. Runs that start from due events cost nothing when nothing is waiting. (B) a larger model usually costs more per run, and empty runs remain; (C) events would then wait up to a day, so service suffers; (D) it is one message a day; the waste is the empty runs. *Domain 5, Cost Diagnosis and Optimization. Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**11. C.** A timer never starts a run: a due timer becomes an inbox event, and each event is worked under the case's lease like any other. (A) spreading reduces collisions but doesn't prevent them; (B) skipping the lease is how two runs end up on one case; (D) drops real follow-ups. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**12. A.** A lease is a claim with a time limit: renewed while the work goes on, it lapses by itself when the run dies. (B) two runs on one case is what the lease exists to prevent; (C) makes every crash wait for a person; (D) a longer lease means a longer wait after a crash. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-20-always-on-worker/` and pushed to your fork
- [ ] No secrets are committed
- [ ] `JOB.md` names what enforces each line of the job definition
- [ ] Two events for one invoice never lead to two runs acting on it, and a timer never starts a run directly
- [ ] A clerk's answer wakes the worker as a new event
- [ ] The cost report compares weeks before and after learning, with cost per invoice closed and first-time-right rate
- [ ] Tenant isolation: inboxes, leases and timers are per company and named with the tenant helper, and the cross-tenant suite passes
- [ ] Authority at run time: a follow-up for a clerk who has left stops before acting
- [ ] `eval-report.md`, `run.md`, `trace.png` and `portal.png` are committed
- [ ] **Project defence** recorded and linked in NOTES.md (milestone 5)
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-20-done` and pushed

## References

- [Chapter 31. Self-Improving AI Workers](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/)
- [Building always-on agents](https://claude.com/resources/articles/building-always-on-agents)

---

← [Step 19: The Promotion Protocol](../step-19-promotion-protocol/) · [Roadmap](../README.md#roadmap) · [Step 21: The Review Desk](../step-21-the-review-desk/) →

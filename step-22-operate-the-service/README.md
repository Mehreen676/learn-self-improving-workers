# Step 22: Operate the Service

A worker in production is a service someone has to run. In this step you put Stockroom on duty: service levels each customer is promised, measured from the case record; alerts that fire on what customers feel, not on every log line; a way to pause one company's worker in one action and resume it safely; an incident process with a written review; and a status page each customer can see. Then you run a game day, a surprise fault while you are on duty, and handle it by the book.

> 🏬 **Stockroom's ask:** Customers ask what Stockroom promises and what happens when it breaks. Stockroom needs written service levels, someone who hears about a problem before the customer does, and a clear, honest status for each customer while it is being fixed.

> 🎓 **In a class?** This step is part of **class 17 of 20**, with step 21. Open the [class 17 workspace](../docs/classes/class-17.md) for the day's plan and prompts. In class: instructions 1 and 2. At home: instructions 3 to 6, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/). Which faults to retry, fall back on or fix while you are on duty.
- [30.6 One change, three environments](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/one-change-three-environments/). Knowing what changed where, and how to roll it back during an incident.
- [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/). What a service level number must carry before a customer can trust it.
- [24.9 Recovering by cause, not symptom](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/recovering-by-cause/). The fix that removes an incident's cause, and the case you keep afterwards.
- [22.8 Where do traces go?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/where-traces-go/). Traces as the raw material for measuring a service.
- [23.3 Why did the session go quiet?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/reading-a-session/). Reading a stalled session when you are on duty.
- [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/). Stopping cleanly, and reporting when nobody is there.
- [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/). An inbox that tells you what is waiting, and for how long.
- [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/). The failures you will be paged for.

**Official docs:**

- [Workers observability](https://developers.cloudflare.com/workers/observability/) and [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).
- [Cloudflare Notifications](https://developers.cloudflare.com/notifications/). Alerts from the platform itself.
- [Claude status](https://status.claude.com/). Where an outage on the model's side shows first.

## Why this step matters

Selling the work means selling reliability. A customer forgives a slow day they were told about far more easily than a quiet failure they found themselves. Service levels turn "it usually works" into a promise you can measure, and a practised incident process turns a bad day into a short, well-explained one.

## Why this technology in an AI Worker: service levels from the case record

- **What it is.** Service level objectives (SLOs) measured from the case record and the inbox, such as the share of invoices triaged within four business hours, and alerts that fire when the objective is at risk.
- **Why an AI Worker uses it.** A worker's failures are often slow and silent (a stuck inbox, a run that never ends), so the measures must follow the customer's work, not the server's health.
- **What it solves.** Problems customers find first, alert floods nobody reads, and promises nobody can check.
- **Alternatives.** Uptime checks alone (the Worker can be up while no invoice moves), a third-party monitoring service (good later, the same measures still apply), or the platform's alerts alone.

## What you will learn

- Write service levels a customer can understand, and measure them from the case record
- Alert on what the customer feels: a growing inbox, stuck cases, error and hold rates, budget burn
- Pause and resume one company's worker in one action, recorded, without losing events
- Run an incident: declare it, tell customers, fix it, and write a blameless review
- Show each customer an honest status for their own company only
- Practise on duty with a game day
- Make your own design call (the service levels Stockroom promises), defend it against Claude's challenge, and record who decided what

## What you will build

`SERVICE.md`, the service levels per plan (time to triage, time to act on a clerk's answer, share closed first time right) and what Stockroom does when they are missed. An `slo` job that measures them per company from the case record and the inbox every few minutes and stores the results. Alerts (to a mocked pager channel) for a growing inbox, cases with no event for too long, a rising hold or error rate, a dead-letter queue that isn't empty and a company near its budget. A `pause_company` and `resume_company` operation for Stockroom staff, recorded in the case record, that stops new runs for one company while its inbox keeps collecting, and drains it in order on resume. An `incidents` table, an incident page, and a status page in the portal for each company's users. `INCIDENT.md`, the incident process, with the review of the game day.

## Key concepts

- **Service level objective (SLO)**: A measured promise, such as 95% of invoices triaged within four business hours.
- **Error budget**: How much the service may miss its objective before work on new features stops.
- **Symptom alert**: An alert on what the customer feels, not on a cause deep in the stack.
- **Pause**: Stopping one company's runs while its events keep arriving, so nothing is lost.
- **Blameless review**: A written account of an incident that fixes the system, not the person.

## Outline

1. Running a service, not a demo
2. Service levels, written down
3. Measuring them from the case record
4. Alerts worth waking for
5. Pausing a company
6. Incidents and their reviews
7. Status for each customer
8. The game day

## Prerequisites

- [Step 21](../step-21-the-review-desk/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 21 code.**

```text
Copy my step-21 code into step-22-operate-the-service/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers, the R2 bucket and the hosted resources to step 22, create a Neon branch step-22 from step-21, and point everything at it. Run all tests and the eval.
```

**2. Your design call: the service levels Stockroom promises.** The rail: every service level is measured from the case record and the inbox, never estimated. Yours: which three or four service levels a customer would care about, the target for each plan, and the error budget. Promise too much and you break it every week; promise too little and nobody buys. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-22: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on the service levels Stockroom promises in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me which of my service levels Stockroom would miss first in a bad week, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**3. Write the service levels.**

```text
Help me write SERVICE.md for Stockroom: the service levels and targets from my design call, how each is measured from the case record and the inbox, the error budget, and what Stockroom does when one is missed. Then list the alerts we need, each tied to a symptom a customer would feel, with who is told and how fast. Wait for my approval.
```

**4. Measure and alert.**

```text
Add an slo job that measures each service level per company from the case record and the inbox every five minutes and stores the result with org_id under forced row-level security. Add the alerts from SERVICE.md to a mocked pager channel, each with a link to the trace or case behind it and the RUNBOOK.md section to follow. Add tests: a stuck case alerts once, not every five minutes, and a problem at one company never alerts as another.
```

**5. Pause, resume and status.**

```text
Add pause_company and resume_company for Stockroom staff only, written to the case record with who and why. A paused company's events keep arriving in its inbox but no run starts; on resume, the inbox drains in order, every recovery reads the case record and the ledger first, and no action repeats. Add an incidents table, an incident page for staff, and a status page in the portal where each company's users see only their own company's status and open incidents.
```

**6. The game day.**

```text
Write INCIDENT.md: how an incident is declared, who does what, what customers are told and when, and the template for a blameless review. Then run a game day on the step-22 branch: without telling me which, inject one of the step 16 faults at one company during a payment run. I'll be on duty and follow RUNBOOK.md and INCIDENT.md. Afterwards, write the review in INCIDENT.md, the service levels for that day in eval-report.md, and run.md for the run that recovered.
```

## Testing targets

- Service levels measured per company, with alert tests (once per problem, never across companies)
- Pause and resume with no lost events and no repeated action
- One game day, with its review

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Ten scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check all ten against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 22` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A payroll firm's worker has an alert that fires whenever CPU on its database goes above 80%. It fires most nights and nobody acts on it, yet last week clients waited six hours for answers without any alert. What should the team alert on instead? *Choose one.*

- **A.** CPU at 95% instead of 80%, so the alert fires less often and people take it more seriously.
- **B.** Every error the worker logs, so the team sees each problem the moment it first happens.
- **C.** What clients feel, such as cases waiting past their promised time or an inbox that keeps growing.
- **D.** The model provider's status page, since most slowdowns in a worker like this come from the model being overloaded.

**2.** A service promises "95% of claims triaged within four business hours". This month it is at 93% with a week to go. Under an error-budget policy, what should the team do? *Choose one.*

- **A.** Lower the promise to 90% for this month, so the service stays inside its objective.
- **B.** Pause feature work and put the team on reliability until the objective is met again.
- **C.** Add more capacity at once and keep shipping features, since capacity fixes any slowdown.
- **D.** Carry on with feature work, since 93% is close to 95% and the last week usually lifts the month back over the line.

**3.** One client company's documents start failing in the worker because a supplier changed its file format overnight. Other companies are fine. What should the operator do first? *Choose one.*

- **A.** Pause only that company's runs, let its inbox keep filling, and drain it in order once fixed.
- **B.** Let the runs keep failing and retrying with backoff, since the retries will succeed on their own once the fix is deployed.
- **C.** Stop the worker for every company until the format problem is understood and fixed.
- **D.** Delete that company's waiting events, so failed runs stop piling up while the fix is made.

**4.** A worker's calls to the model API sometimes fail. Which two error types should the worker retry with backoff? *Choose two.*

- **A.** An invalid-request error saying a parameter is wrong.
- **B.** An authentication error saying the API key is invalid.
- **C.** A rate-limit error saying too many requests were sent.
- **D.** An overloaded error saying the service is busy right now.

**5.** After an outage, a team writes a review that names the engineer who deployed the bad change and recommends they take more care. Two months later a similar outage happens. What should the review have done? *Choose one.*

- **A.** Recommended that only senior engineers may deploy, since a senior engineer would not have made the mistake.
- **B.** Kept the review private to the managers, so the engineer is not embarrassed in front of the team.
- **C.** Named every person involved, not only the engineer, so everyone shares the responsibility.
- **D.** Found the gap in the system that let the change through, and fixed that, without blaming a person.

**6.** A team's dead-letter queue has held 40 messages for three days. Nobody noticed, and 40 clients are waiting for answers. What should the operating plan include? *Choose one.*

- **A.** An alert whenever the dead-letter queue isn't empty, with a runbook step to inspect and replay it.
- **B.** More retries before a message is dead-lettered, so fewer messages reach the queue at all.
- **C.** A longer retention time on the dead-letter queue, so the messages are not lost before someone looks.
- **D.** A weekly report of the queue's size, sent to the team every Monday morning.

**7.** A support lead asks why the worker's measured triage time looks fine while clients complain of slow answers. The time is measured from when a run starts to when it finishes. What is wrong with the measure? *Choose one.*

- **A.** It is averaged wrongly: the team should report the mean of all runs instead of the median.
- **B.** It starts too late: the clock should start when the event arrives in the inbox, not when a run picks it up.
- **C.** It ignores retries: runs that were retried should be left out, so only clean runs are timed.
- **D.** It should use the model's own timing: the API's latency field is a better measure of triage time.

**8.** A provider runs a game day, injecting faults into a staging copy of its worker. Which outcome shows the game day was worth running? *Choose one.*

- **A.** A recording of the day for training, kept on file until a real incident happens.
- **B.** A list of faults the team chose not to inject, because they might have broken staging.
- **C.** A gap found in the runbook or alerts, written up and fixed before a real incident finds it.
- **D.** Every injected fault handled perfectly, so the team can stop running game days.

**9.** A company's users ask the provider during an outage "is it just us?". Support answers each email by hand and falls behind. What should the provider have in place? *Choose one.*

- **A.** A status page per company, fed by the incident record: what is affected and what is next.
- **B.** A shared email address for outage questions, answered by a larger team during an incident.
- **C.** A message from the worker itself to every user, sent as soon as any run fails anywhere.
- **D.** A rule that support never confirms an outage until it is fully understood and fixed, so as not to alarm users early.

**10.** A company is about to reach its monthly model budget on day 20 because of a spike in documents. What should the service do? *Choose one.*

- **A.** Switch the company to a cheaper tier for the rest of the month, and note it in the monthly report.
- **B.** Warn the operator and the company early, then follow the plan's agreed rule at the limit.
- **C.** Keep running past the budget silently, and add the extra cost to next month's invoice.
- **D.** Stop all runs the moment the company hits the limit, and email the operator that it has stopped.

### Answers

<details>
<summary>Open the answers only after you have answered all ten</summary>

**1. C.** Symptom alerts watch what the customer feels; causes are found once a symptom says something is wrong. (A) still a cause deep in the stack, and it missed the slow answers; (B) floods people with noise, most of which clients never feel; (D) one possible cause, and it misses every other reason clients wait. *Domain 4, Failure-Mode Diagnosis. Read:* [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/)

**2. B.** An error budget turns an objective into a decision: once the budget is spent, reliability work comes before new features. (A) moving the target hides the miss instead of fixing it; (C) the cause may not be capacity, and features keep adding risk; (D) the budget is spent; that is the signal to stop and fix. *Domain 4, Evaluation Design. Read:* [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/)

**3. A.** A per-company pause stops new runs for one tenant without losing events; resume drains its inbox in order. (B) retries burn money and may act on bad reads in the meantime; (C) an outage for every company to protect one; (D) deleting events loses work the client is owed. *Domain 2, Integration Resilience. Read:* [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)

**4. C, D.** Errors by class: transient ones (rate limits, overload) are retried with backoff; fix-it errors (bad key, bad request) are not. (A) the request must be fixed; resending it changes nothing; (B) retrying a bad key fails the same way every time. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**5. D.** A blameless review asks what in the system allowed the failure and fixes that, so the next person can't make the same mistake. (A) seniority does not close the gap that let the change through; (B) privacy does not fix the system, and others can't learn from it; (C) more names still fixes no part of the system. *Domain 4, Failure-Mode Diagnosis. Read:* [24.9 Recovering by cause, not symptom](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/recovering-by-cause/)

**6. A.** A dead-letter queue is a list of clients waiting; it should never be silently non-empty. (B) a message that fails for a real reason still lands there, later; (C) keeping them longer still leaves clients waiting unseen; (D) three days of waiting is already too long for a weekly report. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**7. B.** A service level is measured from the client's side: from the event's arrival, using the case record and the inbox. (A) the mean of the wrong interval is still the wrong interval; (C) drops the slowest runs, which are part of what clients wait for; (D) model latency is one part of the run, not the client's wait. *Domain 4, Evaluation Design. Read:* [24.1 From a quality goal to a measure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/from-a-quality-goal-to-a-measure/)

**8. C.** A game day rehearses an incident on purpose, so gaps in alerts, runbooks and the system are found and fixed calmly. (A) a recording without fixes changes nothing; (B) skipping the hard faults leaves the riskiest gaps unknown; (D) one clean run does not prove the next change is safe. *Domain 4, Failure-Mode Diagnosis. Read:* [24.9 Recovering by cause, not symptom](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/recovering-by-cause/)

**9. A.** Incidents are communicated from the incident record, once, to everyone affected, on a page they can check. (B) still one answer per email, and slower the bigger the outage; (C) a run failure is not an incident, and the message is noise; (D) silence makes users ask more, and they lose trust. *Domain 2, Application Boundary and Surface Behavior. Read:* [23.12 Who may watch a run in the browser?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-portals-own-pages/)

**10. B.** A budget is part of the service: near-limit alerts, and a stated rule at the limit that the company agreed to in advance. (A) quality drops before anyone agreed to it, and the company learns only after the month ends; (C) a surprise bill breaks the plan the company agreed to; (D) the warning comes only after work has stopped, and the company never agreed to that rule. *Domain 5, Cost Diagnosis and Optimization. Read:* [29.9 Token budgets, and quantifying a saving](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/token-budgets-and-a-saving/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-22-operate-the-service/` and pushed to your fork
- [ ] No secrets are committed
- [ ] `SERVICE.md` states the service levels and how each is measured from the case record
- [ ] Every alert is tied to a customer-felt symptom and links to its runbook section
- [ ] Pausing and resuming a company loses no event and repeats no action, and both are recorded
- [ ] `INCIDENT.md` holds the incident process and a blameless review of your game day
- [ ] Tenant isolation: service levels, alerts, pauses and status are per company, a company's users see only their own status, and the cross-tenant suite passes
- [ ] `eval-report.md`, `run.md`, `trace.png` and `portal.png` show the game day and the status page
- [ ] **Practice questions:** you answered this step's ten practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-22-done` and pushed

## References

- [Workers observability](https://developers.cloudflare.com/workers/observability/)
- [Chapter 30. Shipping Claude Applications: Files, Surfaces and Resilience](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/)
- [Chapter 24. Evaluating AI Workers: Golden Sets, Judges and Failure Modes](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/)

---

← [Step 21: The Review Desk](../step-21-the-review-desk/) · [Roadmap](../README.md#roadmap) · [Step 23: Price the Outcome](../step-23-price-the-outcome/) →

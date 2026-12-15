# Step 14: Model Selection, Cost and Release Planning

Stockroom will charge per invoice closed, so it needs to know what an invoice costs to close, and how to make that number smaller without making the worker worse. In this step you measure the cost of every part of the job, try smaller and larger models where each fits, add a per-company monthly budget, and plan releases: no new model, prompt or setting reaches customers until the eval says it is at least as good, and every release can be rolled back.

> 🏬 **Stockroom's ask:** Stockroom's price per invoice must leave a healthy margin. Find the cheapest set-up that still meets the accuracy target, cap what any one customer can cost in a month, and never ship a "cheaper" change that quietly makes the worker worse.

> 🎓 **In a class?** This step is part of **class 12 of 20**, with step 15. Open the [class 12 workspace](../docs/classes/class-12.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instruction 5, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [29.1 Tokens, context windows and why output varies](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tokens-and-why-output-varies/). Why acceptance is a rate over several runs, not one result.
- [29.2 Thinking and effort](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/thinking-and-effort/). What effort costs, and how a lower effort is proved a saving on the golden set.
- [29.3 Tiers: quality, latency and cost](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tiers/). Comparing two models on one step by cost per accepted result.
- [29.4 The binding constraint, and writing the justification](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/the-binding-constraint/). The one requirement a cheaper choice must still meet, recorded per step.
- [29.5 Release planning](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/release-planning/). Pinned model ids, migrations, and switching models one step at a time.
- [29.6 Reading a usage report](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/reading-a-usage-report/). Grouping usage by step and finding the cost that dominates.
- [29.7 Caching by how often content changes](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/caching-by-how-often-content-changes/). Where cache breakpoints go, and what breaks the cache.
- [29.8 Realtime or batch](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/realtime-or-batch/). When a batch is cheaper and still on time.
- [29.9 Token budgets, and quantifying a saving](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/token-budgets-and-a-saving/). Budgets per accepted result, and how a saving is written down.
- [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/). Tokens, caching and the cost of a call.
- [21.13 How do I keep the loop working next month?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/versions-models-and-keys/). Pinning the model, the prompt and the prices.
- [23.5 What stops a run from spending too much?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-budget-on-every-run/). A dollar cap on every session.
- [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/). Counting what a worker really costs.

**Official docs:**

- [Choosing a model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) and [Models overview](https://platform.claude.com/docs/en/about-claude/models/overview).
- [Pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) and [Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing).
- [Managed Agents budgets](https://platform.claude.com/docs/en/managed-agents/budgets).
- [Gradual deployments](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/) on Cloudflare Workers.

## Why this step matters

An AI-native service earns its margin in this step. The same job can cost ten times more on one set-up than another, and the cheapest set-up is worthless if it closes invoices wrongly. Only the golden set lets you tell a saving from a loss.

## Why this technology in an AI Worker: model routing behind an eval gate

- **What it is.** Choosing a model for each part of the job (the exceptions agent, the subagent, the judge) by its measured accuracy and cost, and releasing a change only when the eval passes.
- **Why an AI Worker uses it.** The worker runs thousands of times a month, so small per-run savings matter, and so do small drops in accuracy.
- **What it solves.** Surprise bills, margins that disappear with growth, and changes that make the worker worse.
- **Alternatives.** One model for everything (simple, often dear), or the cheapest model everywhere (often wrong).

## What you will learn

- Compute the cost per invoice closed, from the trace, for each part of the job
- Compare models for each part on the golden set, by accuracy and cost
- Cut cost with caching, batching and the step 11 rules, and measure each saving
- Add a monthly budget per company, and a clear message when it is reached
- Plan a release: an eval gate, a canary company, a rollback in one step
- Make your own design call (a model for each part), defend it against Claude's challenge, and record who decided what

## What you will build

A `cost` report (`npm run cost`) that reads a week of traces and the runs table and shows the cost per invoice closed, per company, split by part (Workflow, agent, subagent, judge). A `models.yaml` that names the model for each part, and a sweep (`npm run eval:models`) that runs the golden set on each candidate and writes a table of accuracy against cost. A `company_budgets` table and a check before each session. A `RELEASE.md` plan and a `release` script: run the eval, refuse below target, release to a canary company first, compare a week, then release to all, with `rollback` restoring the last release's lock file.

## Key concepts

- **Cost per outcome**: What it costs to close one invoice, the number Stockroom's price rests on.
- **Model routing**: A different model for each part of the job, chosen by measurement.
- **Eval gate**: A release that runs only if the eval meets its target.
- **Canary**: Releasing to one company first, and comparing before releasing to all.
- **Rollback**: Returning to the last release in one step.

## Outline

1. What does an invoice cost to close?
2. Cost by part, from the trace
3. A model for each part
4. Caching and batching, measured
5. A budget per company
6. The release plan
7. Canary and rollback

## Prerequisites

- [Step 13](../step-13-guardrails-and-injection/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 13 code.**

```text
Copy my step-13 code into step-14-cost-and-release-planning/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers and hosted resources to step 14, create a Neon branch step-14 from step-13, and point everything at it. Run all tests and the eval.
```

**2. Measure the cost.**

```text
Write npm run cost: from the traces and the runs table, compute the cost per invoice closed for each company, split by the Workflow, the agent, the subagent and the judge, with tokens, cache reads and request counts. Use the prices in my versioned prices file. Run it on a week of runs and tell me which part costs most and why.
```

**3. Your design call: a model for each part.** Claude measures the candidates; you choose. Write your choice in the Decisions table and commit it in GitHub Desktop (`step-14: design call`) before you ask Claude to challenge it ([how](../docs/design-calls.md)).

```text
Read Anthropic's choosing-a-model page. Put the model for each part in models.yaml. Then write npm run eval:models, which runs the golden set and the injection set with each candidate model for one part at a time and writes a table of accuracy, failures by cause and cost per invoice. For the agent's triage step, also run the current model at two effort levels (or with extended thinking on and off, if the model doesn't take an effort setting), with max_tokens fixed in code, and add each one's accuracy, cost, output tokens and time per invoice to the table, so I choose the effort on a measurement too. Don't recommend a set-up. I'll choose from the table and record my choice and why in the Decisions table in NOTES.md, marked "Me". Then tell me how my choice could fail, and only then change models.yaml.
```

**4. Budgets per company.**

```text
Add a company_budgets table (monthly dollars, with org_id and forced row-level security) and a check before every session and every Workflow run. When a company reaches its budget, stop new runs, record why, notify the AP manager in the portal, and never start a run on Stockroom's own account instead. Add tests.
```

**5. The release plan.**

```text
Write RELEASE.md and a release script: run the golden set, injection set and cross-tenant suite, refuse below target, apply the new lock file to a canary company first, compare a week of its cost and accuracy with the rest, then release to all. Add a rollback command that restores the previous lock file in one step. Do a real release of the set-up I chose to the Karachi Foods canary, then write eval-report.md and run.md.
```

## Testing targets

- `npm run cost` and `npm run eval:models`
- A company that reaches its budget
- A release to a canary, and a rollback

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Thirteen scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 14` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A loan-review worker's results vary more than its suite allows. The code sets the effort level from a config file that different developers edit, so requests in the same step run at different effort levels. What should change? *Choose one.*

- **A.** Remove the effort setting entirely, and lower the temperature to keep the results steady instead.
- **B.** Set the effort to the maximum on every step, so that no loan file is ever reviewed with too little thinking.
- **C.** Set effort and `max_tokens` in code, the same on every request of a step, changed only on a measured result.
- **D.** Let the model choose its own effort on each request, since it knows best how hard each loan file is.

**2.** A developer tries a smaller model tier on three invoices, sees good answers, and switches the extraction step to it. A week later accuracy has dropped. What should the comparison have been? *Choose one.*

- **A.** A public benchmark for both tiers, which measures general quality more fairly than a handful of invoices.
- **B.** The same three invoices, run five times each, so the result is no longer a single lucky run.
- **C.** A week of production traffic on both tiers, comparing the complaints each one gets from staff.
- **D.** The step's suite cases, several trials each, with only the tier changed and the lowest trials compared.

**3.** A clinic's portal extracts a patient's insurance details while the receptionist waits, and must answer in under three seconds. A larger tier is slightly more accurate but takes six seconds. How should the team write the choice? *Choose one.*

- **A.** Choose the cheaper tier, since cost is the first thing any client asks about in a review.
- **B.** Name the binding constraint, three seconds, and the measurement showing which tier meets it accurately enough.
- **C.** Choose the larger tier, since accuracy matters more than speed for medical data in every situation there is.
- **D.** Use the larger tier, and stream its answer so the receptionist sees the first fields within three seconds.

**4.** A new version of the model a worker uses is released, with better benchmark scores. How should the team move to it? *Choose one.*

- **A.** Pin its full id, run the suite and a recorded day on it, compare per step, and switch one step at a time.
- **B.** Switch every step at once on release day, since a newer version of the same model is always better.
- **C.** Switch the step with the most traffic first, and watch the complaints for a week before the rest.
- **D.** Wait until the old version is retired, and switch then, since that is when a change is forced anyway.

**5.** An agency's worker bill doubled this month. Its log records each model call's tokens but not which step or client it belonged to. What should the team do first? *Choose one.*

- **A.** Cap each client at last month's spend, so that no single client can double the bill again.
- **B.** Tag each call with its step and company, reconcile with the Console, and divide spend by accepted results.
- **C.** Move every step to the smallest tier, since cutting the price per token is the quickest way to halve any bill.
- **D.** Turn on caching for every request, since cache misses are the most common reason a bill doubles.

**6.** A contract-review conversation runs for thirty turns. The only cache breakpoint is after the system prompt and tools, so every earlier turn is sent at full price on each new turn. What change reduces cost the most without changing what the model sees? *Choose one.*

- **A.** Add a rolling breakpoint at the end of the conversation so far, moved forward on each new turn.
- **B.** Shorten the system prompt and tool descriptions, which are sent again on every one of the turns.
- **C.** Move the single breakpoint to after the newest user message, so that the whole request is cached each time.
- **D.** Summarise all earlier turns into one paragraph before each new turn, so fewer tokens are sent.

**7.** An accounts team extracts 5,000 invoices each night in realtime requests, and nobody reads the results until 9 a.m. What is the better design? *Choose one.*

- **A.** Keep realtime requests, but send them in parallel, so the whole night's run finishes in a few minutes.
- **B.** Use a batch, and match results to invoices by their order in the response file.
- **C.** Use a batch, and retry every request that didn't succeed by putting it into a new batch at 8:30 the next morning.
- **D.** Send it as a batch, match results by `custom_id`, and rerun failures in realtime.

**8.** A team made three changes in one month, caching, a smaller tier for one step and a shorter prompt, and reports "costs fell 30 percent". The client asks what each change saved. What should the report have done? *Choose one.*

- **A.** Credited the saving to the smaller tier, which usually saves more than caching or a shorter prompt.
- **B.** Given the total saving only, since the three changes were all made for the same reason.
- **C.** Reported each change as its own measured line against one baseline, in cost per accepted result.
- **D.** Divided the 30 percent equally between the three changes, at 10 percent each, for a simple story.

**9.** A team plans context use for a new model by counting words and multiplying by 1.3, as they did for the old one. Their long requests now hit the context limit sooner than predicted. What should they do? *Choose one.*

- **A.** Count characters instead of words, since characters map to tokens the same way on every model.
- **B.** Ask the model how many tokens a request uses before sending it, and trust its estimate.
- **C.** Count tokens on the model they will use; tokenizers differ between models.
- **D.** Keep the 1.3 rule, but add a 10 percent margin, since tokenizers usually differ only slightly between models.

**10.** A team writes the release gate for moving a step to a new model version. Which TWO belong in the gate? *Choose two.*

- **A.** The step's suite passes on the candidate at the written threshold.
- **B.** The candidate's cost per accepted result, compared with the current model's.
- **C.** The vendor's announced benchmark gain for the new model version.
- **D.** A developer's impression from a dozen chats with the new model version.

**11.** A reviewer asks why an invoice worker's triage step uses the largest model tier. The developer answers: "It's the best model." What should the answer be instead? *Choose one.*

- **A.** The vendor's benchmark ranking for each tier, showing the largest one ahead on reasoning tasks.
- **B.** A promise to try a smaller tier later, once the worker has been in production for a few months.
- **C.** A note that the largest tier is safest, since a wrong triage decision would cost the client money.
- **D.** The binding constraint, and each tier's measured accuracy and cost on that step's own golden set.

**12.** A team released a new prompt to all 40 client companies at once. It broke one client's invoices, and going back took a day of work. What release plan prevents both problems? *Choose one.*

- **A.** Release to every company on a Friday evening, when fewer invoices arrive, and fix any problems over the weekend.
- **B.** Release to one canary company, compare, then widen, keeping the old release for a one-step rollback.
- **C.** Test the prompt more thoroughly on a developer's laptop, so that no release ever needs rolling back.
- **D.** Release to every company behind one global switch, and turn it off if any client's error rate rises.

**13.** One client company's month-end spike used up the worker's whole shared monthly API budget, and runs for every other company stopped. What should the worker have? *Choose one.*

- **A.** A monthly budget per company, checked before each run, with a clear message when one is reached.
- **B.** A larger shared budget, set at twice the busiest month so far, so that a spike never reaches it.
- **C.** A rule that no company's runs may start after the 25th of the month, when spikes usually happen.
- **D.** An alert to the team when the shared budget is half spent, so they can pause the busiest companies.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. C.** Set effort and the output cap in code, the same on every request of a step, and change either only on a measured result. (A) drops a setting you should fix in code, and sampling doesn't replace it; (B) pays for maximum effort everywhere without checking it helps; (D) makes cost and behaviour vary from request to request with nothing measured. *Domain 5, Generation Mechanics and Model Options. Read:* [29.2 Thinking and effort](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/thinking-and-effort/)

**2. D.** Compare tiers on one step's suite cases, with only the tier changed; keep a candidate only if its lowest trial matches the current model's. (A) measures someone else's tasks, not this step's; (B) still a tiny sample that says nothing about the rest of the cases; (C) tests on real customers and measures complaints, not accuracy. *Domain 5, Model Tier Selection and Release Planning. Read:* [29.3 Tiers: quality, latency and cost](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tiers/)

**3. B.** For each step, name the one requirement a cheaper choice must still meet, and write the choice as one line with that constraint and its measurement. (A) picks on a habit, not on the step's binding constraint; (C) ignores the requirement the cheaper choice must still meet; (D) streaming shows text sooner, but the full extraction still takes six seconds, past the constraint. *Domain 5, Model Tier Selection and Release Planning. Read:* [29.4 The binding constraint, and writing the justification](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/the-binding-constraint/)

**4. A.** Pin the full id, run the suite cases and one recorded day on the candidate, switch one step at a time, and keep the old id. (B) changes every step together, so a regression can't be traced; (C) tests on customers instead of on the suite; (D) leaves no time to compare, and changes everything under a deadline. *Domain 5, Model Tier Selection and Release Planning. Read:* [29.5 Release planning](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/release-planning/)

**5. B.** Tag every model call with its step and company, reconcile with the Console, and divide each step's spend by its accepted results. (A) limits the bill without finding what drove it; (C) acts before the cost driver is known, and may cut quality where it matters; (D) guesses the driver instead of finding it. *Domain 5, Cost Diagnosis and Optimization. Read:* [29.6 Reading a usage report](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/reading-a-usage-report/)

**6. A.** Place a breakpoint wherever the next block changes faster; in a conversation, a rolling breakpoint lets each turn reuse the turns before it. (B) they are already cached; the cost is in the uncached turns; (C) that prefix is new every time, so it is written but never read; (D) changes what the model sees and may drop details it needs. *Domain 5, Cost Diagnosis and Optimization. Read:* [29.7 Caching by how often content changes](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/caching-by-how-often-content-changes/)

**7. D.** Send work nobody waits for as a batch, match every result by its `custom_id`, and run what is left in realtime. (A) faster, but at full price, for work nobody is waiting on; (B) results can come back in any order; only the `custom_id` matches them; (C) a new batch may not return before 9; leftovers belong in realtime. *Domain 2, Messages API Mechanics. Read:* [29.8 Realtime or batch](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/realtime-or-batch/)

**8. C.** Judge each step by its cost per accepted result, and report each change as its own measured line against one baseline. (A) assigns the saving by assumption, not measurement; (B) hides which change saved money and which may have cost quality; (D) invents a split with no measurement behind it. *Domain 5, Cost Diagnosis and Optimization. Read:* [29.9 Token budgets, and quantifying a saving](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/token-budgets-and-a-saving/)

**9. C.** Count tokens on the model you will use, and judge any change over many runs. (A) no fixed ratio holds across models; (B) the model can't count its own tokens reliably; the API can; (D) guesses a margin instead of measuring the real count. *Domain 5, Generation Mechanics and Model Options. Read:* [29.1 Tokens, context windows and why output varies](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tokens-and-why-output-varies/)

**10. A, B.** Plan for behaviour change across releases with regression evaluations, and compare cost per accepted result step by step. (C) measures general tasks, not this step's job; (D) an impression is not a measurement the gate can apply. *Domain 5, Model Tier Selection and Release Planning. Read:* [29.5 Release planning](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/release-planning/)

**11. D.** A model choice is justified by the constraint that binds this step and by measurements on its own cases. (A) a general benchmark isn't this step's work; (B) puts off the measurement that should decide now; (C) safety is claimed, not measured, and a smaller tier may be just as accurate. *Domain 5, Model Tier Selection and Release Planning. Read:* [29.4 The binding constraint, and writing the justification](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/the-binding-constraint/)

**12. B.** A canary limits a bad release to one company, and keeping the previous release makes going back one step. (A) still reaches every company, just at a quieter time; (C) no test removes the need for a rollback; (D) makes going back quick, but only after the bad release has reached every company. *Domain 5, Model Tier Selection and Release Planning. Read:* [29.5 Release planning](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/release-planning/)

**13. A.** A budget per company keeps one company's spike from stopping the others, and a clear message tells that company why its work waits. (B) a bigger shared pool only moves the point where one company starves the rest; (C) stops ordinary month-end work for everyone; (D) a person reacting to an alert is slower than a check in code, and picks by hand. *Domain 5, Cost Diagnosis and Optimization. Read:* [23.5 What stops a run from spending too much?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-budget-on-every-run/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-14-cost-and-release-planning/` and pushed to your fork
- [ ] No secrets are committed
- [ ] NOTES.md states your cost per invoice closed, per company, before and after this step
- [ ] `eval-report.md` has the model table, including the triage step at two effort levels (or thinking on and off), and your chosen set-up meets the accuracy target
- [ ] A company that reaches its monthly budget gets no new runs, and the manager is told
- [ ] The release script refuses a set-up below target, releases to a canary first, and rolls back in one step
- [ ] Tenant isolation: budgets and costs are per company, and one company's spend can never be billed to another
- [ ] `run.md` and `trace.png` show a run on the released set-up
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-14-done` and pushed

## References

- [Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Chapter 29. Model Selection, Cost and Release Planning](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/)

---

← [Step 13: Guardrails and Prompt Injection](../step-13-guardrails-and-injection/) · [Roadmap](../README.md#roadmap) · [Step 15: Invoices as Files](../step-15-files-in/) →

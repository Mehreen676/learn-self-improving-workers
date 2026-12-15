# Step 24: A Pilot for a New Company

A service is sold one pilot at a time. In this step Stockroom signs a third customer, Multan Wholesale, a distributor with its own suppliers, its own AP policy and its own odd documents, and you run the pilot as its Forward Deployed Engineer. You onboard the company in a day without touching code, load its policy into the knowledge record, build its own golden set from its own invoices with its AP manager's answers, run two weeks of real-shaped work, and hand over a pilot report with measured accuracy, cost per invoice, margin and what the worker learned.

> 🏬 **Stockroom's ask:** Multan Wholesale will sign a year's contract only if a two-week pilot shows the worker closes its invoices accurately, at the agreed price, without risk to its money or its data. Run the pilot, and give its owner a report she can decide on.

> 🎓 **In a class?** This step is part of **class 18 of 20**, with step 23. Open the [class 18 workspace](../docs/classes/class-18.md) for the day's plan and prompts. In class: instructions 1 to 3. At home: instructions 4 to 6, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/). What an FDE needs: learn how the client's work really runs, and ship a small pilot their team trusts.
- [Where the book teaches this](https://agentfactory.panaversity.org/from-skills-to-income/where-the-book-teaches-this/). Why selling through AI apps lowers the cost of a first customer.
- [31.7 Who approves: tiers by risk](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/who-approves-tiers-by-risk/). Who at the new company approves which lessons.
- [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/). The failure list to check a pilot against.

**Official docs:** no new technology in this step. Keep the [Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview), [Neon branching](https://neon.com/docs/introduction/branching) and [Stripe testing](https://docs.stripe.com/testing) docs to hand.

## Why this step matters

Steps 1 to 23 built a service for two companies you invented at the start. A new company always breaks something: a document format, a policy rule, a supplier who does things differently. A pilot is where you find out, safely, whether your service is a product or a one-off, and whether its numbers hold for a customer you didn't design it around.

## Why this technology in an AI Worker: onboarding as configuration

- **What it is.** Adding a company through data (its organization, people and roles, policy, memory store, budget, price and golden set), with no code change.
- **Why an AI Worker uses it.** An AI-native service grows by adding customers, and each one must start isolated, governed and measured from day one.
- **What it solves.** Custom code per customer, pilots that leak into other customers, and claims about accuracy no one measured on that customer's own work.
- **Alternatives.** A dedicated deployment per customer (Part I step 7's enterprise tier, for customers who need it), or a manual set-up checklist (slow and error-prone).

## What you will learn

- Onboard a new company in a day, through an onboarding script, with no code change
- Load its AP policy into the knowledge record, and check it against the worker's job definition
- Build a golden set from its own invoices with its AP manager's answers
- Run a time-boxed pilot under its own budget, price and approval tiers
- Write a pilot report a business owner can decide on
- Make your own design call (the pilot's success criteria), defend it against Claude's challenge, and record who decided what

## What you will build

An `onboard` script that creates Multan Wholesale (organization, an owner, an AP manager and a clerk, its time zone, its `ap_policies`, an empty memory store at v1, a monthly budget, its price in Stripe test mode and its webhook secret) and runs the session matrix and cross-tenant suite with three companies. Generated pilot data for Multan Wholesale with problems of its own (a supplier that invoices in two currencies, a policy requiring two approvers above a threshold). A golden set of 30 Multan cases with answers from a "customer review" you hold with Claude playing the AP manager, then confirm yourself. Two simulated weeks of work, a dream and any promotions, and `PILOT-REPORT.md`.

## Key concepts

- **Pilot**: A short, time-boxed run on a customer's own work, with agreed measures of success.
- **Onboarding as data**: Adding a company by configuration, never by code.
- **Customer golden set**: Cases from the customer's own work, with their own answers.
- **Success criteria**: The numbers agreed before the pilot that decide whether it passed.
- **Pilot report**: The evidence a customer decides on: accuracy, cost, margin, risks and what was learned.

## Outline

1. A third customer
2. Success criteria, agreed first
3. Onboarding in a day
4. Its policy, its memory, its tiers
5. A golden set from its own work
6. Two weeks of pilot
7. The pilot report

## Prerequisites

- [Step 23](../step-23-price-the-outcome/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 23 code.**

```text
Copy my step-23 code into step-24-pilot-for-a-new-company/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers, the R2 bucket and the hosted resources to step 24, create a Neon branch step-24 from step-23, and point everything at it. Run all tests and the eval.
```

**2. Agree the success criteria.**

```text
Play Multan Wholesale's owner in a short kick-off meeting with me. Ask me the questions a cautious owner would ask about accuracy, money, data and cost. Don't suggest numbers yet: I'll set the success criteria myself next.
```

**3. Your design call: the pilot's success criteria.** The rails: no cross-company access, and no invoice closed wrongly without a credit. Yours: the numbers Multan's owner will judge the pilot on (first-time-right rate, cost per invoice, how long the pilot runs) and what happens if one is missed. Set them from your own eval and cost reports, not from what sounds impressive. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-24: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on the pilot's success criteria in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what I would tell Multan's owner if one criterion is missed by a small margin, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow. Then write PILOT-PLAN.md with my criteria, the pilot's length, who approves what at Multan, and what happens if a criterion fails. Wait for my approval.
```

**4. Onboard without code.**

```text
Write an onboard script that adds a company entirely through data: the organization, an owner, an AP manager and a clerk, its time zone, its ap_policies, an empty memory store at v1, a monthly budget, its price in Stripe test mode and its webhook secret. Onboard Multan Wholesale with it. If anything needs a code change, stop and tell me why, then make the change general for every company, not for Multan only. Run the session matrix and cross-tenant suite with three companies.
```

**5. Its own golden set.**

```text
Generate pilot data for Multan Wholesale with problems of its own: a supplier that invoices in two currencies, and a policy that needs two approvers above a threshold. Then hold a customer review: play Multan's AP manager and give me your answer for each of 30 cases, and let me confirm or correct each one. Save them as evals/golden/multan/ with my sign-off, and run the eval on them before the pilot starts as the baseline.
```

**6. Run the pilot and report.**

```text
Run two simulated weeks of Multan's work: scheduled runs, webhooks, approvals by its two approvers, a dream at the end of week one and the promotion of anything that passes. Then write PILOT-REPORT.md for Multan's owner: each success criterion with its measured result and pass or fail, cost per invoice and Stockroom's margin, what the worker learned and how it was approved, the risks found, and a recommendation. Use plain language and no internal jargon. Write run.md for one pilot run.
```

## Testing targets

- The session matrix and cross-tenant suite with three companies
- Multan's golden set, before and after the pilot

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Ten scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check all ten against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 24` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A provider starts a pilot of its contracts worker at a new law firm. Two weeks later the firm says the pilot "didn't feel right", and the provider has no numbers to argue with. What was missing? *Choose one.*

- **A.** A discount for the pilot period, so the firm judges the worker more kindly.
- **B.** A demonstration on the provider's own sample contracts before the pilot, so the firm sees the worker at its very best.
- **C.** Success criteria agreed with the firm before the pilot started, with the measures that decide it.
- **D.** A longer pilot of two months, so the firm has more time to get used to the worker.

**2.** A team needs a golden set for a new client's documents. An engineer offers to label 30 cases quickly from what "seems right". Who should supply the expected answers? *Choose one.*

- **A.** The client's own expert, from the client's own past cases, with the engineer checking the format.
- **B.** The worker itself, run on each case, with its answers kept wherever they look plausible.
- **C.** The engineer, since they know the worker best and can label cases faster than anyone at the client.
- **D.** A public benchmark of similar documents, since it has already been labelled by experts.

**3.** Adding each new client to a multi-tenant worker has meant a code change and a deploy. A third client is signing next week. What approach fits better? *Choose one.*

- **A.** A branch in the repository per client, merged into the main branch whenever the client signs.
- **B.** Onboarding as data, set by script: an organization, roles, policies, memory, a budget and a price.
- **C.** A feature flag per client in the code, switched on when the client's contract is signed.
- **D.** A copy of the codebase per client, so that each client's changes can't affect anyone else's worker or its deploys.

**4.** A third company is added to a worker that already serves two. Which two checks should pass before the new company's first real document is processed? *Choose two.*

- **A.** A review of the model provider's latest release notes.
- **B.** Its own golden set, run against its own policies and memory.
- **C.** A load test that doubles every company's daily volume.
- **D.** The cross-tenant suite, run with all three companies present.

**5.** During a pilot, a new client's supplier sends invoices in two currencies, which the worker has never seen. What should the worker do with these invoices? *Choose one.*

- **A.** Ask the model to guess the client's currency rule from the invoice wording.
- **B.** Close them in the invoice's own currency, and flag them in the weekly pilot report for the client.
- **C.** Hold them with a clear reason for a person, until a rule or lesson for them is approved.
- **D.** Convert them at today's published rate and close them, since a currency conversion is a simple, exact calculation.

**6.** A client's policy requires two approvers on any payment above a threshold. The worker's other clients need only one. Where should this rule live? *Choose one.*

- **A.** In a code branch used only for that client's worker, deployed separately.
- **B.** In the worker's system prompt, with a note saying which client it applies to.
- **C.** In the worker's shared memory, so it can learn when two approvers are needed.
- **D.** In that client's policy data, enforced by the action layer for that client only.

**7.** A pilot report says "accuracy 97%". The client's finance lead asks what that means. Which report would answer best? *Choose one.*

- **A.** First-time-right with its range and sample size, plus held cases, cost and margin.
- **B.** A selection of the worker's best runs, so the client sees what the worker can do at its best.
- **C.** The same 97%, repeated with the date range of the pilot, so that the client knows exactly when the figure was measured.
- **D.** A comparison with the accuracy of a leading public model benchmark on general documents.

**8.** In a pilot, the worker uses the largest model for every step. Accuracy meets the target but cost per outcome is twice the price. What should the team try first? *Choose one.*

- **A.** Try a smaller tier on the simpler steps, checked against the golden set.
- **B.** Remove human review from the pilot, since review is the most expensive part of each case.
- **C.** Ask the client to accept a lower accuracy target, so the pilot can run on the cheapest tier.
- **D.** Switch every step to the smallest tier at once, and accept whatever accuracy it gives.

**9.** Your repository's `.mcp.json` adds a Neon MCP server, and local sessions use it. A cloud thread in your Claude project can't see the Neon tools. What gives cloud threads MCP tools? *Choose one.*

- **A.** Moving the server from `.mcp.json` into `.claude/settings.json`, which cloud threads load.
- **B.** A line in CLAUDE.md naming the server, which cloud threads read and then connect to.
- **C.** The connectors on your claude.ai account, because cloud threads don't load `.mcp.json`.
- **D.** The server's URL set as a variable in the cloud environment, which threads read as MCP config.

**10.** At the end of a pilot, the provider found two risks the client had not asked about: one supplier's documents fail half the time, and review cost is higher than planned. What should the pilot report do? *Choose one.*

- **A.** Leave both risks out, since the client didn't ask and the pilot met its targets.
- **B.** Put both risks in an appendix for the engineers, and keep the summary to the targets the client set.
- **C.** Promise both will be fixed before go-live, without saying how or by when.
- **D.** State both risks plainly, with their evidence and what the provider will do about each.

### Answers

<details>
<summary>Open the answers only after you have answered all ten</summary>

**1. C.** A pilot is time-boxed and measured: success criteria are agreed first, so the result is a decision, not a feeling. (A) price does not give anyone numbers to decide on; (B) the firm's own work is what it needs evidence on; (D) without agreed measures, a longer pilot ends in the same argument. *Domain 4, Evaluation Design. Read:* [24.1 From a quality goal to a measure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/from-a-quality-goal-to-a-measure/)

**2. A.** Golden sets are written with the expert: real cases from the customer's work, with the customer's answers. (B) grading the worker against its own answers measures nothing; (C) the engineer's guess may not be the client's correct answer; (D) generic cases miss the client's own rules and suppliers. *Domain 4, Evaluation Design. Read:* [24.2 Golden sets, written with the expert](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/golden-sets/)

**3. B.** A new company is configuration, never code: one script creates it, and the same tests run with it included. (A) still a code change per client, with merge conflicts to match; (C) flags in code grow with every client and still need a deploy; (D) copies drift apart and every fix must be made many times. *Domain 2, Configuration and SDLC Integration. Read:* [30.5 Configuration that travels](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/configuration-that-travels/)

**4. B, D.** With a new tenant, prove isolation again with everyone present, and prove quality on the new tenant's own work. (A) unrelated to whether this company is set up correctly; (C) useful later, but it does not show the new company is isolated or served well. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [18.13 How do you prove companies stay apart?](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/proving-the-sign-in-keeps-companies-apart/)

**5. C.** New situations are held for a person with a reason. Held cases are evidence for the dream and for the pilot report. (A) a guess is not the client's rule and may move money wrongly; (B) moves money under a rule nobody approved, and the review comes a week late; (D) the client's rule for currency may not be today's rate. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)

**6. D.** Policy is per company and enforced in code; memory and prompts never hold a company's limits. (A) per-client code is the drift that onboarding as data avoids; (B) a prompt rule is not enforced and can leak to other clients; (C) shared memory reaches every client, and memory never sets policy. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/)

**7. A.** A pilot report gives the evidence a customer decides on: accuracy with its range, cost, margin, risks and what was learned. (B) cherry-picked runs are not evidence for a decision; (C) one number, still with no range, sample or cost; (D) a benchmark says nothing about the client's own work. *Domain 4, Evaluation Design. Read:* [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/)

**8. A.** Model choice is measured: test a cheaper tier per step on the golden set, and keep quality above the agreed bar. (B) review cost was not the problem, and it protects the client; (C) moves the client's bar instead of measuring which steps can use a cheaper tier; (D) accuracy may fall below the target the pilot must meet. *Domain 5, Model Tier Selection and Release Planning. Read:* [29.3 Tiers: quality, latency and cost](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tiers/)

**9. C.** Cloud threads skip `.mcp.json`; their MCP tools come from the claude.ai account's connectors. Checked against Anthropic's docs in December 2026. (A) cloud threads don't apply that file either; (B) CLAUDE.md is instructions, not a server list; (D) environment variables are not an MCP server list. *Domain 3, Claude Code Customization and Extension. Read:* [12.7 The same agent outside the app](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/outside-the-app/)

**10. D.** A pilot report includes risks and what was learned, with evidence, because the customer is deciding on the whole service. (A) hiding known risks breaks the trust the service is sold on; (B) the people deciding read the summary, so the risks are hidden where it matters; (C) a promise with no plan is not evidence. *PCDV-F only (From Skills to Income, not on CCDV-F). Read:* [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-24-pilot-for-a-new-company/` and pushed to your fork
- [ ] No secrets are committed
- [ ] Multan Wholesale was onboarded by the script, with any code change made general for every company
- [ ] `PILOT-PLAN.md` sets success criteria before the pilot, and `PILOT-REPORT.md` reports each one with its measured result
- [ ] Multan's golden set has 30 cases you confirmed, with results before and after the pilot
- [ ] Tenant isolation: the session matrix and cross-tenant suite pass with three companies, and nothing Multan's worker learned reached another company
- [ ] `eval-report.md`, `run.md`, `trace.png` and `portal.png` are committed
- [ ] **Practice questions:** you answered this step's ten practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-24-done` and pushed

## References

- [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/)
- [Selling the work](../docs/selling-the-work.md)

---

← [Step 23: Price the Outcome](../step-23-price-the-outcome/) · [Roadmap](../README.md#roadmap) · [Step 25: Capstone: A Self-Improving Worker, Sold as Work](../step-25-capstone-self-improving-worker/) →

# Step 23: Price the Outcome

Stockroom doesn't sell seats of software here. It sells closed supplier invoices, and it stands behind each one. In this step you turn the worker into that service: you define exactly what counts as one closed invoice, meter each one per company from the case record, bill it through Stripe in test mode with a monthly minimum, credit any invoice a customer disputes and Stockroom got wrong, and send each customer a weekly report of what was closed, what was held and what it cost.

> 🏬 **Stockroom's ask:** Price the service by the outcome the customer cares about, closed invoices, at a price that leaves Stockroom a healthy margin. Bill only what was really done, refund what was done wrong, and show each customer the proof every week.

> 🎓 **In a class?** This step is part of **class 18 of 20**, with step 24. Open the [class 18 workspace](../docs/classes/class-18.md) for the day's plan and prompts. In class: instructions 1 to 3. At home: instructions 4 to 6, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/). The four ways to earn, and what client work and a product each need first.
- [Why the value stays on your server](https://agentfactory.panaversity.org/from-skills-to-income/why-the-value-stays-on-your-server/). The check on who has paid stays on your server, and who pays for the model's reasoning.
- [How it works on Claude and on OpenAI](https://agentfactory.panaversity.org/from-skills-to-income/how-it-works-on-claude-and-openai/). How one server reaches customers on each platform.
- [Case 4: Friday's decision](https://agentfactory.panaversity.org/claude-and-chatgpt-2/case-4-nishas-month-end/fridays-decision/). Three ways to price the same month-end work. "Preparing got cheap. Being responsible for it did not."
- [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/). Goals measured over weeks, and the cost per finished outcome.
- [Selling the work](../docs/selling-the-work.md), this bootcamp's guide to AI-native services.

**Official docs:**

- [Stripe usage-based billing](https://docs.stripe.com/billing/subscriptions/usage-based) and [Recording usage](https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage-api).
- [Stripe testing](https://docs.stripe.com/testing). Test mode, test cards and test clocks.

## Why this step matters

Selling the work changes what you are responsible for. A software seat is paid for whether or not it helps. A closed invoice is paid for only if it was closed, and closed correctly. So the meter must count from the record of the work, not from the model's claims, and the price must cover the mistakes you agree to put right.

**Outcome as a service, in code.** Customers, in Shawn Kanungo's words, want to pay for "outcomes," and "you can charge way more for outcomes than software" ([Sell the work, not the software](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/#outcome-as-a-service-the-theme-of-this-book)). A price per closed invoice makes that idea exact, and your definition of one closed invoice is the book's [outcome contract](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/#the-outcome-contract): the defined result, its acceptance criteria, the evidence, who answers for mistakes, and the margin. The credit for invoices done wrong is the other half: an outcome you charge for is an outcome you answer for.

## Why this technology in an AI Worker: outcome metering from the case record

- **What it is.** A count of finished outcomes (closed invoices) per company, taken from the action ledger and the case record, and reported to Stripe as usage.
- **Why an AI Worker uses it.** The price follows the work done, which is what an AI-native service sells.
- **What it solves.** Billing for runs instead of results, disputes with no evidence, and margins nobody measured.
- **Alternatives.** Seats or plans (Part I step 20), billing per run or per token (passes your costs and your inefficiency to the customer), or a fixed monthly fee for a fixed volume.

## What you will learn

- Define one billable outcome precisely, with what doesn't count
- Meter outcomes per company from the ledger and case record, idempotently
- Bill through Stripe in test mode, with a monthly minimum and a price per invoice
- Credit a disputed invoice that Stockroom got wrong, with the evidence
- Compute the margin per company: price minus model, platform and human review cost
- Send a weekly report each customer can check
- Make your own design call (the price), defend it against Claude's challenge, and record who decided what

## What you will build

`PRICING.md` (what one closed invoice is: matched or resolved, its action dispatched and confirmed by the accounting system, not later reversed by Stockroom; what never counts: held invoices, duplicates caught, re-runs), and code that enforces it. An `outcomes` table filled from confirmed outbox rows, with an idempotency key per invoice; a daily job that reports each company's new outcomes to a Stripe meter (test mode) and a monthly minimum; a `disputes` page in the portal where the AP manager disputes a closed invoice, and a review that credits it if the evidence shows Stockroom was wrong; a weekly report per company (closed, held with reasons, disputed, credited, cost); and a `margin` report per company.

## Key concepts

- **Billable outcome**: The precisely defined result a customer pays for, here one closed invoice.
- **Meter from the record**: Counting outcomes from the ledger and the accounting system's confirmation, never from what the model said.
- **Monthly minimum**: A floor that covers the fixed cost of serving a customer.
- **Credit on dispute**: Putting right an outcome Stockroom got wrong, which is the accountability the price includes.
- **Gross margin per company**: The price, minus model, platform and human review costs, for each customer.

## Outline

1. What Stockroom actually sells
2. One closed invoice, defined
3. The meter, from the record
4. Stripe in test mode
5. Disputes and credits
6. The weekly report
7. Margin, per company

## Prerequisites

- [Step 22](../step-22-operate-the-service/)
- Part I step 20 (billing and distribution) is helpful

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 22 code.**

```text
Copy my step-22 code into step-23-price-the-outcome/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers, the R2 bucket and the hosted resources to step 23, create a Neon branch step-23 from step-22, and point everything at it. Run all tests and the eval.
```

**2. Your design call: the price.** The rails: only an outcome the accounting system confirmed is billed, never twice, and never to the wrong company. Yours: the monthly minimum, the price per invoice closed, the credit when Stockroom gets one wrong, and the target margin, checked against your step 20 cost report. A price is a decision you will have to defend to a customer. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-23: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on the price in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what my price earns at the smallest company's volume after model and review costs, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**3. Define the outcome and the price.**

```text
Read the From Skills to Income pages linked in this step and docs/selling-the-work.md. Help me write PRICING.md: exactly what counts as one closed invoice and what never counts, and the minimum, price per invoice, credit and target margin from my design call. Use my step 20 cost report to check the price leaves that margin at each company's volume. Wait for my approval.
```

**4. Meter from the record.**

```text
Add an outcomes table (org_id, invoice, idempotency key, confirmed time, under forced row-level security) filled only from outbox rows the mocked accounting system confirmed. Then a daily job that reports each company's new outcomes to a Stripe meter in test mode, safely on retry, with the monthly minimum on the subscription. Keep every Stripe key in secrets. Add tests: a re-run never bills twice, a held invoice never bills, and one company's outcomes can never be billed to another.
```

**5. Disputes and credits.**

```text
Add a disputes page for the AP manager: dispute a closed invoice with a reason. A review compares the TriageResult, the original file and the action with the reason, and when Stockroom was wrong it issues a Stripe credit and records it, and when it wasn't, explains why with the evidence. Every dispute feeds the next dream as an observation.
```

**6. Report and margin.**

```text
Add a weekly report per company in the portal and as an email draft (not sent): invoices closed, held with reasons, disputed and credited, and the bill so far. Then a margin report per company: price billed, minus model cost (from traces), platform cost (an estimate from my Cloudflare and Neon usage) and human review minutes at a rate I set. Run a simulated month with Stripe test clocks, and write run.md for the billing run.
```

## Testing targets

- Metering tests: no double billing, no billing for held invoices, no cross-company billing
- A simulated month in Stripe test mode, with one dispute credited

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Eleven scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 23` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A firm sells a recruiting worker "per qualified candidate". Clients dispute the bills because the firm and the client mean different things by "qualified". What should the firm have written first? *Choose one.*

- **A.** A precise definition of the billable outcome, including what never counts, agreed with the client.
- **B.** A longer contract, so the client can't change suppliers while the disputes are settled.
- **C.** A higher price per candidate, so that disputed candidates are covered by the margin earned on the undisputed rest.
- **D.** A per-seat price instead, since seats are easier to count than outcomes and cause no disputes.

**2.** A worker bills per closed case. A developer suggests counting outcomes from the worker's final message, which says "case closed" when it finishes. Why is this a poor meter? *Choose one.*

- **A.** The final message is too long, so parsing it for the word "closed" will be slow on busy days.
- **B.** The model may close cases in a different language, so the word "closed" will not always appear.
- **C.** The final message is sent before the case is reviewed, so counting must wait one extra day.
- **D.** The model's words are not proof; count from the ledger and the other system's confirmation.

**3.** A daily job reports each client's new outcomes to a billing meter. The job crashed halfway and was re-run, and some clients were billed twice. What design prevents this? *Choose one.*

- **A.** A manual check of each client's bill before it is sent, comparing it with last month's total.
- **B.** A rule that re-runs always start from the first client, so the order of events stays the same.
- **C.** An idempotency key per outcome sent with each meter event, so a repeated event is counted once.
- **D.** A job that runs only once a week, so there are fewer runs that can crash and be re-run.

**4.** A pricing analyst finds one client's gross margin is negative while the others are healthy. The client's invoices are long, multi-page scans. Which two figures should the analyst look at first? *Choose two.*

- **A.** The number of users the client has signed up to the portal.
- **B.** The model's token cost per closed outcome for that client.
- **C.** The minutes of human review spent per outcome for that client.
- **D.** The client's share of the provider's total revenue.

**5.** Your repository's `.claude/settings.json` sets `env` with `STRIPE_TEST_MODE=1`. Local sessions see it, but a cloud thread in your Claude project doesn't. Where should that variable be set for cloud threads? *Choose one.*

- **A.** In `.claude/settings.local.json`, which cloud threads load in place of the shared file.
- **B.** In project memory, which cloud threads load as environment variables when they start.
- **C.** In the project instructions, as a line saying `export STRIPE_TEST_MODE=1`.
- **D.** In the cloud environment the threads use, since they skip the `env` in that file.

**6.** A client disputes a billed outcome: the worker closed a claim that was later found to be wrong. What does a sound dispute process do? *Choose one.*

- **A.** Asks the worker whether it made a mistake, and credits the outcome if it agrees it did.
- **B.** Reviews the evidence, credits the outcome if the provider was wrong, and records the reason.
- **C.** Credits the outcome only if the client reported the error within the contract's seven-day window.
- **D.** Refunds every dispute at once without review, since arguing with clients damages the relationship.

**7.** A team stores the billing provider's secret key in the worker's environment, so the worker can call the billing API when it closes a case. What is the better design? *Choose one.*

- **A.** Move the key to a separate billing job with a narrow key; the worker only writes outcomes.
- **B.** Keep the key in the worker but encrypt it at rest, so it can't be read even if the logs or the environment are leaked.
- **C.** Put the key in a vault the worker reads at run time, so it never sits in the environment or the code.
- **D.** Keep the key in the worker, and have the billing job re-check each charge against the ledger.

**8.** A sales lead wants to price a worker at 40% below the client's current cost per case, "so the deal is easy". Which figure should the provider check before agreeing? *Choose one.*

- **A.** The number of features the worker offers, so the client sees good value for the lower price.
- **B.** Its own cost per outcome, including model, platform and review, so the price still leaves a margin.
- **C.** The price of competing software licences, so the worker looks cheaper than any tool on the market.
- **D.** The client's current staff headcount, so the provider can show how many jobs the worker replaces.

**9.** A client asks why they should pay per outcome when they could buy the same model's subscription for a fixed monthly fee. What is the strongest answer? *Choose one.*

- **A.** The subscription doesn't allow business use, so the client would break its terms by using it.
- **B.** The provider's model is more capable than the one in the public subscription, because it is tuned for the client's work.
- **C.** The outcome price is always cheaper than any subscription, whatever the client's volume.
- **D.** The outcome price buys finished, checked work with accountability, not model access.

**10.** A provider's weekly report to each client shows only the number of outcomes billed. Clients keep asking why some cases were not billed. What should the report add? *Choose one.*

- **A.** A chart of the worker's model usage per day, so the client can see how hard it worked.
- **B.** A longer explanation of how the pricing model works, sent with every weekly report.
- **C.** Cases held with reasons, disputed and credited, beside the cases closed and their cost.
- **D.** The full transcript of every run, so the client can read why each case was handled as it was.

**11.** A provider prices its AP worker at $1.50 per closed invoice. A small client closes 40 invoices a month, but onboarding, review and support for that client cost far more than $60. What fixes this? *Choose one.*

- **A.** A monthly minimum that covers the fixed cost of serving a client, alongside the price per invoice.
- **B.** A higher price per invoice for every client, so the small clients' losses are covered by the large ones.
- **C.** Dropping review and support for small clients, so that each costs no more to serve than it pays.
- **D.** Turning away clients with fewer than 500 invoices a month, since only large clients can be profitable.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. A.** Selling the work starts with a precise billable outcome, including what does not count, so both sides count the same thing. (B) locking the client in does not settle what was bought; (C) a vague definition still produces disputes, whatever the price; (D) it drops the outcome model rather than defining the outcome. *PCDV-F only (From Skills to Income, not on CCDV-F). Read:* [Sell the work, not the software](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/)

**2. D.** Meter from the record: an outcome counts only when the ledger and the downstream system confirm it, never on the model's say-so. (A) speed is not the problem; the message is not a record of what happened; (B) a translation fix still bills on what the model said; (C) waiting a day still counts the model's claim, not a confirmed result. *PCDV-F only (From Skills to Income, not on CCDV-F). Read:* [Why the value stays on your server](https://agentfactory.panaversity.org/from-skills-to-income/why-the-value-stays-on-your-server/)

**3. C.** Metering is at-least-once like any integration, so each outcome carries a stable key and the meter counts it once. (A) a person may miss a small duplicate, and it doesn't scale; (B) order does not stop the same event being counted twice; (D) a weekly job can still crash and double-count when re-run. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**4. B, C.** Gross margin per company is price minus model, platform and human costs; long scans drive model and review cost up. (A) users do not drive the cost of closing an outcome; (D) revenue share says nothing about why this client costs more. *Domain 5, Cost Diagnosis and Optimization. Read:* [29.6 Reading a usage report](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/reading-a-usage-report/)

**5. D.** Cloud threads skip `.claude/settings.json` hooks, permissions and `env`; set variables and secrets in the cloud environment. Checked against Anthropic's docs in December 2026. (A) that file is personal and git-ignored, so not in the clone; (B) memory is notes Claude reads, not variables; (C) instructions are text for Claude, not the shell's environment. *Domain 3, Claude Code Customization and Extension. Read:* [12.7 The same agent outside the app](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/outside-the-app/)

**6. B.** Accountability is part of the price: disputes are reviewed on evidence, and credits are given where the provider was wrong. (A) the worker would be judging its own work; (C) decides by a deadline instead of by evidence of whether the provider was wrong; (D) pays out for disputes the evidence doesn't support. *PCDV-F only (From Skills to Income, not on CCDV-F). Read:* [Sell the work, not the software](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/)

**7. A.** Credentials go to the narrowest component that needs them; the worker that reads untrusted documents never holds the billing key. (B) the worker can still use it, and a hijacked run can too; (C) the worker still holds the key at run time, so a hijacked run can use it; (D) checks after the fact, while the key stays in the place most exposed to untrusted text. *Domain 7, API Key and Credential Handling. Read:* [23.9 Who is the worker acting as?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/three-identities-never-one/)

**8. B.** Price from the value of the work, and check it against your own cost per outcome so the business survives. (A) features don't show whether the provider makes money; (C) software prices are not the cost of doing the work; (D) headcount does not tell the provider whether the price covers its cost. *Domain 5, Cost Diagnosis and Optimization. Read:* [29.9 Token budgets, and quantifying a saving](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/token-budgets-and-a-saving/)

**9. D.** Selling the work means the client pays for outcomes and accountability; the value stays in the provider's system, not in the model. (A) a weak, likely wrong claim that avoids the real difference; (B) the client may well have the same model; capability is not the product; (C) not true at every volume, and price is not the main point. *PCDV-F only (From Skills to Income, not on CCDV-F). Read:* [Why the value stays on your server](https://agentfactory.panaversity.org/from-skills-to-income/why-the-value-stays-on-your-server/)

**10. C.** A report built from the records shows what was closed, held, disputed and credited, so the bill explains itself. (A) effort is not what the client asked about; (B) it repeats the rules without showing what happened to their cases; (D) far too much to read, and not a summary of outcomes. *PCDV-F only (From Skills to Income, not on CCDV-F). Read:* [How it works on Claude and on OpenAI](https://agentfactory.panaversity.org/from-skills-to-income/how-it-works-on-claude-and-openai/)

**11. A.** A monthly minimum covers the fixed cost of serving each customer, while the price per invoice pays for the work. (B) overcharges large clients to cover small ones, and may lose them; (C) review is part of what the client pays for; (D) gives up customers that a minimum would make profitable. *PCDV-F only (From Skills to Income, not on CCDV-F). Read:* [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-23-price-the-outcome/` and pushed to your fork
- [ ] No secrets are committed, and Stripe is in test mode only
- [ ] `PRICING.md` defines one closed invoice and what never counts, and the code enforces it
- [ ] Outcomes are metered from confirmed records, and a re-run never bills twice
- [ ] A disputed invoice that Stockroom got wrong is credited, with the evidence recorded
- [ ] NOTES.md states the margin per company for the simulated month
- [ ] Tenant isolation: outcomes, invoices, disputes and credits are per company, and one company can never be billed for, or see, another's outcomes
- [ ] `run.md`, `trace.png` and `portal.png` show the billing run and the weekly report
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-23-done` and pushed

## References

- [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/)
- [Stripe usage-based billing](https://docs.stripe.com/billing/subscriptions/usage-based)

---

← [Step 22: Operate the Service](../step-22-operate-the-service/) · [Roadmap](../README.md#roadmap) · [Step 24: A Pilot for a New Company](../step-24-pilot-for-a-new-company/) →

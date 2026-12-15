# Step 21: The Review Desk

A service that sells closed invoices is accountable for each one, so a person must check the work, not just approve the risky actions before they happen. In this step you build Stockroom's review desk: a sample of closed invoices from every company is checked by a reviewer against the original file and the ledger, every finding is recorded with a reason, and corrections flow back to the worker as observations for the next dream. The sample grows when the error rate rises and shrinks when the work has earned it.

> 🏬 **Stockroom's ask:** Customers are paying Stockroom to be responsible for their invoices. Stockroom needs its own people to check a fair share of the work every week, catch what the worker got wrong before the customer does, and show each customer how often that happens.

> 🎓 **In a class?** This step is part of **class 17 of 20**, with step 22. Open the [class 17 workspace](../docs/classes/class-17.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instructions 5 and 6, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [Agree the checks](https://agentfactory.panaversity.org/managing-ai-workers/the-review-contract/agree-the-checks/). What a reviewer checks, written down before the work starts.
- [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/). Checks, feedback and stopping, with nobody there.
- [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/). How a correction becomes a lesson only through the gate.
- [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/). Who the worker reports to, and goals measured over weeks.
- [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/). Reviewers who rubber-stamp, and lessons learned from the wrong feedback.
- [Automating Repeatable Processes with AI: controls and gates](https://agentfactory.panaversity.org/automating-repeatable-processes/controls-and-gates/), a case study for FDEs and AI-native startup founders. A stricter version of this step's idea: there a review gate relaxes to sampling only after a run of clean audits and goes back to checking everything after any miss, while your review desk grows and shrinks its sample with the error rate. Compare the two when you choose your thresholds.

**Official docs:**

- [Neon row-level security](https://neon.com/docs/guides/row-level-security). Reviewers are Stockroom staff, so their access across companies must be explicit and recorded.
- [Cloudflare Workflows](https://developers.cloudflare.com/workflows/). The weekly sampling job.

## Why this step matters

Approvals stop a bad action before it happens, but most mistakes in AP are quiet: the right supplier, a slightly wrong amount, a credit line missed. Only checking finished work finds those. A sampled review is also how Stockroom earns the right to say "first time right 98%" to a customer, because the number comes from people who looked, not from the worker grading itself.

## Why this technology in an AI Worker: a sampled review queue

- **What it is.** A weekly job that picks closed invoices per company (at random, plus every invoice the risk rules flag), a queue of them in the portal for Stockroom reviewers, and a `reviews` table of findings tied to the case record.
- **Why an AI Worker uses it.** The worker closes far more invoices than people can check, so the checking must be a fair, measured sample, sized by risk.
- **What it solves.** Errors the customer finds first, accuracy claims nobody can back, and corrections that never reach the worker.
- **Alternatives.** Reviewing everything (safe, but the service then costs what a clerk costs), reviewing nothing (until a customer complains), or the judge alone (useful as a first pass, never the final word on money).

## What you will learn

- Write a review contract: what a reviewer checks, and what counts as an error
- Sample closed invoices per company, at random and by risk, and size the sample from the error rate
- Give Stockroom reviewers access across companies that is explicit, minimal and recorded
- Record each finding with a reason, and correct the case through the action layer
- Feed every correction to the next dream as an observation, never straight into memory
- Measure the error rate per company with a confidence range, and check the judge against reviewers
- Make your own design call (how much the review desk samples), defend it against Claude's challenge, and record who decided what

## What you will build

`REVIEW.md`, the review contract (what is checked, error types, the sampling rule). A `reviewer` role for Stockroom staff, separate from every company's roles, whose access to a company's cases is granted per review item and written to the case record. A weekly `ReviewSample` Workflow that picks closed invoices per company (a random share, plus every invoice over a threshold, from a new supplier, or touched by a newly promoted lesson) into a `review_queue`. A review page that shows the original file, the TriageResult, the action and the case history side by side, with outcomes *correct*, *minor error* and *wrong*. A *wrong* finding opens a correction through the action layer, tells the company's AP manager, and becomes an observation for the dream. A weekly `quality` report per company: error rate with its range, sample size, and how often the step 8 judge agreed with the reviewer.

## Key concepts

- **Review contract**: The written list of what a reviewer checks and what counts as an error.
- **Sampled review**: Checking a fair share of finished work instead of all of it.
- **Risk-based sampling**: Checking more of the work most likely to be wrong.
- **Correction**: Putting a wrong outcome right through the action layer, with the reason recorded.
- **Judge agreement**: How often the automated judge reached the same verdict as the reviewer.

## Outline

1. Approvals before, reviews after
2. The review contract
3. Who may review, and how it's recorded
4. Picking the sample
5. The review page
6. From a finding to a correction to a lesson
7. Error rates a customer can trust

## Prerequisites

- [Step 20](../step-20-always-on-worker/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 20 code.**

```text
Copy my step-20 code into step-21-the-review-desk/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers, the R2 bucket and the hosted resources to step 21, create a Neon branch step-21 from step-20, and point everything at it. Run all tests and the eval.
```

**2. Your design call: how much the review desk samples.** The rails: a reviewer opens only queued cases, every open is recorded, and a correction goes through the action layer. Yours: the sampling rule per company: what share is sampled at random, which risk rules always pull an invoice in (a new supplier? a large amount? a lesson just promoted?), and how the sample grows or shrinks with the error rate. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-21: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on how much the review desk samples in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me how many invoices a month my rule samples at the smallest company, and whether that is enough to measure an error rate, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**3. Write the review contract.**

```text
Read the book page "Agree the checks" and lessons 31.6 and 31.12. Help me write REVIEW.md for Stockroom's review desk: what a reviewer checks on a closed invoice, the error types (wrong amount, wrong supplier, missed credit, wrong action, should have been held), the sampling rule from my design call, and what happens after a wrong finding. Then plan a reviewer role for Stockroom staff whose access to each company is granted per review item and recorded. Wait for my approval.
```

**4. The sample and the queue.**

```text
Add the reviewer role, a review_queue and a reviews table with org_id under forced row-level security, and a weekly ReviewSample Workflow that fills the queue per company by the rule in REVIEW.md. A reviewer can open a queued case only, and every open is written to the case record. Add tests: a reviewer can't open a case that isn't queued, a company's own users can't see the queue, and the sample for one company never includes another's invoices.
```

**5. The review page and corrections.**

```text
Add a review page: the original file, the TriageResult, the action and the case history side by side, and outcomes correct, minor error or wrong, each with a reason. A wrong finding opens a correction through the action layer (with the company's approval where policy requires it), tells the AP manager in the portal, and writes an observation for the next dream. The reviewer must have no way to change memory directly.
```

**6. Measure quality.**

```text
Seed a month of closed invoices on the step-21 branch with known errors I choose, run two weekly samples, and review them. Write a quality report per company: error rate with a confidence range, sample size, judge agreement with the reviewer, and how the next sample size changed. Then run a dream and show that a correction became a candidate lesson that went through the step 19 gate. Write eval-report.md and run.md for one wrong finding, from review to correction to lesson.
```

## Testing targets

- Reviewer access tests: queued cases only, recorded, never across companies by accident
- A wrong finding that becomes a correction and a candidate lesson through the gate

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Ten scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check all ten against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 21` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** An insurer's claims worker closes 4,000 claims a month. A team lead suggests a person checks every tenth claim, picked by claim number. Which sampling rule finds more errors for the same effort? *Choose one.*

- **A.** Only the largest claims each month, since those carry the most money if they are wrong.
- **B.** A random share of all claims, plus every large, new-party or new-lesson claim.
- **C.** Only the claims the worker marked as low confidence, since those are the ones most likely to be wrong and worth a look.
- **D.** Every tenth claim by number, as suggested, since a fixed rule is fair and easy to explain.

**2.** A reviewer checked 50 of a company's closed invoices this week and found 2 wrong. The account manager wants to tell the client "our error rate is 4%". What should the weekly report say instead? *Choose one.*

- **A.** The 4% with its range and the sample size, since 2 in 50 is consistent with a wide range of true rates.
- **B.** Nothing until the sample reaches 1,000 invoices, so that the rate is precise enough before the client or anyone sees it.
- **C.** 0%, since both errors were corrected before the client noticed them, so no wrong invoice reached the client.
- **D.** Exactly 4%, since the sample was random and so it gives the true error rate for the week.

**3.** A team uses a model as a judge to grade the worker's output, and people review a sample of the same items. Which number tells the team whether it can trust the judge on the rest? *Choose one.*

- **A.** How often the judge gives the same verdict when it grades an item twice.
- **B.** How often the judge gave a passing grade across every item it graded.
- **C.** How often the judge's verdict matched the reviewer's on the same items.
- **D.** How long the judge took to grade each item compared with the reviewer.

**4.** Reviewers at a service firm sort what they find as "bad" or "fine". The dream can't learn much from it and the managers can't see trends. What should the review contract add? *Choose one.*

- **A.** A free-text comment box for each item, so reviewers can explain every finding fully.
- **B.** More reviewers per item, so that every item is judged by at least three people and the majority verdict is kept.
- **C.** A score from 1 to 10 for each item, so reviewers can say how bad each problem was.
- **D.** Named error types, each with a definition, so findings can be counted and traced to a cause.

**5.** A reviewer at the service provider needs to see one client company's closed case. The provider's staff have no role in that company's account. What access design fits best? *Choose one.*

- **A.** A reviewer role whose access to a case is granted per review item and written to the case record.
- **B.** A permanent admin role in every client company, so reviewers never have to wait for access.
- **C.** A copy of each sampled case sent to the reviewer by email, so no access to the system is needed.
- **D.** A shared login for the review team, kept in a password manager and rotated every month.

**6.** A reviewer finds that a closed invoice was paid to the wrong supplier account. Which two things should happen next? *Choose two.*

- **A.** A new rule in the system prompt naming the wrong account.
- **B.** A direct edit to the payment row, so the books show the right supplier.
- **C.** An observation for the dream, so the cause can become a lesson.
- **D.** A correction through the action layer, with the reason recorded.

**7.** A worker's error rate on reviewed items has risen for three weeks. The review queue shows most errors are on invoices touched by one lesson promoted a month ago. What is the best response? *Choose one.*

- **A.** Retrain the judge on this month's errors, so it catches them before they reach the client.
- **B.** Roll back that lesson and open a candidate to fix its cause through the promotion protocol again.
- **C.** Switch the worker to a larger model, since a stronger model may avoid the lesson's mistakes.
- **D.** Raise the share of invoices a person reviews, so errors are caught before the client sees them, until the rate falls back.

**8.** A team asks whether it can stop the human review desk now that its model judge agrees with reviewers 92% of the time. What is the soundest answer? *Choose one.*

- **A.** Keep reviewing every item by hand, since a judge can never be trusted on any item at all.
- **B.** Keep a smaller sampled review, so the judge stays calibrated and new errors show.
- **C.** Stop it only for the largest clients, since their invoices are the most likely to be checked by their own finance teams.
- **D.** Stop it, since 92% agreement means the judge is as good as the reviewers on every item.

**9.** Your project has a `release` skill that tags a version and publishes the worker. You want it to run only when you type `/release`, never because Claude decided a release seemed useful. What do you change? *Choose one.*

- **A.** Add `disable-model-invocation: true` to the skill's frontmatter, so only you can start it.
- **B.** Rewrite its description to say "never use this unless the user asks", so Claude avoids it.
- **C.** Move the skill into `~/.claude/skills/`, where Claude can see it but never run it on its own.
- **D.** Add the skill to the permission deny list, and allow it again by hand each time you want to release.

**10.** A cloud thread in your Claude project works for hours on the capstone. Midway, its sandbox can't resume, and the thread carries on from a fresh clone. What protects the work done so far? *Choose one.*

- **A.** A Remote Control link to your Mac, which keeps a local copy of the cloud thread's files.
- **B.** The project conversation, which can replay the thread's edits from its history.
- **C.** Having the thread commit and push its work in progress to its branch as it goes.
- **D.** Project memory, which keeps a copy of every file that the thread has changed so far.

### Answers

<details>
<summary>Open the answers only after you have answered all ten</summary>

**1. B.** Risk-based sampling: a random share keeps the error rate honest, and extra checks go where errors are most likely or most costly. (A) with no random share, errors in ordinary claims are never measured; (C) the worker's own confidence misses the errors it is sure about; (D) a fixed pattern misses the riskiest work and can be predicted. *Domain 4, Evaluation Design. Read:* [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/)

**2. A.** Metrics you can defend give a rate with its range and sample size, so nobody reads a small sample as more certain than it is. (B) the client needs a measure now, stated honestly with its range; (C) a corrected error was still an error in the work; (D) a small random sample still gives an estimate, not the exact rate. *Domain 4, Evaluation Design. Read:* [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/)

**3. C.** A judge is calibrated against human labels; agreement on the sampled items says how far its other verdicts can be trusted. (A) a judge can be consistently wrong; consistency is not agreement with people; (B) a high pass rate may mean a lenient judge, not a good one; (D) speed says nothing about whether its verdicts are right. *Domain 4, Evaluation Design. Read:* [24.5 Calibrating the judge against human labels](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/calibrating-the-judge/)

**4. D.** A review contract names what is checked and the error types, so each finding points at a cause the team can fix. (A) free text is hard to count or group into trends; (B) more people saying "bad" still doesn't name what went wrong; (C) a number without a named type still can't be traced to a cause. *Domain 4, Failure-Mode Diagnosis. Read:* [24.7 Naming the failure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/naming-the-failure/)

**5. A.** Least privilege: access to one case, for one review, recorded where the company can see it. (B) standing access to every company is far wider than one review needs; (C) it copies client data out of the governed system; (D) a shared login hides who saw what. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [28.4 Least privilege for tools, data and network](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/least-privilege/)

**6. C, D.** A wrong finding is fixed through the same gated layer as any action, and it feeds the learning loop. (A) the prompt is not where a fix to one case or a lesson belongs; (B) it bypasses the gates and leaves no reason. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/)

**7. B.** Review findings can point at a cause; a rollback removes a bad lesson in one step, and the protocol tests its replacement. (A) the cause is the lesson, not the judge; (C) the lesson still steers every run, whichever model reads it; (D) more review measures the harm but leaves its cause in place. *Domain 4, Failure-Mode Diagnosis. Read:* [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)

**8. B.** A judge stays trusted only while it is checked against people; a sampled review keeps that check and finds new failures. (A) a calibrated judge can take most of the load, with sampling kept; (C) large clients carry the most risk, so they need review most; (D) agreement on old items says nothing about new error types. *Domain 4, Evaluation Design. Read:* [24.5 Calibrating the judge against human labels](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/calibrating-the-judge/)

**9. A.** `disable-model-invocation: true` keeps a skill as a command you start with `/name` while Claude can't invoke it on its own; a line in a description only lowers the odds. Checked against Anthropic's docs in December 2026. (B) a description guides the model; it doesn't stop it invoking the skill; (C) a personal skill is just as invocable by Claude; (D) blocks you as well as Claude, and needs a settings change for every release. *Domain 3, Claude Code Customization and Extension. Read:* [16.4 Who starts a skill: you or the agent](https://agentfactory.panaversity.org/building-ai-workers/skills-and-plugins/commands-and-who-may-start-them/)

**10. C.** A cloud thread's sandbox pauses between turns; if it can't resume, the thread restarts from a fresh clone and uncommitted changes can be lost. Checked against Anthropic's docs in December 2026. (A) Remote Control runs threads on your computer; it backs nothing up; (B) it doesn't hold or replay a thread's file changes; (D) memory keeps notes, not your working files. *Domain 3, Claude Code Operation. Read:* [12.6 Many sessions at once: a coordinator, threads and side chats](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/many-sessions/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-21-the-review-desk/` and pushed to your fork
- [ ] No secrets are committed
- [ ] `REVIEW.md` defines what is checked, the error types and the sampling rule
- [ ] Every reviewer's access to a case is granted per review item and recorded in the case record
- [ ] A wrong finding is corrected through the action layer, and reaches memory only through the promotion gate
- [ ] The quality report gives an error rate with its range per company, and judge agreement
- [ ] Tenant isolation: the review queue, findings and corrections are per company, a company's users can't see the queue, and the cross-tenant suite passes
- [ ] `eval-report.md`, `run.md`, `trace.png` and `portal.png` show one wrong finding from review to lesson
- [ ] **Practice questions:** you answered this step's ten practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-21-done` and pushed

## References

- [Agree the checks](https://agentfactory.panaversity.org/managing-ai-workers/the-review-contract/agree-the-checks/)
- [Chapter 31. Self-Improving AI Workers](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/)

---

← [Step 20: The Always-On Worker](../step-20-always-on-worker/) · [Roadmap](../README.md#roadmap) · [Step 22: Operate the Service](../step-22-operate-the-service/) →

# Step 08: Golden Sets, Judges and Failure Modes

"It looked right" is not a measure. In this step you measure the AP worker: a golden set of invoices whose right answer a person has checked, code checks for everything code can decide, a model judge for what it can't, checked against a person's own grades before you trust it, and a name for every failure by its cause. The eval runs in CI, and from now on no change to the worker is accepted without its report.

> 🏬 **Stockroom's ask:** Stockroom will sell closed invoices and stand behind each one. Before it signs a customer, it needs a number for how often the worker is right, which mistakes it makes, and proof that a change doesn't make it worse.

> 🎓 **In a class?** This step is part of **class 7 of 20**. Open the [class 7 workspace](../docs/classes/class-07.md) for the day's plan and prompts. In class: instructions 1 to 4. At home: instructions 5 and 6, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [24.1 From a quality goal to a measure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/from-a-quality-goal-to-a-measure/). Turning what the AP expert says about quality into a check, a set of cases and a number.
- [24.2 Golden sets, written with the expert](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/golden-sets/). Which cases belong in the set, who may write one, and where the set lives.
- [24.3 Behavioral checks and regression tests in CI](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/checks-and-regression-tests-in-ci/). What code can check on every pull request, and why code stays the gate.
- [24.4 LLM-as-judge: a rubric and a separate model](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/llm-as-judge/). A second model for what code can't check, and why its mark is never the gate.
- [24.5 Calibrating the judge against human labels](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/calibrating-the-judge/). Measuring the judge against a person's marks before its marks count.
- [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/). What the eval's number must carry before anyone can trust it.
- [24.7 Naming the failure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/naming-the-failure/). Six names for a failed answer, read from its trace.
- [24.8 Integration layer or model output](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/integration-layer-or-model-output/). Telling a fault in your code from a fault in what the model wrote.
- [24.9 Recovering by cause, not symptom](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/recovering-by-cause/). Fixing the cause, rerunning the whole set, and keeping the failure as a new case.
- [22.6 What ends a run, and is its answer good enough?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-counts-as-done/). An acceptance check is a different thing from a limit.
- [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/). A check by code, before a person.
- [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/). The golden set as the regression run every lesson must pass, which you build in step 19.
- [Chapter 31 reference: How do you know it works?](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-do-you-know-it-works). What to compare, how to keep it fair, and what to measure.

**Official docs:**

- [Define success criteria and build evaluations](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests). Code-graded, model-graded and human-graded evals.
- [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents). Anthropic's guide to evaluating agents.
- [Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing). Running a whole eval at lower cost.

## Why this step matters

Everything after this step changes the worker: new prompts, new context, new architecture, guardrails, cheaper models and, in steps 17 to 19, lessons it learns by itself. Each change needs a fixed set of cases to prove it helped and broke nothing. Without a golden set, a self-improving worker is just a worker that changes.

## Why this technology in an AI Worker: a golden set with a checked judge

- **What it is.** A fixed set of cases, each with the answer a person checked, scored by code where code can decide and by a model judge where it can't.
- **Why an AI Worker uses it.** A worker's quality is a rate across many cases, not one good demo, and it moves every time the worker changes.
- **What it solves.** Changes that feel better but are worse, and a judge that agrees with itself rather than with your client.
- **Alternatives.** Hand review of each run (doesn't scale), production metrics alone (too late), or an eval platform (fine, but keep your cases and grades in your repo).

## What you will learn

- Build a golden set from real-looking cases, with the right answer checked by a person
- Score what code can decide (match, mismatch, the reason code, the amount) with code
- Use a model judge for the rest, and check it against a person's grades before trusting it
- Name each failure by its cause, and count failures by name
- Keep a sealed holdout set that nothing is ever tuned on, so a better score means the worker generalises, not that it learned the test
- Run high-risk cases more than once, because the same case can pass once and fail the next time
- Run the eval in CI and fail the build when it falls below its target
- Make your own design call (the release target), defend it against Claude's challenge, and record who decided what

## What you will build

`step-08-golden-sets-and-judges/evals/`: a golden set of at least 40 invoice cases across both companies (every planted problem from step 1, plus new ones), each with its expected decision, reason code and notes, checked and signed off by you in `golden/README.md`, plus a sealed **holdout set** of at least 12 more cases in `evals/holdout/`, which no prompt, lesson or fix is ever developed against. `npm run eval` runs the worker on each case on a fresh Neon branch, scores decisions and amounts by code, scores the clarity of the reason sent to the clerk with a judge whose agreement with your own grades on 20 cases is reported, runs each high-risk case (one that marks an invoice ready to pay or applies a credit) several times, and writes `eval-report.md`: accuracy per decision, the pass rate of each high-risk case, failures by named cause, cost per case, and the holdout score reported on its own. A CI workflow runs it on each push and fails below your target.

## Key concepts

- **Golden set**: Cases with an answer a person checked, kept fixed so runs can be compared.
- **Code check**: A score that code decides, such as "the decision is mismatch and the reason is price".
- **Model judge**: A model that grades what code can't, trusted only as far as it agrees with people.
- **Judge agreement**: How often the judge's grade matches a person's on the same cases.
- **Holdout set**: Checked cases kept apart from all development work, run only to report a score, so improvement is measured on work the worker was never tuned on.
- **Repeated run**: The same case run several times, because a model's answer can change from run to run; a high-risk case is judged by its pass rate.
- **Failure mode**: A named cause of failure, such as "matched the wrong purchase order" or "missed a duplicate".

## Outline

1. Why "it looked right" isn't a measure
2. Choosing the cases
3. Checking the answers yourself
4. Scoring by code
5. A judge, checked against you
6. Naming every failure
7. The eval in CI

## Prerequisites

- [Step 7](../step-07-schedules-webhooks-and-loops/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 7 code.**

```text
Copy my step-07 code into step-08-golden-sets-and-judges/, skipping README.md, NOTES.md, run.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers and hosted resources to step 8, create a Neon branch step-08 from step-07, and point everything at it. Run all tests.
```

**2. Plan the golden set.**

```text
Read the Anthropic evals docs and the Chapter 31 reference section "How do you know it works?". Plan a golden set of at least 40 AP cases across both companies: every planted problem from step 1, normal matches, and harder cases (a partial delivery, a credit on a supplier's own form, a currency rounding difference). For each case, plan what code can score and what needs a judge. Wait for my approval.
```

**3. Build the cases, then I check them.**

```text
Write the cases in evals/golden/ with seed data, the expected decision, reason code and amount, and a short note. Then list them for me one by one so I can confirm or correct each answer, and record my sign-off in evals/golden/README.md. Don't mark any case checked that I didn't confirm. Then do the same for at least 12 holdout cases in evals/holdout/, which I write and check separately. Holdout cases are never shown to you or used to change a prompt, a tool or a lesson: from now on the eval reads them only to report a separate holdout score, and nothing that writes the worker's prompts or memory may read that folder.
```

**4. Score by code and by a checked judge.**

```text
Write npm run eval: it seeds each case on a fresh Neon branch, runs the worker, and scores the decision, reason code and amount by code. For the clarity of the message to the clerk, add a model judge with a written rubric. Then show me 20 of the clerk messages, take my own grades, and report the judge's agreement with me. If agreement is below 80 percent, improve the rubric with me and check again.
```

**5. Your design call: the release target.** The rail: the eval runs in CI, and a release below target is refused. Yours: the targets. Paying a wrong invoice costs Stockroom far more than holding a right one for a person, so one accuracy number may not be enough. Set a target for each decision, and say which mistakes must never happen at all. A model can answer the same case differently from one run to the next, so also decide how many times each high-risk case runs and how many failures among those runs, if any, you accept. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-08: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on the release target in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me how many wrongly paid invoices a month my targets allow at Karachi Foods' volume, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**6. Name the failures and report.**

```text
Give every failure a named cause from a short list we agree on. Run each high-risk case the number of times my design call sets. Write eval-report.md: accuracy per decision, the pass rate of each high-risk case, failures by cause with one example each, judge agreement, cost per case and total, and the holdout score on its own line, with no holdout case's details. Use the Batch API where it lowers the cost. Then add a CI workflow that runs the eval on push with a test key from repository secrets, and fails below the targets from my design call, kept in evals/target.json. Add a secret scan to the same workflow (for example, gitleaks) that fails the build if any committed file holds a key, a token or a connection string.
```

## Testing targets

- `npm run eval`, locally and in CI
- Judge agreement with your own grades
- The holdout score, reported apart from the development score
- The pass rate of each high-risk case over repeated runs

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Fourteen scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 8` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A tax firm builds a golden set for its return-review worker. To save the senior reviewer's time, the developer runs the current worker on 50 returns and saves its answers as the expected answers. What is wrong with this set? *Choose one.*

- **A.** The expected answers come from the model under test, not from the expert.
- **B.** The answers should be saved in a spreadsheet outside the repository, so that developers can't edit them to make a release pass.
- **C.** Fifty cases is too few; a golden set needs at least a thousand returns to be worth running in CI.
- **D.** The returns should be synthetic, since real returns make the expected answers far too hard to write well.

**2.** An LLM judge agrees with a claims expert on 94 percent of 200 held-out answers. Split by the expert's marks, it agrees on 98 percent of her passes but only 40 percent of her fails. What does this mean, and what should the team do? *Choose one.*

- **A.** The expert is too strict on fails; ask her to re-mark the failed answers so they agree with the judge.
- **B.** The judge misses most real failures: fix the rubric from her reasons, and report passes and fails apart.
- **C.** The judge is good enough, since 94 percent agreement is well above the usual target for a production judge.
- **D.** The held-out set is too small; add 1,000 more answers so the overall figure becomes more precise.

**3.** A team grades its support worker's answers with an LLM judge. The judge is the same model and prompt that wrote the answers, asked "Is this answer correct? Yes or no." Which change makes the judge more trustworthy? *Choose one.*

- **A.** A larger model from the same family, asked the same yes-or-no question without any rubric at all.
- **B.** The same model with a three-point rubric, run three times on each answer, keeping the majority verdict.
- **C.** The same model, but with a higher temperature, so that it judges each answer with a fresh point of view.
- **D.** A separate model, a rubric from the expert's reasons, and a verdict that may be "unknown", sent to her.

**4.** A procurement worker returns a JSON decision and a short note to the clerk for each invoice. Which TWO properties should be checked by code rather than by an LLM judge? *Choose two.*

- **A.** Whether the note's explanation would convince a sceptical supplier.
- **B.** Whether the note to the clerk is clear and polite enough to send as written.
- **C.** The output parses against the schema, and its decision is one of the allowed values.
- **D.** The purchase order number it cites appears in that run's tool results.

**5.** A clinic's extraction worker returns appointment dates. The values are right, but about one run in ten writes `03/04/2026` instead of the required `2026-04-03`, and the code check rejects it. Which failure is this? *Choose one.*

- **A.** Format drift.
- **B.** Under-acting.
- **C.** Hallucination.
- **D.** Context loss.

**6.** A distributor's worker answers "No open orders for this customer", but the customer has twelve. The trace shows the lookup tool returned status 200 with an empty list, and the request it sent named the wrong company. Where is the fault, and what is the fix? *Choose one.*

- **A.** In the data: the orders are missing, so ask the customer to place them again.
- **B.** In the model: switch to a larger tier, which is better at noticing missing orders.
- **C.** In the integration layer: the request was wrong, so fix how the company is set on the request.
- **D.** In the model: it should have doubted an empty list, so add a rule to retry empty results.

**7.** A quoting worker's answer mentions a 15 percent discount that isn't in the price list. The developer adds "Never invent discounts" to the prompt. The trace shows the price list was cut off mid-table, so the real discount row never reached the model. What should the developer do? *Choose one.*

- **A.** Lower the temperature, so the model invents less, and re-run only the case that failed to check it.
- **B.** Fix the truncated tool result alone, run the whole suite, and add the case to the golden set.
- **C.** Keep the new prompt line and add two more like it, so the model is warned more firmly and in more ways against inventing.
- **D.** Switch to a larger model, which is less likely to invent a discount it cannot see in its context.

**8.** A team's release note says: "The claims worker scored 92 percent." A client asks whether to trust the number. What should the report have given alongside it? *Choose one.*

- **A.** The set, who marked each case, the judge's agreement with the expert, the trial count, and the failures.
- **B.** The score's change since the last release, with the number of cases added to and removed from the set.
- **C.** A comparison with a published benchmark score, so that the client can see how the worker ranks overall.
- **D.** The model's name and exact version, since a known model is what makes a score of 92 percent meaningful.

**9.** A golden-set case passes on Monday and fails on Tuesday, with no change to the code, prompt or model. What explains this, and how should the suite handle it? *Choose one.*

- **A.** Something must have changed unnoticed, so the team should search the commit history until it is found.
- **B.** Output varies from run to run, so run each case several times and judge by the share of trials that pass.
- **C.** The model is down-rated at busy times, so run the suite only at night when load is lower.
- **D.** The case is broken, so remove it from the golden set until it starts passing reliably again.

**10.** The shared `.claude/settings.json` denies `Bash(npm run eval:live *)`, because live evals spend real API credit. To try one cheap run, you add `Bash(npm run eval:live -- --cases 3)` to `allow` in your `.claude/settings.local.json`. What happens when Claude runs that exact command? *Choose one.*

- **A.** It runs, because the narrower allow rule is more specific than the deny rule and specific rules win.
- **B.** Claude asks you each time, because a deny and an allow on one command cancel out into an ask.
- **C.** It runs, because `.claude/settings.local.json` sits higher than the shared file and so its allow rule wins.
- **D.** It is still blocked: deny rules are checked first, and an allow can't make an exception to a deny.

**11.** A team has tuned its claims worker's prompt against the same golden set for three months. The score rose from 71 to 93 percent, but clients see no fewer errors. What would have shown this sooner? *Choose one.*

- **A.** A larger golden set, built by adding each new case after the prompt that handles it has been tuned.
- **B.** A second model judge grading the same golden set, so the two judges' scores can be compared each month.
- **C.** A sealed holdout set of checked cases that no change is ever tuned on, run only to report the score.
- **D.** Running the golden set every day instead of weekly, so that each drop in the score is seen sooner.

**12.** A team's eval runs each night and posts the score to a chat channel. A prompt change that dropped the score six points was merged and released the same day. What should change? *Choose one.*

- **A.** Post the score to a channel the whole company reads, so a drop gets more attention the next morning.
- **B.** Ask each developer to run the eval on their laptop before merging, and note the score in the pull request.
- **C.** Run the eval weekly on production traffic instead, so the score reflects the live work of the worker.
- **D.** Run the eval in CI on every change, and fail the build whenever the score falls below its set target.

**13.** A client tells a provider: "The worker must be accurate." The developer starts building an eval. What should come first? *Choose one.*

- **A.** Turn the goal into a measure with the client: which decisions, what counts as right, and the target.
- **B.** Pick the industry's usual accuracy target, such as 95 percent, and measure every answer against it.
- **C.** Have a model judge rate each answer from one to ten for accuracy, and report the average to the client.
- **D.** Collect a month of live answers first, and let the client say afterwards which ones look accurate.

**14.** A golden-set case in which the worker once approved a duplicate payment passes after a prompt fix. The developer marks it fixed after one passing run. What should the team require? *Choose one.*

- **A.** A second person to read the passing answer and agree that the fix is right, before it is marked fixed.
- **B.** Several runs of the case, judged by its pass rate against the target set for high-risk cases like it.
- **C.** A lower temperature on the worker for every case, so the one passing answer repeats every time.
- **D.** One more passing run on the next day, to show that the fix holds over time as well as on the first try.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. A.** The expert writes each expected answer before any model runs; a set copied from the model can only confirm the model. (B) a set belongs in the repository, versioned with the code it tests; (C) size isn't the flaw; a large set copied from the model is just as circular; (D) real cases, usual and hard, are what a golden set needs. *Domain 4, Evaluation Design. Read:* [24.2 Golden sets, written with the expert](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/golden-sets/)

**2. B.** Report agreement on the expert's passes and fails apart, on held-out answers, and change the rubric, never her marks. (A) change the rubric, never her marks; she is the standard the judge is measured against; (C) an overall figure hides that it misses most of the failures the expert found; (D) a larger set measures the same blind spot more precisely without fixing it. *Domain 4, Evaluation Design. Read:* [24.5 Calibrating the judge against human labels](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/calibrating-the-judge/)

**3. D.** A judge reads only what code can't check, with a rubric from the expert's reasons, a model that didn't write the answer, and room to say "unknown". (A) a stronger judge with no rubric still guesses what "correct" means; (B) a rubric helps, but the model still grades its own work, and repeating it repeats its bias; (C) still grades its own work with the same blind spots. *Domain 4, Evaluation Design. Read:* [24.4 LLM-as-judge: a rubric and a separate model](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/llm-as-judge/)

**4. C, D.** Check with code everything that has one right form or a structure; a judge reads only what code can't check. (A) persuasiveness has no single right form, so a rubric and a judge suit it better; (B) a matter of judgment with no single right form, so it suits a judge. *Domain 4, Evaluation Design. Read:* [24.3 Behavioral checks and regression tests in CI](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/checks-and-regression-tests-in-ci/)

**5. A.** Format drift: the content is right, but its shape moves away from what was asked, and a check by code refuses it. (B) the worker did the whole task; only the shape of one field moved; (C) nothing is invented; the date is right, only its form is wrong; (D) nothing given earlier was dropped; the format rule is in every request. *Domain 4, Failure-Mode Diagnosis. Read:* [24.7 Naming the failure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/naming-the-failure/)

**6. C.** Read the status, then the request as sent, then the output; blame the model only for a wrong answer to a right request. (A) the orders exist; the request asked for the wrong company's; (B) no model can see orders the request never asked for; (D) the model answered the request it was given correctly. *Domain 4, Failure-Mode Diagnosis. Read:* [24.8 Integration layer or model output](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/integration-layer-or-model-output/)

**7. B.** Fix the cause the trace shows, change one thing, run the whole suite, and add every live failure to the golden set. (A) hides the cause, and one re-run proves nothing about the rest of the suite; (C) treats the symptom; the model still never sees the real discount row; (D) still answers from a price list missing the row it needs. *Domain 4, Failure-Mode Diagnosis. Read:* [24.9 Recovering by cause, not symptom](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/recovering-by-cause/)

**8. A.** Never report a number alone: give the set, who marked each case, judge agreement and trials, then list what failed. (B) a trend still can't be checked without knowing who marked the cases and how well the judge agrees; (C) a public benchmark doesn't measure this worker's job; (D) one detail among several, and it says nothing about how the cases were marked. *Domain 4, Evaluation Design. Read:* [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/)

**9. B.** Judge any change by the share of runs accepted over many runs, never by one run. (A) assumes a change when sampling alone gives different outputs; (C) load doesn't change a model's answers; sampling does; (D) drops evidence of an inconsistent output the worker really has. *Domain 5, Generation Mechanics and Model Options. Read:* [29.1 Tokens, context windows and why output varies](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tokens-and-why-output-varies/)

**10. D.** Rules are evaluated deny, then ask, then allow, and the first match wins whatever its specificity, so an allow can't carve an exception out of a deny. Checked against Anthropic's docs in December 2026. (A) specificity doesn't change the deny, ask, allow order; (B) rules don't cancel; the deny matches first; (C) file precedence doesn't let an allow beat a deny. *Domain 3, Claude Code Customization and Extension. Read:* [12.3 Permissions, and plan before you act](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/permissions-and-plan/)

**11. C.** Tuning on one set teaches the worker that set; only cases kept apart from all development show whether it does better on new work. (A) cases added after tuning are tuned on too; (B) a second judge grades the same over-tuned set; (D) running more often measures the same over-tuned set more often. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [Chapter 31 reference: How do you know it works?](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-do-you-know-it-works)

**12. D.** A regression check belongs in CI, where a drop blocks the merge instead of being reported after the release. (A) a louder report still arrives after the change has shipped; (B) a check people may skip or misreport is not a gate; (C) weekly is later still, and production traffic isn't a fixed set to compare against. *Domain 4, Evaluation Design. Read:* [24.3 Behavioral checks and regression tests in CI](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/checks-and-regression-tests-in-ci/)

**13. A.** A quality goal becomes a measure only once it says which outputs count, what right means and the target, agreed with the person who owns the work. (B) a borrowed target says nothing about which decisions matter to this client; (C) a score from one to ten with no definition of right is not a measure anyone can defend; (D) judging after the fact lets the definition drift to fit the answers. *Domain 4, Evaluation Design. Read:* [24.1 From a quality goal to a measure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/from-a-quality-goal-to-a-measure/)

**14. B.** The same case can pass once and fail the next time, so a high-risk case is judged by its pass rate over repeated runs. (A) a person agreeing with one answer doesn't show the next answer will be the same; (C) a lower temperature reduces the variation but doesn't remove it, and it changes the worker for every case; (D) two runs are still too few to judge a rate. *Domain 4, Evaluation Design. Read:* [29.1 Tokens, context windows and why output varies](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tokens-and-why-output-varies/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-08-golden-sets-and-judges/` and pushed to your fork
- [ ] No secrets are committed (CI reads its key from repository secrets)
- [ ] At least 40 golden cases, each confirmed by you, as `golden/README.md` records
- [ ] At least 12 holdout cases in `evals/holdout/`, confirmed by you, reported as a separate score, and read by nothing that changes prompts, tools or memory
- [ ] Each high-risk case runs the number of times your design call sets, and `eval-report.md` shows its pass rate
- [ ] `eval-report.md` shows accuracy per decision, failures by named cause, judge agreement and cost per case
- [ ] The CI workflow runs the eval and fails below your target, and runs a secret scan that fails on any committed key or token
- [ ] Tenant isolation: each case runs for one company only, and a case that asks about the other company's invoice is refused
- [ ] `run.md` and `trace.png` show one eval case end to end
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-08-done` and pushed

## References

- [Define success criteria and build evaluations](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- [Chapter 24. Evaluating AI Workers: Golden Sets, Judges and Failure Modes](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/)

---

← [Step 07: Schedules, Webhooks and the Outer Loop](../step-07-schedules-webhooks-and-loops/) · [Roadmap](../README.md#roadmap) · [Step 09: Prompts and Structured Output](../step-09-prompts-and-structured-output/) →

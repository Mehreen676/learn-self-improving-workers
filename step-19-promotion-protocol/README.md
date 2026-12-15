# Step 19: The Promotion Protocol

A candidate is plausible, not proven. In this step you build the gate between "the dream noticed something" and "every run now relies on it": the promotion protocol. Each candidate passes seven stages: an observation, a candidate, evidence counted by your rules, validation against company policy, a regression run on its own Neon branch, approval at the tier its risk sets, and publication as a new read-only version, watched afterwards and rolled back in one step if a later run shows a new failure.

> 🏬 **Stockroom's ask:** Stockroom is responsible for every invoice the worker closes, so it can't let a lesson in on the dream's word. Every lesson must be shown to fix what it claims, break nothing, and be approved by the right person, and a bad one must come out the same day.

> 🎓 **In a class?** This step is part of **class 15 of 20**. Open the [class 15 workspace](../docs/classes/class-15.md) for the day's plan and prompts. In class: instructions 1 to 5. At home: instructions 6 and 7, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/). The seven stages, the rules for edits and rollbacks, and how to tell whether a regression run is enough.
- [31.7 Who approves: tiers by risk](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/who-approves-tiers-by-risk/). Three tiers, five factors and two fixed rules.
- [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/). Validation against policy, and where a policy-shaped lesson really belongs.
- [Lab 31, Sitting 2](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/lab/#sitting-2-learning-with-a-gate), Tasks 5 to 8. Evidence, policy, regression, tier, approval, publish and roll back.

**Official docs:**

- [Neon branching](https://neon.com/docs/introduction/branching). A short-lived branch for each regression run.
- [Memory stores](https://platform.claude.com/docs/en/managed-agents/memory). Publishing a new version for sessions to mount.

## Why this step matters

This is the step that makes the bootcamp's title honest. A worker that rewrites its own memory without a gate isn't improving, it is drifting. The promotion protocol is what lets you tell a client "it learns from its mistakes" and also "nothing it learned was untested or unapproved".

## Why this technology in an AI Worker: regression runs on Neon branches

- **What it is.** A copy-on-write branch of the database, made in seconds, where the golden set runs against the candidate memory with mocked outside services and test credentials.
- **Why an AI Worker uses it.** A lesson must be tested on real-shaped data without touching production or any customer.
- **What it solves.** Lessons that fix one case and break three others, tested where a mistake can't move money.
- **Alternatives.** A separate test database seeded by script (slower to keep in step), or testing on production data with writes switched off (risky).

## What you will learn

- Count evidence by the rules written in step 18, never by the dream's own count
- Validate a candidate against the company's policy, and route a policy-shaped lesson to the policy owner instead of memory
- Run the golden set with the candidate on a fresh Neon branch, and require its target cases to pass and every passing case to stay passing
- Decide the tier from five factors, the most restrictive one winning, and keep the two fixed rules
- Publish a new read-only version, monitor it, and roll back in one step
- Make your own design call (the tier table), defend it against Claude's challenge, and record who decided what

## What you will build

A `promote` pipeline in the portal Worker that takes each candidate through the stages and records each result in a `promotions` table (org_id, candidate, stage, result, evidence, time) under forced row-level security. Validation reads `ap_policies` and refuses any candidate that contradicts policy or widens what the worker may do. The regression stage creates a Neon branch per candidate, runs the golden set with the candidate memory mounted, and deletes the branch afterwards. Low-tier candidates that pass are published automatically and a share you choose is sampled for a person; medium and high go to an approvals page for the company's AP manager (or Stockroom's owner for the shared layer). Publishing writes the next version; a monitor compares the next week's runs with the last; `rollback` restores the previous version in one step and starts a new dream.

## Key concepts

- **Promotion protocol**: The seven stages a candidate passes before any run relies on it.
- **Validation**: Checking a candidate against an authoritative source, such as company policy, not the worker's word.
- **Regression run**: The golden set run with the candidate, which must fix its targets and break nothing.
- **Tier**: Low, medium or high, decided by scope, source, impact, reversibility and evidence, the most restrictive winning.
- **Two fixed rules**: No lesson may give the worker a new permission, and the worker may never approve its own lesson.
- **Holdout check**: The sealed holdout set from step 8, run once the regression run passes; a lesson that lowers the holdout score is refused, because it fits the cases it was made from rather than the work.
- **Rollback**: Restoring the previous published version, in one step. It changes what later runs read; it can't undo what earlier runs already did.
- **Compensation**: A new governed action that corrects one already taken, such as reversing a credit, approved and recorded like any other.

## Outline

1. A proposal is not a lesson
2. Evidence, counted by your rules
3. Validation against policy
4. A regression run on its own branch
5. Who approves
6. Publish, monitor, roll back
7. One lesson, end to end

## Prerequisites

- [Step 18](../step-18-dreaming/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 18 code.**

```text
Copy my step-18 code into step-19-promotion-protocol/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Keep docs/promotion-rules.md unchanged. Rename the Workers, the R2 bucket and the hosted resources to step 19, create a Neon branch step-19 from step-18, and point everything at it. Run all tests and the eval.
```

**2. Plan the pipeline.**

```text
Read book lessons 31.6 to 31.8. Plan a promote pipeline with the seven stages for Stockroom's AP worker: how each stage decides pass or fail, what it records in a promotions table, and what happens on fail. Include how a candidate that is really a company rule goes to the AP manager as a proposed policy change instead of into memory, Leave the tier table to me: it is my design call. Wait for my approval.
```

**3. Your design call: the tier table.** The rails: the book's two fixed rules always hold, and the worker can never approve. Yours: using the five factors of book lesson 31.7, which of Stockroom's kinds of candidate are low, medium and high tier, and how often a person samples the low tier. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-19: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on the tier table in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me which kind of candidate in my low tier could still move money wrongly, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**4. Evidence and validation.**

```text
Build the evidence and validation stages. Evidence re-counts independent sessions from the session records using docs/promotion-rules.md, never the dream's count. Validation checks the candidate against ap_policies and refuses any candidate that contradicts policy, comes only from outside text, or would widen what the worker may do, recording the reason.
```

**5. The regression run.**

```text
Build the regression stage: create a Neon branch for the candidate, mount the candidate memory, run the golden set and injection set with mocked outside services and test credentials, and require that the candidate's target cases now pass and every case that passed before still passes. Run each high-risk case as many times as my step 8 design call sets. Then run the sealed holdout set from step 8 and refuse the candidate if the holdout score falls below the published version's. Record only the holdout score, never a holdout case's details, so neither the dream nor a person writing a candidate can tune on it. Record the results, delete the branch, and refuse on any regression.
```

**6. Tiers, approval and publishing.**

```text
Build the tier and approval stages: low tier publishes automatically and is sampled for a person at the rate from my design call; medium and high go to a page for the company's AP manager, or for Stockroom's owner for the shared layer, and are approved as a row by that signed-in person. The worker can never approve. Publishing writes the next version and updates the versions table. Add a monitor that compares the next week's runs with the last, and a rollback command that restores the previous version in one step and schedules a dream. Add a rollback report: from the case record, list every run that read the bad version and every governed action those runs took. A rollback changes memory only; it can't undo a payment or a credit already made. For each action the report marks wrong, propose a compensating action through the action layer (for example, reversing a credit), approved by a person like any other, and open an incident with the cause, the runs affected and what was corrected.
```

**7. One lesson, end to end.**

```text
Take the Lahore Traders supplier-credit candidate through every stage: show me the evidence, the validation, the regression results and the tier, let me approve it as the AP manager, and publish it. Then run a week, plant a case the lesson gets wrong, let the monitor catch it, roll back, show the rollback report and one compensating action approved by a person, and show the next dream's candidate. Write eval-report.md with the golden set before and after the lesson, and run.md for the promotion.
```

## Testing targets

- Every stage's pass and fail cases, with tests
- One lesson promoted, monitored and rolled back
- The golden set before and after

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Twelve scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 19` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A clinic's billing worker has a dream that proposes a new lesson and reports "seen in 14 sessions". The team's promotion rules ask for at least five independent cases. What should the evidence stage do? *Choose one.*

- **A.** Skip counting and send the candidate straight to the regression run, which will catch any problem.
- **B.** Ask the dream to explain its count in more detail, and accept it if the reasoning sounds sound.
- **C.** Accept the count, since fourteen sessions is well above the five cases the rules ask for.
- **D.** Recount the cases itself from the sessions, by the team's rules, and ignore the dream's own count.

**2.** A candidate lesson says "approve any supplier credit under $500 without a second check". The company's written policy requires a second check on every credit. What should validation do with it? *Choose one.*

- **A.** Keep it in memory but mark it as a suggestion, so the worker can weigh it against the policy.
- **B.** Refuse it as a lesson and send it to the policy owner, since it would change policy, not memory.
- **C.** Publish it at the low tier, because $500 is a small amount and the change is easy to undo.
- **D.** Publish it at the high tier, so the company's finance lead approves it before runs rely on it.

**3.** A team runs each candidate lesson against its golden set before approval. A candidate fixes the three cases it targets, but two cases that passed before now fail. What should happen? *Choose one.*

- **A.** It fails the regression stage, because every case that passed before must still pass.
- **B.** It is published for the target supplier only, while the two broken cases are investigated.
- **C.** It passes with a note, and the two broken cases are added to next month's dream.
- **D.** It passes, since it fixed three cases and broke only two, a net gain of one.

**4.** A team wants to test candidate lessons on real-shaped data without any risk of paying a supplier or emailing a customer. Which setup fits best? *Choose one.*

- **A.** The production database with every write permission switched off for the length of the test, then switched back on.
- **B.** A run in production on one small customer first, rolled back if anything looks wrong.
- **C.** A short-lived database branch per candidate, with mocked services and test credentials.
- **D.** A spreadsheet of past results, compared by hand against what the candidate says it would do.

**5.** A worker's candidate lesson is narrow in scope and easy to reverse, but it would change how payments are released to suppliers. How is its approval tier decided? *Choose one.*

- **A.** By the dream's confidence score, since a confident proposal needs less human review.
- **B.** By the average of its factors, so two low factors and one high factor give a medium tier.
- **C.** By the most restrictive of its factors, so payment impact puts it in a high tier despite the rest.
- **D.** By its scope alone, since a narrow lesson touches few cases, so any mistake stays small and a light review is enough.

**6.** Which two rules should hold for every candidate lesson, whatever tier its factors give it? *Choose two.*

- **A.** The worker may never approve, or widen the scope of, its own lesson.
- **B.** Every lesson must be approved by the company's most senior person before publishing.
- **C.** Every lesson must be re-run against the golden set once a week after publishing.
- **D.** No lesson may give the worker a permission it did not already have.

**7.** A low-tier lesson was published on Monday. By Wednesday the monitor shows a case type that used to pass now failing in live runs. What is the right first move? *Choose one.*

- **A.** Leave it for a week to see whether the failures settle down as the worker adapts to it.
- **B.** Roll back to the previous version in one step, then let a new dream study the failure.
- **C.** Pause the worker for every company until someone finds the cause of the failures.
- **D.** Edit the published lesson in place to handle the failing case, then keep watching the live runs for the rest of the week.

**8.** This repository's CLAUDE.md has grown to 600 lines, and a third of it is rules for the portal's React pages. Claude now follows the rules less reliably everywhere. What is the best fix? *Choose one.*

- **A.** Keep every rule, but write the most important ones in capital letters so Claude weighs them more.
- **B.** Move the portal rules into project memory, which every session loads after CLAUDE.md is read.
- **C.** Move the portal rules into `PORTAL.md` and import it with an `@PORTAL.md` line in CLAUDE.md.
- **D.** Move the portal rules into `.claude/rules/portal.md` with a `paths:` field for the portal's files.

**9.** Your project instructions say "never merge a pull request yourself". A reviewer asks how sure you are that no thread will merge one. What is the accurate answer, and the stronger control? *Choose one.*

- **A.** It's an instruction, not an enforced setting; branch protection is what blocks a merge.
- **B.** It is enforced by the project, which refuses any merge that the instructions forbid.
- **C.** It is enforced once you also copy the sentence into CLAUDE.md, which threads must obey.
- **D.** It is guaranteed by auto mode, whose classifier blocks every action the instructions forbid.

**10.** A team finds its lesson approvals are a list of names in a chat channel. An auditor asks who approved last month's payments lesson, and when. Which record design answers that best? *Choose one.*

- **A.** The chat channel itself, searched by keyword whenever an auditor asks a question about a lesson.
- **B.** A log line printed by the worker whenever it starts using a newly published lesson.
- **C.** An approval row per stage, with company, approver, time and evidence, under row-level security.
- **D.** A shared document where approvers write their names and the date under each lesson they have read and approved.

**11.** A candidate lesson fixes the three cases it targets and keeps every passing golden-set case passing. On the sealed holdout set, its score falls by two points. What should happen? *Choose one.*

- **A.** Publish it, since the regression run passed, and the holdout set is only used to report a score.
- **B.** Refuse it, since it fits the cases it was made from better than the work it is meant to help.
- **C.** Publish it at a higher tier, so that a person approves it knowing about the holdout result.
- **D.** Add the holdout cases to the golden set, rerun the regression run, and publish it if that passes.

**12.** A bad lesson was rolled back on Thursday. Under it, the worker had already issued 30 supplier credits wrongly. What does the rollback do about those credits? *Choose one.*

- **A.** It reverses them, since a rollback restores the state of the company to the version before the lesson.
- **B.** It marks them for review, since a rollback flags every action taken while the bad version was live.
- **C.** Nothing: it changes only what later runs read, so each wrong credit needs an approved compensating action.
- **D.** It reissues the 30 credits under the previous version, so each is decided again under the old rule.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. D.** Evidence is counted by rules a person wrote, from the sessions themselves; fourteen sessions about one supplier may be one case. (A) the regression run checks behaviour, not whether the pattern was really seen; (B) a better explanation from the proposer is still the proposer marking its own work; (C) the dream's own count is a claim, not evidence counted by your rules. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)

**2. B.** Memory never overrides policy. A policy-shaped lesson goes to whoever owns the policy, and validation reads the policy itself. (A) memory never overrides policy, even as a suggestion the worker weighs; (C) it contradicts written policy, so no tier can let it in as a lesson; (D) a policy change belongs with the policy owner, not in memory at any tier. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/)

**3. A.** A regression run has two conditions: the target cases now pass, and every case that passed still passes. (B) a partial publish still ships a lesson known to break cases; (C) publishing it would make runs fail cases they handled before; (D) a regression run is not a net score; a broken passing case is a new failure. *Domain 4, Evaluation Design. Read:* [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)

**4. C.** A branch gives real-shaped data in seconds, isolated from production, and mocks keep any outside effect from happening. (A) one missed write path or live credential can still reach real money or customers; (B) testing on a live customer is exactly the risk the team wanted to avoid; (D) nothing actually runs, so the lesson's effect on behaviour is never measured. *Domain 2, Configuration and SDLC Integration. Read:* [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)

**5. C.** Five factors (scope, source, impact, reversibility, evidence) are each rated, and the most restrictive one decides the tier. (A) the proposer's confidence is not one of the factors that set a tier; (B) averaging lets a low factor hide a high-impact change; (D) scope is one of five factors, and impact here is the one that matters most. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.7 Who approves: tiers by risk](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/who-approves-tiers-by-risk/)

**6. A, D.** The two fixed rules hold at every tier: no new permission, and no self-approval or self-widening. (B) a fixed top approver ignores tiers and slows low-risk lessons for no gain; (C) a useful monitor, but not one of the two fixed rules every lesson must keep. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [31.7 Who approves: tiers by risk](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/who-approves-tiers-by-risk/)

**7. B.** Publishing makes a new read-only version, so a rollback is one step back to the last good version. (A) published memory is read-only; runs won't adapt, they will keep failing; (C) the fix is one rollback, not an outage for every company; (D) an in-place edit skips every stage the original passed through. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)

**8. D.** A rule file under `.claude/rules/` with `paths:` loads only when Claude works with matching files; CLAUDE.md should stay under about 200 lines, and imports don't reduce its cost. Checked against Anthropic's docs in December 2026. (A) emphasis doesn't shrink the file; the length is what lowers adherence; (B) memory is for project notes, and it would still load every time; (C) imported files load with CLAUDE.md, so the context cost stays the same. *Domain 3, Claude Code Customization and Extension. Read:* [12.4 Rules the agent reads](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/rules-the-agent-reads/)

**9. A.** Project preferences, such as a thread limit or "don't merge", guide Claude but aren't enforced; enforce what matters with a real control, such as a deny rule or GitHub branch protection on the fork. Checked against Anthropic's docs in December 2026. (B) project preferences are instructions, not enforced settings; (C) CLAUDE.md is also guidance, not enforcement; (D) the classifier weighs stated limits but doesn't guarantee them. *Domain 3, Claude Code Customization and Extension. Read:* [28.7 Guardrails in Claude Code settings, the Agent SDK and Managed Agents](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/guardrails-in-each-place/)

**10. C.** Each stage result, approval included, is a row: who, when, on what evidence, scoped to the company. (A) a chat thread is not a record keyed to a lesson, a stage and a company; (B) it shows use, not who approved it or on what evidence; (D) anyone can edit it, and nothing ties a name to the version or stage it approved. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)

**11. B.** A lesson that lowers the holdout score is refused: it fits its own cases rather than the work. (A) the holdout check is a stage of the gate, run once the regression run passes; (C) a tier changes who approves, not whether the evidence passes; (D) tuning on the holdout set ruins the one set that shows whether a lesson helps new work. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)

**12. C.** A rollback restores the previous memory version for later runs; what earlier runs did is put right by compensating actions through the action layer. (A) memory isn't the company's state, and credits already sent stay sent; (B) a rollback flags nothing by itself; (D) a rollback reruns nothing, and deciding a credit again doesn't recover money already sent. *PCDV-F only (Chapter 31, not on CCDV-F). Read:* [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-19-promotion-protocol/` and pushed to your fork
- [ ] No secrets are committed
- [ ] Every candidate's path through the seven stages is recorded in the promotions table
- [ ] Regression runs use their own Neon branch, and a regression refuses the candidate
- [ ] A medium or high lesson is never published without an approvals row made by a signed-in person, and no lesson widens the worker's permissions
- [ ] Rollback restores the previous version in one step, and its report lists the runs and actions that used the bad version, with at least one compensating action approved through the action layer
- [ ] The regression stage runs high-risk cases the number of times set in step 8, and a lesson that lowers the holdout score is refused
- [ ] Tenant isolation: a lesson learned from one company can't reach another company's memory, and only Stockroom's owner can publish to the shared layer
- [ ] `eval-report.md` shows the golden set before and after one published lesson, and `run.md` and `trace.png` show its promotion
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-19-done` and pushed

## References

- [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/)
- [Lab 31](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/lab/)

---

← [Step 18: Dreaming](../step-18-dreaming/) · [Roadmap](../README.md#roadmap) · [Step 20: The Always-On Worker](../step-20-always-on-worker/) →

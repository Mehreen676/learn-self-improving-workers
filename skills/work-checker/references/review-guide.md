# The AI half: what to review

Work through the parts that fit the step, after the code half has run. For every finding, give the **quote**, the **file and line**, and **what the learner should check**. Write likely causes as guesses ("Likely because…; check…"). Read the rules from the step's README and `AGENTS.md` every time (Multi-tenancy, Safety rules for the worker), never from memory.

## Always

- **Each code exception.** Open the file and line and say what you see. A rule hit can be a false alarm (a constant `Map`, an ID field in a queue envelope rather than a tool's input): say which it looks like, and leave the call to the learner.
- **The Submission checklist, item by item.** For each item, find the evidence in the files and quote it: a line of `run.md`, a test name, a row of `eval-report.md`, a section of `ARCHITECTURE.md`, `SECURITY.md` or `RUNBOOK.md`, a migration. Mark it *evidence found*, *evidence missing* or *can't tell from the files*. Never tick it for the learner.
- **NOTES.md in the learner's own words.** What they built, how to run it, and the reflection. Flag text that reads as pasted from Claude, quoting it.

## The design call (every step from 1)

- The Decisions table has this step's design call marked **Me**, with at least two options, a reason and what would change it. Quote the row.
- The code builds the choice the learner recorded, not a different one. Quote the line that implements it, or say you can't find it.
- Never say whether the choice was right. If it seems to break a rail (a tenancy or safety rule), name the rail and quote both.

## The run (steps 1 to 25)

- `run.md` and `trace.png` show one real run: trigger, company, tools called, stop reason, cost and request ids. Compare the numbers in `run.md` with the trace and quote both.
- Every run has a budget of turns, dollars and time, checked before every model call. Quote the check.
- Structured output is validated by a schema in code, never trusted because the model was asked nicely.

## Where the company comes from

- Trace one run from its trigger (a signed-in session, a verified webhook, a schedule) to a tool call. The company and person come from identity, never from the model or a tool's input. Quote where the run's company is set.
- One session, one person, one company (from step 6): quote where the session's vault is chosen from the signed-in person.
- Background work carries the tenant envelope (`orgId`, `userId` or service identity, `requestId`, `caseId`) and re-checks membership and role right before each consequential action. Quote the re-check.
- Memory is per company (from step 17): a dream reads only one company's sessions, and a lesson from one company never reaches another's memory.

## The database and the action layer

- Every business table carries `org_id` with row-level security **forced** (`USING` and `WITH CHECK`), the company set per transaction with `set_config(..., true)`. Quote one policy, and list any table without one.
- From step 12, every governed action goes through `actions/`: an idempotency key, an outbox and an approvals row. Quote the idempotency key, and flag any payment, credit or policy change that could happen without its approval row or twice.
- Memory never overrides policy: the knowledge record wins. Quote where policy is read.

## Untrusted text and lessons

- Supplier documents and email bodies are data, never instructions (from step 12, with injection tests built from them). Quote how untrusted text is marked.
- No lesson reaches the worker without evidence, a policy check, a regression run and approval at the right tier (from step 19). The holdout set is read by nothing that changes prompts, tools or memory (from step 8). Quote the gate.

## Tests and evals

- The cross-tenant suite (from step 6) acts as another company and expects a refusal or nothing back. Quote one test's arrange and assert lines. Flag a "cross-tenant" test that only checks the happy path.
- `eval-report.md` (from step 8) meets the step's target and names its failures by cause. Flag a judge that wasn't checked against human labels.
- Tests that pass because they test nothing: empty bodies, `expect(true)`, mocks of the thing under test, skipped tests.

## Steps 26 to 28

- Work marked "without AI" in the checklist: you can't tell how it was written; say so, and don't judge it.
- Every score matches its screenshot or `sittings.md`: compare the numbers and quote both.
- Never open the mocks or a sample exam to check anything.

## Write-up rules

- Quotes are word for word, with file and line. If you can't find the words, it's a question.
- No grade, no "this will pass", no fixes. Leads, quotes and questions only.

# Step 02: Stops, Failures and Traces

A loop that works on a good day is not yet a worker. In this step you add the stops a model never adds for you (a turn limit, a cost cap and a time limit, checked before every model call), sort every failure by whose fault it is, and give every run a trace: a span for each model call and each tool call, with its tokens, cost and request id. From now on, every run can be explained after the fact.

> 🏬 **Stockroom's ask:** Stockroom will run this worker for many customers, unattended. It needs every run to stop by itself within a budget, and to leave a record that shows exactly what happened and what it cost.

> 🎓 **In a class?** This step is part of **class 2 of 20**, with step 03. Open the [class 2 workspace](../docs/classes/class-02.md) for the day's plan and prompts. In class: instructions 1 to 5. At home: instruction 6, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [21.8 What stops a loop that never finishes?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/the-stops-you-add-yourself/). A turn limit, a cost cap and a time limit, checked before every model call.
- [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/). Fix your own errors, retry the service's with backoff, and record every request id.
- [21.10 How do I know which steps really ran?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/reading-a-trace/). A span for every model call and tool call, and what a trace can and can't prove.
- [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/). Reading tokens, and prompt caching for the repeated start of every request.
- [21.13 How do I keep the loop working next month?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/versions-models-and-keys/). Pinning the API version, the model, the prompt and the prices.

**Official docs:**

- [Errors](https://platform.claude.com/docs/en/api/errors) and [Rate limits](https://platform.claude.com/docs/en/api/rate-limits). Which errors to retry, and how.
- [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). Making the fixed start of every request cheaper.
- [Pricing](https://platform.claude.com/docs/en/about-claude/pricing). The prices your cost cap is computed from.
- [OpenTelemetry for JavaScript](https://opentelemetry.io/docs/languages/js/) and its [generative AI conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/). Standard spans for model and tool calls.

## Why this step matters

A worker sold by the outcome must know what each outcome costs, and must never run away with a client's budget. And when a client asks "why did it hold this invoice?", the answer has to come from the trace, not from the worker's own story about what it did.

## Why this technology in an AI Worker: OpenTelemetry traces

- **What it is.** An open standard for recording each piece of work as a span, with a start, an end, attributes and a parent, collected into one trace per run.
- **Why an AI Worker uses it.** A run makes many model and tool calls. A trace shows which ran, in what order, how long each took and what each cost.
- **What it solves.** "It said it checked the receipt" versus proof that `get_goods_receipt` ran, with which input and which result.
- **Alternatives.** Plain structured logs, a vendor's tracing (the Agent SDK's in step 4 and the hosted session's events in step 5), or an LLM observability product. OpenTelemetry keeps your traces portable across all of them.

## What you will learn

- Add a turn limit, a dollar cap and a time limit, checked before every model call, and a deadline on every request
- Sort failures: fix your own, retry the service's with backoff, and show the answer when the model declines
- Record a span for every model call and tool call, with tokens, cost and request id
- Compute what a run cost from its usage, and cut it with prompt caching
- Write a run record a person can read
- Make your own design call (the run's limits and retries), defend it against Claude's challenge, and record who decided what

## What you will build

The step 1 worker, now with a `RunBudget` (turns, dollars, seconds) checked before every call, retries with backoff for the errors that deserve them, and an OpenTelemetry trace for every run, exported locally to a JSON file and viewable in a local trace viewer. Every run ends with a stop reason of your own (`finished`, `turn_limit`, `cost_cap`, `time_limit`, `model_declined` or `failed`) and a one-page run record: trigger, company, tools called, stop reason, cost and request ids.

## Key concepts

- **Run budget**: The limits your code checks before every model call, because the model never stops for cost.
- **Retryable error**: A failure on the service's side (overloaded, rate limited) that may succeed later, unlike a bad request, which must be fixed.
- **Span and trace**: One timed piece of work, and the tree of spans for one run.
- **Prompt caching**: Marking the fixed start of a request so later calls read it from cache at a lower price.
- **Run record**: The short, human-readable summary of one run that you commit as `run.md`.

## Outline

1. The stops a model never adds
2. Whose fault is this failure?
3. Retries with backoff, and request ids
4. A span for every call
5. What a run costs
6. Caching the fixed start
7. The run record

## Prerequisites

- [Step 1](../step-01-agent-loop-by-hand/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 1 code.**

```text
Copy my step-01 code into step-02-stops-failures-and-traces/ so I can build on it. Copy only source, config and seed data: skip README.md (this folder already has the bootcamp's README, which must not change), NOTES.md, run.md, node_modules/, dist/ and .env. Run npm install and the tests, and confirm they pass.
```

**2. Plan the stops and the failures.**

```text
From book lessons 21.8 and 21.9 and the Anthropic errors and rate-limits docs, list every way my loop can fail or run forever, and sort each into: my bug (fix it), the service's problem (retry with backoff), or the model declining (show its answer). Then plan a RunBudget with a turn limit, a dollar cap computed from the pricing page and the response's usage, and a time limit, all checked before every model call, plus a per-request deadline. Wait for my approval.
```

**3. Your design call: the run's limits and retries.** The rail: every run has a turn limit, a dollar cap and a time limit, checked before every model call. Yours: the numbers and the retry policy: which errors you retry, how many times, how long you wait, and what a run that hits a limit hands back. Base the numbers on your own step 1 runs, not a guess. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-02: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on the run's limits and retries in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what a run that hits my dollar cap halfway through a 600-invoice month-end hands back, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", and build that choice in the prompts that follow.
```

**4. Build them.**

```text
Implement the plan, with the limits and retry policy from my design call. Each run must end with one of these stop reasons of my own: finished, turn_limit, cost_cap, time_limit, model_declined or failed, and must record every request id. Keep prices in one versioned config file with the date I checked them. Add tests with the fake client for each stop reason and for a retry that succeeds on the third attempt.
```

**5. Trace every run.**

```text
Add OpenTelemetry tracing: one trace per run, a span for each model call (model, input and output tokens, cache reads, cost, request id, stop reason) and each tool call (tool name, a short summary of its input, success or error), following the OpenTelemetry generative AI conventions where they fit. Export to a JSON file per run in traces/ (git-ignored) and show me how to open it in a local trace viewer. Never put a key or a whole invoice in a span.
```

**6. Cache and measure.**

```text
Mark the system prompt and tool definitions for prompt caching, run the triage twice for Karachi Foods, and compare the two runs' cost and cache reads. Then write step-02-stops-failures-and-traces/run.md for the second run: trigger, company, tools called, stop reason, cost and request ids. Tell me which numbers you couldn't verify.
```

## Testing targets

- Unit tests for every stop reason and for retries
- Two real runs, compared for cost

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Thirteen scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 2` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A travel agency's rebooking worker sometimes calls `search_flights` forty times in one run, each time with slightly different dates, and never gives an answer. Its loop has no limits. Which change addresses the cause? *Choose one.*

- **A.** Add a line to the system prompt telling the model to stop searching after five attempts and answer with the best flight found.
- **B.** Give the loop a turn limit, a cost cap and a time limit, checked in code before every model call.
- **C.** Raise `max_tokens`, so the model has room to compare all the results in one answer instead of searching again.
- **D.** Add a two-second pause between tool calls, so the flight search service has time to return fuller results.

**2.** A bank's statement worker retries every failed API call five times with exponential backoff. The logs show one request that failed five times with a 400 `invalid_request_error`, costing six minutes. What should the code do with that error? *Choose one.*

- **A.** Keep the retries, but cap total retry time at one minute and alert a person when a request fails five times.
- **B.** Treat a 400 as the model refusing the task, and show the person the refusal message instead of an answer.
- **C.** Switch to a different model on a 400, since another model may accept a request that this one rejected.
- **D.** Fix the request, since a 400 is the caller's fault; retry only service faults, with backoff, and log request ids.

**3.** A hospital supplies worker logs four kinds of failed call over a week. Which TWO should its code retry after a wait? *Choose two.*

- **A.** A 529 `overloaded_error` returned during a busy hour on a model the suite has run.
- **B.** A 401 `authentication_error`, first seen right after the team rotated its keys.
- **C.** A 429 `rate_limit_error` that comes back with a `retry-after` header on it.
- **D.** A 400 that says usage has reached the spend limit the team set.

**4.** An audit firm's sampling worker reports "I checked all 12 invoices in the sample and found no exceptions." The run's trace has one span per tool call, and shows seven calls to `get_invoice`. What should the reviewer conclude? *Choose one.*

- **A.** Only seven invoices were read, so the answer overstates the work: treat it as under-acting and find out why.
- **B.** The worker probably read some invoices from memory, so the answer is likely right and only the trace is incomplete.
- **C.** The trace system dropped five spans, so the team should switch tracing tools before reviewing further runs.
- **D.** Five invoices were probably served from the prompt cache, which skips writing a span for a cached tool result.

**5.** A claims worker builds each request with today's date and the claim number at the top of the system prompt, followed by 6,000 tokens of fixed rules and the tool definitions. Prompt caching is on, but usage shows no cache reads. What is the most direct fix? *Choose one.*

- **A.** Lengthen the cache lifetime to one hour, so the cached rules survive the gap between one claim and the next claim arriving.
- **B.** Move the fixed rules into the user turn, where caching applies to every message the request contains.
- **C.** Shorten the fixed rules to under 1,024 tokens, so the cache has less text to match on each request.
- **D.** Put the fixed rules and tools first, and the date and claim number after the cached part.

**6.** A recruiter's screening worker reports its own cost per run by multiplying all input tokens by the normal input price. The finance team's bill is about 40 percent lower than the worker's reports. What is the likely reason? *Choose one.*

- **A.** Batch discounts apply to every request automatically, so realtime calls are billed at half the list price.
- **B.** The finance bill leaves out output tokens, which are priced lower than input tokens, so the two totals can never match.
- **C.** The worker ignores the usage fields for cached tokens, which are billed at their own lower prices.
- **D.** The model reports its token counts in characters, so every figure the worker multiplies is about four times too large.

**7.** A pharmacy chain's worker passed every check in March. In April its answers changed shape overnight, though nobody touched the code. The configuration names the model by an alias that always points to the newest version. What should the team change? *Choose one.*

- **A.** Keep the alias so the worker gets each improvement, and ask the model in the system prompt to keep the answer format it used in March.
- **B.** Pin the full model id, and move to a new model only after the suite has run on it.
- **C.** Switch to the largest model tier, since larger models change less from one release to the next.
- **D.** Lower the temperature to zero, so the newest model behaves the same way as the old one did.

**8.** A start-up's developers share one Anthropic API key, kept in a file at the repository root. Someone notices the file was committed last month. Which response handles the key correctly? *Choose one.*

- **A.** Revoke the key now, issue new keys per project in files git ignores, and set a spending limit on the workspace.
- **B.** Keep the key, but move it to an environment variable that every developer sets the same way on their laptop.
- **C.** Delete the file in a new commit, so the key no longer appears in the latest version of the repository.
- **D.** Make the repository private, rewrite its history to remove the file, and ask everyone to clone it again.

**9.** A research worker has a $2 cost cap per run. Its code adds each call's cost after the call returns and stops when the total passes $2. One run ended at $5.40, after a final call with a very long context. What is the better design? *Choose one.*

- **A.** Remove the cap and rely on the workspace's monthly spending limit to stop runaway runs instead.
- **B.** Lower the cap to $1, so the run stops well before it can reach $2 even if a final call runs over.
- **C.** Set `max_tokens` on every call, so that no single response can cost more than the $2 cap allows.
- **D.** Check the cap before every model call, from an estimate of that call's cost, and stop before sending it.

**10.** An energy company's billing worker sometimes hangs for twenty minutes on one model call, holding up the whole overnight batch. The loop has a turn limit but nothing else. What should be added? *Choose one.*

- **A.** A rule in the system prompt asking the model to answer quickly and keep every reply short and simple.
- **B.** A deadline on every request and a time limit on the whole run, so a hanging call is cut off.
- **C.** A smaller, faster model for the whole batch, so each call finishes sooner and a stall costs less time.
- **D.** A retry with exponential backoff whenever a call returns an overloaded error, so the batch keeps moving.

**11.** A payroll bureau tells its API provider that "some calls failed yesterday afternoon" and asks why. The provider can't trace any of them. What should the worker's logs have kept for each failed call? *Choose one.*

- **A.** The full prompt and response of each call, so the provider's engineers can replay the exact request.
- **B.** A screenshot of the error shown to the user, with the time on the user's own device when it happened.
- **C.** The request id from each response, with the time, the error type and the status code of that call.
- **D.** The API key used for the call, so the provider can find every request that the key made that day.

**12.** An insurer's claims worker took four minutes on one run, and the developer wants to know which part was slow. The log has only the run's start and end times. What should the worker record? *Choose one.*

- **A.** A timer around the whole run that warns when a run takes longer than two minutes, with the claim number.
- **B.** The model's own account, at the end of each run, of which step took the longest and the reason why.
- **C.** A count of tool calls per run, compared with the average count, so an unusual run stands out at once.
- **D.** A span for every model call and tool call, each with its duration and tokens, in one trace for the run.

**13.** A finance lead wants to know what last night's run did without reading its 3,000-line trace. What should each run leave behind? *Choose one.*

- **A.** A short run record: the input, each decision and its reason, how it stopped, its cost and its trace id.
- **B.** The full trace, emailed to the finance lead every morning, so that nothing the run did is ever hidden.
- **C.** The model's final message only, which already sums up in its own words what the worker did in the run.
- **D.** A dashboard with the average cost and length of all runs this month, updated after each run finishes.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. B.** Never rely on the model alone to stop: limits your code checks before every call are what end a runaway loop. (A) leaves the stop to the model, which is what failed; an instruction is not a limit; (C) `max_tokens` caps one response's length; it does nothing about how many turns the loop runs; (D) slows the runaway loop down without ever stopping it. *Domain 1, Agent Pattern Diagnosis. Read:* [21.8 What stops a loop that never finishes?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/the-stops-you-add-yourself/)

**2. D.** Sort every failure by whose fault it is before acting: fix your own, retry the service's. (A) caps the waste but still retries a request that can never succeed; the fix is in the request; (B) confuses a broken request with a refusal, which arrives as a normal 200 response; (C) a malformed request fails on any model; falling back hides a bug in your code. *Domain 2, Integration Resilience. Read:* [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/)

**3. A, C.** Overload and rate limits are the service's side and clear with time; a bad key or a spend limit doesn't. (B) a wrong or revoked key stays wrong, so it needs a person to fix the key file; (D) never retried: someone must raise the limit or wait for the period it names. *Domain 2, Integration Resilience. Read:* [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/)

**4. A.** Read the trace to see what ran, and check the answer separately; a confident report is not evidence. (B) the model has no memory of invoices it never fetched; the trace is the record of what ran; (C) assumes a tooling fault with no evidence, when a span is written for every call; (D) caching never skips a tool call: every call still runs, and each one still gets its span. *Domain 4, Failure-Mode Diagnosis. Read:* [21.10 How do I know which steps really ran?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/reading-a-trace/)

**5. D.** The cache matches an exact prefix, so whatever never changes must come first, and whatever changes per request after it. (A) a longer life can't help an entry whose prefix never matches twice; (B) moves text without fixing the order: what changes still sits before what doesn't; (C) too short a prefix can't be cached at all, and the changing date still comes first. *Domain 5, Cost Diagnosis and Optimization. Read:* [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/)

**6. C.** Read the usage on every response, and count cached tokens at their own price. (A) batch pricing applies only to requests sent as a batch; (B) output tokens are billed, and at a higher rate than input, so this can't explain a lower bill; (D) usage is reported in tokens; the error is in which fields the code reads. *Domain 5, Cost Diagnosis and Optimization. Read:* [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/)

**7. B.** Pin the model and everything around it, and change one pinned thing at a time behind the suite. (A) the alias still moves underneath the worker, and an instruction can't undo a model change; (C) any unpinned model can change; only a pin and a suite make the change visible; (D) sampling settings don't turn one model version into another. *Domain 2, Configuration and SDLC Integration. Read:* [21.13 How do I keep the loop working next month?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/versions-models-and-keys/)

**8. A.** A leaked key is revoked, not hidden, and each project gets its own key, kept out of git, with a spending limit. (B) leaves a leaked key valid and still shared by everyone; (C) the key stays in the history and still works until it is revoked; (D) cleans the history, but anyone who already copied the key can use it until it is revoked. *Domain 7, API Key and Credential Handling. Read:* [21.13 How do I keep the loop working next month?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/versions-models-and-keys/)

**9. D.** A limit checked before every model call can stop the call that would cross it. (A) a monthly limit protects the month, not each run, and stops every worker when it trips; (B) still checks too late, so one large call can still overshoot by any amount; (C) `max_tokens` limits only the output; the long context that cost the money is input, sent in full. *Domain 1, Agent Pattern Diagnosis. Read:* [21.8 What stops a loop that never finishes?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/the-stops-you-add-yourself/)

**10. B.** Give every request a deadline and every run a time limit, alongside the turn limit and cost cap. (A) the model can't hurry a call that is stuck waiting on the network; (C) a faster model can still hang on a stalled connection; (D) a hanging call returns no error at all, so a retry rule never fires. *Domain 2, Integration Resilience. Read:* [21.8 What stops a loop that never finishes?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/the-stops-you-add-yourself/)

**11. C.** A request id names one call on the provider's side, so with the time and the error it lets them find exactly what happened. (A) the provider doesn't replay prompts, and logging them in full keeps data the logs shouldn't hold; (B) a user's screen and clock don't identify a call on the provider's side; (D) an API key must never be written to a log, and the provider doesn't need it to trace a request. *Domain 2, Integration Resilience. Read:* [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/)

**12. D.** A span times each piece of work and the trace ties the spans into one tree, so the slow call shows itself. (A) says that a run was slow, not where; (B) the model doesn't measure time, so its account is a guess; (C) a count shows how many calls ran, not which one was slow. *Domain 4, Failure-Mode Diagnosis. Read:* [21.10 How do I know which steps really ran?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/reading-a-trace/)

**13. A.** A run record is a short summary of one run that a person can read, pointing to the trace for detail. (B) 3,000 lines is exactly what the finance lead can't read; (C) the final message is the model's own account, and it can claim work that never ran; (D) averages hide what this one run did. *Domain 4, Failure-Mode Diagnosis. Read:* [21.10 How do I know which steps really ran?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/reading-a-trace/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-02-stops-failures-and-traces/` and pushed to your fork
- [ ] No secrets are committed, and no trace file holds a key
- [ ] Tests cover all six stop reasons and a retry with backoff
- [ ] Every run has a dollar cap checked before every model call
- [ ] `run.md` and `trace.png` show one real run, its cost and its request ids, and NOTES.md compares the cost with and without caching
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-02-done` and pushed

## References

- [Chapter 21. The Agent Loop by Hand](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/)
- [OpenTelemetry generative AI conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)

---

← [Step 01: The Agent Loop by Hand](../step-01-agent-loop-by-hand/) · [Roadmap](../README.md#roadmap) · [Step 03: The Connector as the Worker's Hands](../step-03-connector-as-hands/) →

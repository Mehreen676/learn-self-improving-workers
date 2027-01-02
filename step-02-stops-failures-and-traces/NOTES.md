# Step 02 notes: Stops, Failures and Traces

Resources: none yet
Portal: none
Model: claude-sonnet-5-6 (pinned in `worker/src/config.ts`)
Route: On my own
Hours: not recorded yet

## What I built and how to run it

Not finished. Tasks 1 to 5 are done in code: the Step 01 copy, the stop and failure plan, the budget and retry code, and tracing (with 108 tests passing in the fake-client suite). Task 6 (a real API run, with its cache check, run notes and trace image) is not done, because it needs a key and a spending limit that I have not created.

## Stops and failures (Task 2)

### Limits

- Maximum turns: 20 (approved).
- Dollar cost cap: pending. It is set only after real API usage data is available.
- Run time limit: pending, for the same reason.
- Per-request deadline: the smaller of a fixed request deadline and the time left in the run. The fixed number is pending.

Every limit is checked before every model call.

### Stop statuses and what happens

| Condition | Status | Retried? | Effect |
| --- | --- | --- | --- |
| The model finished | `finished` | no | none |
| Turn limit reached (one loop per company, max 20 turns per run) | `turn_limit` | no | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Cost cap reached (including before a retry, when the estimated next-call cost would exceed the remaining cost budget) | `cost_cap` | no | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Run time limit reached | `time_limit` | no | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Retry-after longer than remaining run time | `time_limit` | no wait, no retry | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Run-time deadline reached during retry | `time_limit` | no | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Model-call retries exhausted in a shared conversation (fixed maximum attempts) | `failed` | no | stop the entire batch; terminal shared model-call failure, so Decision 23 applies: keep completed invoice results based on acknowledged facts; mark incomplete and potentially affected invoices Needs a person |
| Model refused | `model_declined` | no | all invoices in the run are Needs a person, including invoices whose facts were already read |
| Output cut at max_tokens | `failed` | no | all invoices in the run are Needs a person, including invoices whose facts were already read |
| stop_sequence or model_context_window_exceeded | `failed` | no | all invoices in the run are Needs a person, including invoices whose facts were already read |
| list_open_invoices fails 3 times in a row | `failed` | no | stop the entire batch; preserve previously completed results. If the invoice list was retrieved, mark all remaining identified invoices Needs a person. If the invoice list was never retrieved, do not invent records or claim that any invoices were marked |
| Unhandled or missing stop reason (Decision 31) | `failed` | no | all invoices in the run are Needs a person, including invoices whose facts were already read |
| Authentication failure | `failed` | no | stop the entire batch; terminal shared model-call failure, so Decision 23 applies: keep completed invoice results based on acknowledged facts; mark incomplete and potentially affected invoices Needs a person |
| Invalid request (400), excluding spend-limit errors | `failed` | no | stop the entire batch; terminal shared model-call failure, so Decision 23 applies: keep completed invoice results based on acknowledged facts; mark incomplete and potentially affected invoices Needs a person |
| Spend-limit error (400, or 429 without retry-after) | `failed` | no | stop the entire batch; terminal shared model-call failure, so Decision 23 applies: keep completed invoice results based on acknowledged facts; mark incomplete and potentially affected invoices Needs a person |
| Tool guard: 3 consecutive failures of the same tool (per invoice) | `failed` | no | stop processing the current invoice; mark it Needs a person; continue with the other invoices |

### Retries

- The Anthropic SDK's `maxRetries` is set to 0. A custom retry wrapper does all retrying, so each attempt has its own span.
- Eligible transient errors: 408, 409, 429 with a `retry-after` header, 5xx (including 529), and connection timeouts.
- Not eligible: 429 without `retry-after` (a spend cap), any error whose `x-should-retry` header is `false`, and every 4xx not listed above.
- A `retry-after` value is respected, and so is `x-should-retry`.
- If the `retry-after` wait is longer than the remaining run time, the wrapper does not wait and does not retry. The run stops with `time_limit`, and the entire batch stops (see the table).
- A retry stops when either limit is reached: the fixed maximum number of attempts per model call, or the remaining run-time deadline.
- If the fixed maximum number of attempts is exhausted in a shared conversation, the entire batch stops with `failed` (see the table).
- If the run-time deadline is reached during a retry, the entire batch stops with `time_limit` (see the table). It is not `failed`.
- Before every retry, check whether the estimated next-call cost would exceed the remaining cost budget. If it would, do not retry; the entire batch stops with `cost_cap`.
- The method for estimating the next call's cost: pending.
- A failed attempt keeps its cost reservation unless official evidence confirms it was free. The reservation counts against the run's cost budget, and it is replaced by the actual usage when the call succeeds.
- Maximum number of attempts per model call: pending.
- Backoff timing: pending.

### Tool failures

- A tool error goes back to the model with `is_error: true`. The run continues.
- A tool that throws is caught, sent back with `is_error: true`, and the run continues.
- Guard: 3 consecutive failures of the same tool stop processing the current invoice (see the table above).
- The `list_open_invoices` tool has no PO. Its 3 consecutive failures stop the entire batch with `failed` (see the table above).

### Records

- One span for every attempt: attempt number, status, error type, request id (when there is one), wait time, and tokens and cost (when the call completes).
- Never recorded: the API key, or the body of an invoice.

### Tracing (Task 5)

- One trace per run. The root span is `lsiw.run <company>`. Every model attempt is a `chat <model>` span (CLIENT). Every tool call is an `execute_tool <tool>` span (INTERNAL).
- Convention pin: OpenTelemetry GenAI semantic conventions, repository `open-telemetry/semantic-conventions-genai`, commit `56cac97c800e7b669d0328098cf036583083690d`, status Development. The pin is also written into every trace file.
- Packages (exact): `@opentelemetry/api` 1.9.1 (1.10.0 does not match the SDK's peer range), `@opentelemetry/sdk-trace-base` 2.12.0. Transitive: `@opentelemetry/semantic-conventions` 1.45.0, used only to confirm the `error.type` name.
- GenAI attributes used: `gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.response.id`, `gen_ai.response.finish_reasons`, `gen_ai.usage.input_tokens` (includes cache read and cache write tokens, as the spec's Anthropic note says), `gen_ai.usage.output_tokens`, `gen_ai.usage.cache_read.input_tokens`, `gen_ai.usage.cache_write.input_tokens`, `gen_ai.tool.name`, `gen_ai.tool.call.id`, `gen_ai.tool.type`, `error.type`.
- Custom attributes (`lsiw.*`): request id, cost in USD, attempt number, attempt outcome, tool input summary, tool outcome, run company, run stop reason, run turns, run cost.
- Never recorded: `gen_ai.tool.call.arguments` and `gen_ai.tool.call.result` (opt-in in the spec, and they may hold sensitive data), raw tool input, tool results, API keys, and invoice bodies. The tool input summary holds at most 160 characters, short IDs only, and drops keys that look like secrets.
- Each retry attempt is its own span with its own attempt number. Retry behaviour is unchanged.
- Trace files are written to `worker/traces/` and ignored by `worker/.gitignore`. Format: `lsiw-trace-v1`.
- To view a trace: `npm run trace:view -- traces/<file>.json`, then open the `.html` file it writes in a browser. The viewer is a static file with no server and no network calls. I have not yet checked it in a browser.
- Tests: `test/trace.test.ts` (fake client only, no API call).

### Step 01 rules kept

- The match rules (decisions 1 to 11) do not change.
- Facts that were not read become Needs a person. Nothing is guessed.

## Decisions

Decisions 12 to 31 are the stop and failure decisions for this step. Decision 30 is pending approval. They are recorded here before the code that builds them. Decisions 20 to 24 were added on 2026-12-28 after the challenge round; decisions 12 to 19 are unchanged.

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| 12. Maximum turns: 20. | (a) 20, as decided (chosen). (b) A number set from real runs. | Me | I chose 20 turns because it gives the worker enough opportunities to complete the task while preventing an unlimited loop. | Not specified yet |
| 13. Retry layer: a custom retry wrapper, with the Anthropic SDK's maxRetries set to 0. | (a) Custom wrapper with maxRetries 0, as decided (chosen). (b) SDK retries only (default 2). | Me | I chose a custom retry wrapper so I can control retry behaviour and record each attempt separately in traces. | Not specified yet |
| 14. Per-request deadline: the smaller of a fixed request deadline and the time left in the run. | (a) Smaller of fixed deadline and remaining run time, as decided (chosen). (b) A fixed deadline only. | Me | I chose the smaller deadline so one request cannot exceed the remaining time available for the entire run. | Not specified yet |
| 15. Budget or time exhaustion stops the entire batch. Completed results are kept, and the remaining invoices are marked Needs a person. | (a) Stop the entire batch, as decided (chosen). (b) Stop only the current run. | Me | I chose to stop the entire batch to avoid unexpected costs and incomplete processing. Completed results are preserved, and remaining invoices need human review. | Not specified yet |
| 16. An authentication failure stops the entire batch. | (a) Stop the entire batch, as decided (chosen). (b) Stop only the current run. | Me | I chose to stop the entire batch because authentication problems affect all requests, not just one invoice. | Not specified yet |
| 17. Output cut at max_tokens is `failed`. | (a) `failed`, as decided (chosen). (b) `finished` with partial results. | Me | I chose failed because a truncated response may contain incomplete information and must not be treated as successful. | Not specified yet |
| 18. A model refusal is `model_declined`. | (a) `model_declined`, as decided (chosen). (b) `failed`. | Me | I chose model_declined because a refusal is different from a technical failure and should be recorded separately. | Not specified yet |
| 19. Tool guard: 3 consecutive failures of the same tool. | (a) 3 consecutive failures, as decided (chosen). (b) 2 consecutive failures. | Me | I chose three consecutive failures because one or two temporary errors should not immediately stop processing, but repeated failures need human attention. | Not specified yet |
| 20. Turn limit design (added 2026-12-28): one loop per company, with a maximum of 20 turns per run. If the turn limit is reached, the entire batch stops: completed results are kept, and the remaining invoices are marked Needs a person. A large batch (for example, 600 invoices) may not finish. I accept this trade-off. | (a) One loop per company, 20 turns, batch stop, as decided (chosen). (b) One run per invoice, each with its own 20 turns. | Me | I prefer one controlled run because separate runs for every invoice could increase API costs and overhead. Safety and preserving incomplete work are more important than automatically finishing the entire batch. | Not specified yet |
| 21. Retry-after longer than the remaining run time (added 2026-12-28): the wrapper does not wait and does not retry. The run stops with `time_limit`, and the entire batch stops. | (a) Stop the run with `time_limit` and stop the batch, as decided (chosen). (b) Wait anyway. | Me | I chose not to wait because the retry-after delay exceeds the time remaining in the run. Waiting would violate the run deadline, so stopping the batch with time_limit is safer. | Not specified yet |
| 22. Retry stop conditions (added 2026-12-28): a fixed maximum number of attempts per model call, and the remaining run-time deadline. Retrying stops when either limit is reached. If the run-time deadline is reached, the entire batch stops with `time_limit`. | (a) Both limits, as decided (chosen). (b) Attempts only. (c) Run time only. | Me | I chose both limits because the maximum attempt count prevents unlimited retries, while the run-time deadline ensures retries do not continue beyond the time available for the batch. | Not specified yet |
| 23. Terminal shared model-call failures (added 2026-12-28; updated after the scope and definition review). Definitions: acknowledged facts are facts successfully sent to the model before a successful model reply; potentially affected facts are facts sent in a shared model request that failed without a successful reply. The entire batch stops with status `failed`. Completed invoice results are preserved, based on acknowledged facts. Incomplete and potentially affected invoices are marked Needs a person. This rule applies to all terminal shared model-call failures: authentication failures, invalid requests, retry exhaustion, and other non-retryable model-call errors. Budget, cost and time-limit stops keep their separate rules. This replaces the earlier per-invoice rule for model-call retry exhaustion. | (a) Stop the entire batch with `failed`, with the acknowledged-facts rule above, as decided (chosen). (b) Mark only the current invoice as failed (the earlier rule; it cannot identify the invoices of a shared call). | Me | The failed call may affect multiple invoices and we cannot reliably identify which invoices were affected, so continuing could produce incomplete or misleading results. | Not specified yet |
| 24. Tool failure guard stays per-invoice (added 2026-12-28): 3 consecutive failures of the same tool mark the current invoice as failed and Needs a person, and the batch continues. | (a) Per-invoice, as decided (chosen). (b) Stop the entire batch. | Me | Tool calls can be associated with a specific PO and invoice. | Not specified yet |
| 25. Cost-cap check before retries (added 2026-12-28): before every retry, check whether the estimated next-call cost would exceed the remaining cost budget. If it would, do not retry, and stop the entire batch with `cost_cap`. | (a) Check the estimated next-call cost before every retry, and stop the entire batch with `cost_cap` if it would exceed the remaining budget, as decided (chosen). (b) Retry without a pre-check. | Me | I chose the pre-check to prevent a retry from exceeding the run's approved cost budget. | Not specified yet |
| 26. Failed-attempt reservation (added 2026-12-28): count the full reservation against the run's cost budget unless official evidence confirms the attempt was free. On success, replace the reservation with the actual usage. The method for computing the input upper bound is pending. | (a) Keep the reservation unless official evidence confirms the attempt was free, as decided (chosen). (b) Release the reservation on failure. | Me | I chose to keep the reservation because failed attempts may still incur costs, and releasing it without evidence could allow the run to exceed its approved budget. | Not specified yet |
| 27. list_open_invoices (added 2026-12-28): after 3 consecutive failures, stop the entire batch with status `failed`. Preserve previously completed results. If the invoice list was retrieved, mark all remaining identified invoices Needs a person. If the invoice list was never retrieved, do not invent records or claim that any invoices were marked. | (a) Stop the entire batch with `failed`, as decided (chosen). (b) Skip the tool and continue. | Me | I chose to stop the batch because without the invoice list, the worker cannot safely identify or process the invoices. | Not specified yet |
| 28. Model refused, or output cut at max_tokens (added 2026-12-28): all invoices in the run are Needs a person, including invoices whose facts were already read. | (a) All invoices in the run Needs a person, as decided (chosen). (b) Keep the invoices already decided. | Me | I chose to mark every invoice Needs a person because a refusal or truncated response means the run cannot be trusted to have completed its decisions consistently. | Not specified yet |
| 29. stop_sequence or model_context_window_exceeded (added 2026-12-28): status `failed`, and all invoices in the run are Needs a person, with human review. | (a) `failed`, all run invoices Needs a person, with human review, as decided (chosen). (b) Needs a person without `failed`. | Me | I chose to require human review because these unexpected response conditions do not provide a reliable completed result for the run. | Not specified yet |
| 30. Backoff: exponential, without jitter. Numbers pending. | (a) Exponential, no jitter (pending approval). (b) Exponential with jitter. | Pending approval | Pending approval | Not specified yet |
| 31. Unhandled or missing stop reason (added 2026-12-28): any unhandled or missing stop reason produces status `failed`, and all invoices in the run are marked Needs a person. | (a) `failed`, all run invoices Needs a person, as decided (chosen). (b) Needs a person without `failed`. | Me | I chose this conservative fallback because an unexpected stop reason may leave the entire run incomplete or unreliable. Human review is safer than treating potentially affected invoices as successfully processed. | Not specified yet |

## Open items (pending)

- Dollar cost cap.
- Run time limit.
- Fixed per-request deadline.
- Maximum number of retry attempts per model call.
- Backoff timing.
- Method for estimating the next call's cost (used by the cost check before a retry).
- Method for computing the input upper bound used by the cost reservation (Decision 26).
- Backoff policy: exponential, without jitter, pending approval (Decision 30). No attempt counts or timing values are set.

## Practice

Not yet. Practice questions come after the step is built.

## Reflection

- What I learned:
- What was hard, and how I got past it:
- What I will learn next on my own:

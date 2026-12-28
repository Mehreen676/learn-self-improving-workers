# Step 02 notes: Stops, Failures and Traces

Resources: none yet
Portal: none
Model: claude-sonnet-5-6 (pinned in `worker/src/config.ts`)
Route: On my own
Hours: not recorded yet

## What I built and how to run it

Not finished. Task 1 (copy of the Step 01 worker and its checks) is done. Task 2 (this plan) is written. The stops, retries and tracing code comes later.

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
| Turn limit reached | `turn_limit` | no | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Cost cap reached | `cost_cap` | no | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Run time limit reached | `time_limit` | no | stop the entire batch; keep completed results; mark the remaining invoices Needs a person |
| Model refused | `model_declined` | no | the invoices of this run are Needs a person |
| Output cut at max_tokens | `failed` | no | the invoices of this run are Needs a person |
| Authentication failure | `failed` | no | stop the entire batch |
| Invalid request (400), excluding spend-limit errors | `failed` | no | stop the entire batch |
| Spend-limit error (400, or 429 without retry-after) | `failed` | no | stop the entire batch |
| Tool guard: 3 consecutive failures of the same tool | `failed` | no | stop processing the current invoice; mark it Needs a person; continue with the other invoices in the batch |

### Retries

- The Anthropic SDK's `maxRetries` is set to 0. A custom retry wrapper does all retrying, so each attempt has its own span.
- Eligible transient errors: 408, 409, 429 with a `retry-after` header, 5xx (including 529), and connection timeouts.
- Not eligible: 429 without `retry-after` (a spend cap), any error whose `x-should-retry` header is `false`, and every 4xx not listed above.
- A `retry-after` value is respected, and so is `x-should-retry`.
- Number of attempts: pending.
- Backoff timing: pending.
- A retry stops when the attempts run out, when waiting would pass the run time limit, or when the cost cap would be reached.

### Tool failures

- A tool error goes back to the model with `is_error: true`. The run continues.
- A tool that throws is caught, sent back with `is_error: true`, and the run continues.
- Guard: 3 consecutive failures of the same tool stop processing the current invoice (see the table above).

### Records

- One span for every attempt: attempt number, status, error type, request id (when there is one), wait time, and tokens and cost (when the call completes).
- Never recorded: the API key, or the body of an invoice.

### Step 01 rules kept

- The match rules (decisions 1 to 11) do not change.
- Facts that were not read become Needs a person. Nothing is guessed.

## Decisions

Decisions 12 to 19 are the stop and failure decisions for this step. They are recorded here before the code that builds them.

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

## Open items (pending)

- Dollar cost cap and run time numbers (after real usage data).
- Fixed per-request deadline number.
- Number of retry attempts, and backoff timing.

## Practice

Not yet. Practice questions come after the step is built.

## Reflection

- What I learned:
- What was hard, and how I got past it:
- What I will learn next on my own:

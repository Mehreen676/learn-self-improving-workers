# Step 04 notes: The Same Worker on the Claude Agent SDK

Deployed connector: none (this step is not deployed)
Neon branch: `step-04`, created from `step-03` (the code does not use it yet)
Model: claude-sonnet-5-6
Route: <your route: Semester edition / Fast track / On my own>
Hours: not recorded yet

## What I built and how to run it

Not started in code yet. This file records the design decision first, before any Step 04 code is written.

## Decisions

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| What counts as done (1): (1) Every invoice is processed exactly once. (2) No invoice is skipped or duplicated. (3) Only a full-match invoice is eligible for `propose_ready_to_pay`. (4) The tool only appends a proposal to `approvals.csv`; it never executes payment. (5) No invoice reaches `ready to pay` without explicit human approval. (6) The workflow continues only after a human approves or rejects the proposal. | (a) A run is done when the turn, time or cost limit stops it. (b) A run is done only when an acceptance check confirms every expected invoice was processed exactly once, every proposal is gated, and no payment happens without a recorded human decision, as decided (chosen). | Me | A limit only stops a run; it does not show the run answered every invoice correctly. Stockroom must not pay on a skipped, duplicated or unapproved invoice. | A decision to allow a proposal without a human decision, or to accept a run that a limit stopped before every invoice was processed. |

## Design challenge

Failure cases, and how the criteria above address each one:

- **A skipped invoice.** A paged list, a stopped run, or a model that answers early leaves an invoice unprocessed. Criterion 2 and the acceptance check compare the expected invoice list with the processed list, and refuse the hand-over if any invoice is missing.
- **A duplicated invoice.** A resumed run, a retry, or a model that reports one invoice twice processes it twice. Criterion 1 and the acceptance check count each expected invoice, and refuse if any appears more than once.
- **A proposal for an invoice that is not a full match.** A model error, or text inside an invoice, asks for a proposal anyway. Criterion 3 is enforced by the permission callback, which denies the call before it runs, using the invoice's recorded status.
- **A payment that happens by accident.** A tool that changes a payment status would bypass the approval. Criterion 4 means the tool has no payment code path at all, and a test checks that only the `approvals.csv` file is written.
- **A proposal that is applied without a decision.** A run that continues past a pending proposal can treat the invoice as ready. Criteria 5 and 6 mean the run pauses on each proposal, and only a recorded human approval or rejection can move it on.
- **A decision recorded twice, or for the wrong proposal.** A repeated command could approve the same proposal twice. The approval must name one proposal, and a second decision for it is refused.
- **A run that a limit stopped early.** A turn or cost limit can end the run before every invoice is processed. The acceptance check refuses that hand-over, so a limit alone never counts as done.

Open questions for your challenge round, which you answer yourself:
- How should the acceptance check treat an invoice that the connector cannot read?
- What should happen to a pending proposal if the process stops before a decision is recorded?

## Practice

Not yet. Practice questions come after the step is built.

## Reflection

- What I learned:
- What was hard, and how I got past it:
- What I will learn next on my own:

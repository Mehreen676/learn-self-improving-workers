# Step 04: The Same Worker on the Claude Agent SDK

Now you hand the loop to a library. In this step you run the same AP worker on the Claude Agent SDK and map every line of your step 3 loop to where the SDK does it, does it differently or leaves it to you. You give the worker its first action that needs a person, proposing that an invoice is ready to pay, and gate it two ways: a permission callback that answers at once, and an approval that pauses the run and resumes it when the person answers. This step ends the first milestone.

> 🏬 **Stockroom's ask:** Stockroom doesn't want to maintain its own agent runtime forever. Show what an SDK takes over, what it decides for us by default, and that nothing reaches "ready to pay" without a person.

> 🎓 **In a class?** This step is part of **class 3 of 20**. Open the [class 3 workspace](../docs/classes/class-03.md) for the day's plan and prompts. In class: instructions 1 to 5. At home: instructions 6 to 8, the run evidence, the practice questions and `NOTES.md`. Record defence 1 at home, then submit milestone 1. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [22.1 What does a library take over from my loop?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/from-your-loop-to-a-library/). The ladder from your own loop to an SDK and a hosted runtime.
- [22.2 Where did each line of my loop go?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/the-map/). The mapping table you fill in for your own code.
- [22.3 What does an SDK tell me about a run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/one-run-start-to-finish/). The four things to collect about every run.
- [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/). A permission callback, and an approval that hands the call back to resume later.
- [22.6 What ends a run, and is its answer good enough?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-counts-as-done/). A limit only stops a run; an acceptance check says its answer may be handed over.
- [22.9 What does an SDK still leave to me?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-an-sdk-still-leaves-to-you/). The runtime it leaves you.

**Official docs:**

- [Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview) and [TypeScript reference](https://code.claude.com/docs/en/agent-sdk/typescript).
- [Permissions](https://code.claude.com/docs/en/agent-sdk/permissions) and [User input and approvals](https://code.claude.com/docs/en/agent-sdk/user-input).
- [MCP in the SDK](https://code.claude.com/docs/en/agent-sdk/mcp) and [Sessions](https://code.claude.com/docs/en/agent-sdk/sessions).
- [Hooks](https://code.claude.com/docs/en/agent-sdk/hooks) and [Observability](https://code.claude.com/docs/en/agent-sdk/observability).

## Why this step matters

Every SDK chooses defaults for you: which built-in tools are on, where sessions are saved, where traces go, what it may spend. A worker for a paying client can't run on defaults you haven't read. Mapping your own loop to the SDK is how you find them.

## Why this technology in an AI Worker: the Claude Agent SDK

- **What it is.** Anthropic's library that runs the agent loop for you, with the same harness as Claude Code: tools, permissions, hooks, sessions and subagents.
- **Why an AI Worker uses it.** It removes the loop code you would otherwise maintain, and adds tested permission, approval and session handling.
- **What it solves.** Less code to own, and a standard place for the rules about who may run which tool.
- **Alternatives.** Your own loop (steps 1 to 3), Claude Managed Agents (step 5), or OpenAI's Agents SDK (an optional port below).

## What you will learn

- Run the worker on the Agent SDK, with your MCP connector and only the tools it needs
- Turn off every built-in tool the job doesn't need
- Map each line of your loop to the SDK in a table
- Gate a tool with a permission callback, and with an approval that pauses and resumes a run
- Add an acceptance check that decides whether a run's answer may be handed over
- Make your own design call (what counts as done), defend it against Claude's challenge, and record who decided what

## What you will build

`step-04-agent-sdk/worker/` runs the triage on the Claude Agent SDK, against the step 3 connector (copied and renamed `lsiw-step-04-connector`). A new tool, `propose_ready_to_pay`, records a proposal that an invoice can be paid. It never pays: in this step a proposal is a row in a local `approvals.csv`. A permission callback refuses it for any invoice that isn't a full match. For the rest, the run pauses, prints the proposal, and resumes when you approve or reject it on the command line. An acceptance check refuses to hand over a triage that lists an invoice twice or skips one.

## Key concepts

- **Harness**: The code around the model that runs tools, enforces permissions and keeps the session.
- **Permission callback**: A function the SDK asks before each tool call, which answers allow or deny at once.
- **Approval that resumes**: A tool call handed back to a person, with the run paused until their answer arrives.
- **Acceptance check**: A check on the final answer, separate from the limits that only stop a run.
- **The map**: Your table of where each line of your own loop went.

## Outline

1. From your loop to a library
2. The SDK's defaults, read and changed
3. Your connector in the SDK
4. The map
5. A permission callback
6. An approval that pauses and resumes
7. What counts as done

## Prerequisites

- [Step 3](../step-03-connector-as-hands/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 3 code.**

```text
Copy my step-03 code into step-04-agent-sdk/, skipping README.md, NOTES.md, run.md, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the connector Worker to lsiw-step-04-connector, create a Neon branch step-04 from step-03 and point the connector at it. Run npm install and all tests.
```

**2. Read the defaults and fill in the map.**

```text
Read the Agent SDK overview, TypeScript reference and permissions docs. List every default that matters for an unattended worker: built-in tools, permission mode, where sessions and traces are saved, and any spending or turn limits. Then make a table in NOTES.md with one row per part of my step 3 loop and where the SDK does it, does it differently, or leaves it to me, as in book lesson 22.2. Wait for my approval before changing code.
```

**3. Run the worker on the SDK.**

```text
Rewrite the worker on the Claude Agent SDK. Turn off every built-in tool, allow only my connector's four read-only tools, keep a turn limit and my dollar cap, and keep the OpenTelemetry trace with the run's session id and request ids. Run the triage for Karachi Foods and compare its result, cost and trace with step 3's.
```

**4. Add a gated action.**

```text
Add a local tool, propose_ready_to_pay, that appends a proposal row (invoice, company, reason, run id, time) to approvals.csv and never pays anything. Gate it two ways: a permission callback that denies it unless the invoice is a full three-way match, and, for allowed calls, an approval that pauses the run, shows me the proposal on the command line, and resumes with my answer. Add tests for allow, deny, approve and reject.
```

**5. Your design call: what counts as done.** The rail: no triage reaches a person until your own code has checked it. Yours: what the check demands. Nothing skipped and nothing listed twice is the minimum. Decide what else (a reason on every mismatch? amounts that add up? a cost ceiling?) and what happens to a triage that fails. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-04: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on what counts as done in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what happens to a triage my check rejects at 2 a.m., when nobody is watching, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**6. Build the acceptance check.**

```text
Add the acceptance check from my design call. At least, it refuses to hand over a triage that skips an open invoice or lists one twice, and records why. Then run the whole flow once for each company, approve one proposal and reject one, and write run.md for the Karachi Foods run.
```

**7. Optional: port to OpenAI.** Ask Claude to run the same worker on the OpenAI Agents SDK, with the same tools and the same approval, and to add a column for it to your map.

**8. Record your project defence** for milestone 1 ([SUBMITTING.md](../SUBMITTING.md#10-defend-your-project)).

## Testing targets

- Tests for the permission callback, the approval and the acceptance check
- One real run per company on the Agent SDK

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Thirteen scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 4` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A bookkeeping firm's worker runs on the Claude Agent SDK. Policy says every call to `post_journal_entry` must first write an audit line. The rule is in the system prompt, and a review found eleven postings with no audit line. What is the most reliable fix? *Choose one.*

- **A.** A check at the end of each month that lists every posting with no audit line, so a person can add the missing lines by hand.
- **B.** A firmer system prompt, with the rule in capitals and an example of a posting that has its audit line.
- **C.** A second agent that reads each finished run and writes any audit lines the first agent missed.
- **D.** A `PreToolUse` hook that writes the audit line, and denies the posting if that write fails.

**2.** A developer moves a claims worker to the Agent SDK. Permission prompts keep interrupting test runs, so they set the permission mode to `bypassPermissions` and plan to ship it that way. What should they do instead? *Choose one.*

- **A.** Keep `bypassPermissions` in production, and have someone review the full run log each morning for anything harmful or unexpected.
- **B.** Keep `bypassPermissions`, but add a system prompt telling the worker to ask before any tool that has an effect.
- **C.** Name the `default` mode, let only read-only tools run unasked, and send each tool with an effect through one tested rule.
- **D.** Switch to the plan mode in production, so the worker only ever plans and never runs a tool at all.

**3.** An Agent SDK worker has `approve_payment` on its list of allowed tools. The team also wrote a permission callback that refuses payments over $1,000, but a $4,000 payment went through and the callback never ran. Why? *Choose one.*

- **A.** The callback ran but returned too late, because callbacks run after a tool has finished.
- **B.** A tool on the allow list runs without asking, so the call was decided before it could reach the callback.
- **C.** Callbacks apply only to built-in tools, so custom tools need their limits in their descriptions.
- **D.** The model ignored the callback's answer because the payment request in the prompt was urgent.

**4.** An Agent SDK run for a logistics firm returns a polite final message, and the developer marks the job done. The result message also reports that the run ended on its turn limit after 25 turns. What should the code do? *Choose one.*

- **A.** Read how each run ended from the result's fields, and treat a run stopped by a limit as unfinished.
- **B.** Trust the final text, since the SDK produced it after the run, so it reflects whatever work was completed.
- **C.** Re-run the job with the same prompt and compare the two final messages, treating matching text as done.
- **D.** Raise the turn limit to 100, so runs like this one always reach a natural end before they stop.

**5.** Before Claude touches the SDK worker, you want it to read the code, list which files the new approval hook would change, and wait for your agreement. Which Code tab permission mode fits this first pass? *Choose one.*

- **A.** Auto mode, which has a background classifier check every action before it is allowed to run.
- **B.** Manual mode, which asks before each edit, so you can refuse any change you do not want.
- **C.** Plan mode, which explores the code and proposes a plan without editing any source files.
- **D.** Accept edits mode, which makes the file changes and shows you each diff once it is done.

**6.** A purchasing worker must not release a payment until a manager approves it, and managers sometimes answer the next day. Which design fits? *Choose one.*

- **A.** Keep the process running inside the permission callback, checking the approvals table every minute for up to a day.
- **B.** Ask the model to wait in its reasoning until a manager types "approved" in the conversation.
- **C.** Let the payment run, and send the manager a note so they can reverse it the next day if they disagree.
- **D.** Record the pending call, end the run as "needs approval", and resume it with the manager's decision when it arrives.

**7.** An Agent SDK worker behaves differently in CI than on the developer's laptop. On the laptop it picks up a personal settings file and a CLAUDE.md from the home folder; in CI there are none. What should the team do? *Choose one.*

- **A.** Set every option that loads files from the machine to empty, and give each environment its own configuration.
- **B.** Copy the developer's personal files into the CI image, so both environments load the same set of files.
- **C.** Run the worker in CI with a stronger model, so it no longer depends on the extra guidance the personal files were giving it.
- **D.** Commit the home-folder files to the repository, so every developer loads the same personal settings too.

**8.** An AP worker on the Agent SDK needs only four read-only lookups from its connector. A review finds it can also run shell commands, write files and fetch web pages through the SDK's built-in tools. Which change follows least privilege? *Choose one.*

- **A.** Keep the built-in tools, and add a hook that logs every shell command so the team can review them later.
- **B.** Give the worker only the four connector tools, and turn off every built-in tool it doesn't need.
- **C.** Keep the built-in tools, but tell the worker in its instructions to use only the four connector tools.
- **D.** Move the worker into a container, so that a shell command can't reach anything important on the host.

**9.** A team moved its worker from a hand-written loop to an agent SDK. Which TWO jobs does the SDK still leave to the team? *Choose two.*

- **A.** Calling the model again after each tool result, until the stop reason says it is done.
- **B.** Sending each tool's result back to the model, matched to the id of its call.
- **C.** Deciding where the run's traces go, and what may leave the company in them.
- **D.** Deciding what the worker's process inherits, such as environment variables and files.

**10.** A clinic's worker runs on an agent SDK whose tracing is on by default. A privacy review finds full prompts, patient names included, in the vendor's tracing dashboard. What should the team have done before the first run? *Choose one.*

- **A.** Masked patient names in the prompts with a regular expression, and kept the vendor's dashboard as it was.
- **B.** Decided where traces go, kept tracing off until then, and used a store they control.
- **C.** Asked the model not to include patient names in its answers, so the traces would hold none of them.
- **D.** Moved to a model that doesn't log prompts, since the model itself decides what each trace records and sends to the vendor.

**11.** A team moved its AP worker from a hand-written loop to an agent SDK. A month later nobody can say whether the old loop's $2 cost cap still applies. What should they have made during the move? *Choose one.*

- **A.** A table that maps each line of the old loop to its new home, and flags any line left with no home.
- **B.** A copy of the old loop kept running beside the SDK version, so the two can be compared at any time.
- **C.** A note in the README saying the SDK handles limits, so readers know where to look for each setting.
- **D.** A test that the SDK version gives the same answers as the old loop on the last week of invoices.

**12.** A developer wants each SDK run's cost, number of turns and the way it ended, for the run record. Which source should they use? *Choose one.*

- **A.** The model's last message, after asking it in the prompt to report its own cost and turns at the end.
- **B.** The provider's monthly invoice, divided by the number of runs that the worker made in that month.
- **C.** A count of the lines in the run's log, which grows by about the same amount with each turn of the run.
- **D.** The SDK's final result message, adding yourself any fact that your SDK leaves out, such as the cost.

**13.** An SDK worker for a travel agency once ran 180 turns on one booking. The developer had assumed the SDK sets a sensible turn limit by default. What should they do? *Choose one.*

- **A.** Tell the model in the system prompt to finish every booking within twenty turns at the most.
- **B.** Set the SDK's turn and budget limits explicitly, and test that each one really does stop a run.
- **C.** Keep the defaults and alert the team whenever a run passes one hundred turns, to stop it by hand.
- **D.** Switch to a faster model, so that a long run of many turns finishes before anyone notices the cost.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. D.** A hook runs at a fixed moment in code, so a required action happens every time, not when the model remembers. (A) finds the failures weeks later and enforces nothing at the moment of the call; (B) still leaves a required action to the model's discretion, which is what failed eleven times; (C) records the gap after the posting, instead of making the audit happen first. *Domain 1, Agent SDK Construction and Hooks. Read:* [28.5 Hooks as deterministic enforcement](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/hooks-as-deterministic-enforcement/)

**2. C.** Never use a setting that skips every check; name the mode yourself and route every effect through a rule you wrote and tested. (A) finds harm after it has happened, with nothing to stop it first; (B) turns every check off and leaves only an instruction the model may not follow; (D) stops the worker doing its job instead of deciding which calls may run. *Domain 1, Agent SDK Construction and Hooks. Read:* [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/)

**3. B.** The allow list is for tools that may run without asking; a tool with an effect stays off it, so your rule gets the final say. (A) the callback is asked before the tool runs, when nothing else has decided the call; (C) custom tools go through the same permission chain as built-in ones; (D) the model never sees or overrides a permission decision; code makes it. *Domain 1, Agent SDK Construction and Hooks. Read:* [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/)

**4. A.** Read what each run was given and how it ended, in whichever form the SDK reports it. (B) the last text can sound finished when the run was cut off; (C) two runs that hit the same limit can end with the same text; the result fields say how each run ended; (D) hides the signal without checking whether the work is done, at four times the possible cost. *Domain 4, Failure-Mode Diagnosis. Read:* [22.3 What does an SDK tell me about a run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/one-run-start-to-finish/)

**5. C.** Plan mode reads and proposes but does not edit source; you change mode once the plan is agreed. Checked against Anthropic's docs in December 2026. (A) the classifier lets safe edits through with no plan for you to agree; (B) it starts editing at once; you judge single changes, not a plan; (D) it edits files before you have agreed to anything. *Domain 3, Claude Code Operation. Read:* [12.3 Permissions, and plan before you act](https://agentfactory.panaversity.org/building-ai-workers/agentic-coding/permissions-and-plan/)

**6. D.** An approval that may take a day pauses the run and hands the call back; the run resumes with the decision. (A) ties up a live process for hours and loses the call if it restarts; (B) the model can't wait, and a typed word in the chat is not a recorded approval; (C) moves money before the approval it needs. *Domain 1, Agent SDK Construction and Hooks. Read:* [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/)

**7. A.** Let each run read only the configuration written for it, and set every default that loads files to empty. (B) spreads one person's settings to every run, and they will drift again; (C) changes the model to hide a configuration difference; (D) makes personal files part of the product without review of what they set. *Domain 2, Configuration and SDLC Integration. Read:* [30.5 Configuration that travels](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/configuration-that-travels/)

**8. B.** Give a worker only the tools its job needs, and read the tool list each run reports. (A) records risky calls instead of removing tools the job never needs; (C) an instruction is not a limit; the tools are still there to be called; (D) contains the damage but still hands the worker tools its job doesn't need. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [22.4 Which tools can the worker see, and where does each call run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/tools-and-where-each-call-runs/)

**9. C, D.** An SDK runs the loop, not your runtime: what the process inherits, where files and traces go, spend and upgrades stay yours. (A) the loop itself is exactly what an SDK takes over; (B) the SDK now runs the loop, including returning results with their ids. *Domain 1, Agent SDK Construction and Hooks. Read:* [22.9 What does an SDK still leave to me?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-an-sdk-still-leaves-to-you/)

**10. B.** Decide where traces go before the first run, and turn the default off until you have agreed what may leave. (A) a pattern misses names it doesn't expect, and the rest of the record still goes to a place nobody chose; (C) the names are in the inputs the trace records, not only in the answers; (D) the SDK's tracing setting decides what is exported, not the model. *Domain 2, Application Boundary and Surface Behavior. Read:* [22.8 Where do traces go?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/where-traces-go/)

**11. A.** The map records where every line of your own loop went: an SDK option, a hook, a callback or your own code. A line with no home, such as the cap, then shows. (B) running two versions doubles the cost and still doesn't say where the cap lives; (C) assumes the SDK took over a limit it may not enforce; (D) the same answers on ordinary invoices say nothing about a limit that matters only on a runaway run. *Domain 1, Agent SDK Construction and Hooks. Read:* [22.2 Where did each line of my loop go?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/the-map/)

**12. D.** The SDK's last message says how the run ended (its subtype) and often its turns and cost; where an SDK leaves a fact out, you add it, as your own loop did. (A) the model can't see its own cost, so it will guess; (B) an average hides each run, and the invoice arrives a month late; (C) log lines are a poor stand-in and say nothing about cost or how the run ended. *Domain 1, Agent SDK Construction and Hooks. Read:* [22.3 What does an SDK tell me about a run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/one-run-start-to-finish/)

**13. B.** The limits that stop a run are yours: set them yourself and prove each one fires, rather than trusting a default. (A) the model doesn't stop itself for cost, and a prompt is not a limit; (C) a person watching for alerts is slower than a limit in code; (D) a faster model still runs every turn, and every turn still costs money. *Domain 1, Agent SDK Construction and Hooks. Read:* [22.6 What ends a run, and is its answer good enough?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-counts-as-done/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-04-agent-sdk/` and pushed to your fork
- [ ] No secrets are committed
- [ ] Every built-in tool the job doesn't need is off, and NOTES.md lists each default you changed
- [ ] NOTES.md has your map: every part of your loop and where the SDK put it
- [ ] `propose_ready_to_pay` is denied for any invoice that isn't a full match, and allowed calls wait for your approval
- [ ] `run.md` and `trace.png` show one run with one approval and one rejection
- [ ] **Project defence** recorded and linked in NOTES.md (milestone 1)
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-04-done` and pushed

## References

- [Chapter 22. Agent SDKs](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/)
- [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview)

---

← [Step 03: The Connector as the Worker's Hands](../step-03-connector-as-hands/) · [Roadmap](../README.md#roadmap) · [Step 05: A Hosted Worker on Claude Managed Agents](../step-05-hosted-worker/) →

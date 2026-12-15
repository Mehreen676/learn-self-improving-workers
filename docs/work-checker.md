# The work-checker skill: check a step before you commit it

The **work-checker** is one of the bootcamp's two skills (in [`skills/work-checker/`](../skills/work-checker/), with a zip to upload in [`skills/`](../skills/)). You add it to your Claude account in [Step 00](../step-00-readiness-check/README.md#build-it-with-claude-code), instruction 2. Then, before you commit a step, you ask for a check in that step's thread in your Claude project:

```text
Use the work-checker skill to check my step 12 before I commit.
```

Once the step has deployed something (the connector from step 3, the portal from step 6) and its URLs are in the step's `NOTES.md`, the same prompt also checks them live. To check only that, for example right after a deploy, ask:

```text
Use the work-checker skill to check that my step 12 connector refuses anyone who hasn't signed in, and that my portal answers.
```

## What it does

It works in two halves, kept apart:

1. **Code checks the rules** (`scripts/check.py`, no AI inside, so the same folder always gives the same report). It finds:
   - **missing files and run evidence**: `run.md` and `trace.png` in every build step, and every file the step's submission checklist names (`portal.png`, `eval-report.md`, `ARCHITECTURE.md`, `SECURITY.md`, `RUNBOOK.md`, `JOB.md` and so on), and in steps 26 to 28 the exam files;
   - **gaps in `NOTES.md`**: your route and hours, the model the worker ran on, the portal URL from step 6, the practice record (`Practice:` and `Missed:`), a Decisions table with your design call marked **Me**, the defence link at a milestone, the three reflection lines ([the layout](notes-template.md));
   - **the design call, committed first**: a commit for it (`step-12: design call`) that changes `NOTES.md` and holds no code, with the code committed after it ([Design calls](design-calls.md));
   - **secrets**: API keys, Stripe keys, connection strings with a password, private keys, and files that must never be committed (`.env`, `.dev.vars`, `node_modules/`, `.wrangler/`, `.cloudflare/`, `dist/`);
   - **the bootcamp's rules** from `AGENTS.md`: `cloudflare.config.ts` and no Wrangler, each Worker named `lsiw-step-NN-<part>` with no earlier step's name left, Zod 4, the step's scripts, a budget on every run, no tool that takes a company or user ID, no data kept in a deployed Worker's memory, MCP SDK v2 and `createMcpHandler` in the connector (never `McpAgent`), forced row-level security and no `BYPASSRLS`, `ARCHITECTURE.md`, a cross-tenant test suite from step 6, and from step 12 the action layer as the only writer of ledger, outbox and approvals rows, the architecture check and injection tests;
   - **whether it runs**: in your project thread it runs `npm run typecheck` and `npm test` in each part, and the architecture check, and reports what passed and what failed. It doesn't run the eval unless you ask, because the eval calls the model and spends from your Console workspace;
   - **whether what you deployed is safe from a stranger**: it calls your connector's `/mcp` URL without signing in. It must refuse the call (401), point to where to sign in, and refuse a made-up token; a connector that answers a stranger is a cross-tenant leak. It also opens your portal's URL, which must answer. It never signs in and never sends a key.
2. **Claude reviews what code can't judge**: each item of the step's submission checklist against your files, whether the code builds the choice you recorded in your design call, where the company really comes from, whether every governed action goes through the action layer, whether your cross-tenant tests and evals really test what they claim. Every lead comes with a quote, the file and the line. Claude never judges your design call or suggests which option to pick.

It saves the code's report unedited as `step-check.md` in the step's folder (with a seal, so an edit shows), and Claude's review beside it as `step-check-review.md`. In the chat you get four short parts: **Passed**, **To look into**, **Your decisions** and **Ready to commit**. Commit the two files with the step if you like; they help a grader see what you checked.

## What it doesn't do

- **It doesn't fix your work.** It points to the file and the line; you fix it in your step's thread.
- **It doesn't grade.** Only the rubric in [SUBMITTING, section 9](../SUBMITTING.md#9-how-each-step-is-graded) and the grader do. "Ready to commit" means it found nothing blocking, not that the step will pass.
- **It isn't proof.** A rule that holds in the code is not a worker that is safe. Your own cross-tenant suite, acting as another company, and your eval report are the proof; the checker only makes sure they are there and passing.
- **It never commits, tags, pushes, deploys or spends.** You do those yourself, as always.

## Where to run it

| Where | What it can check |
| --- | --- |
| A thread of your Claude project (the usual place) | Everything, including the typecheck, the tests, git, the design-call commit and tags. Run `npm install` in each part first if you haven't |
| The Code tab of Claude Desktop | The same; the skill is already in `.claude/skills/` |
| The chat tab, with files attached | Files, notes, secrets and rules only: no tests, git or tags. Use it only when you can't open your project |

The first time in a conversation it runs its own self-test (51 planted mistakes, each caught); if the self-test fails, don't trust the report.

# The code half's commands

Run every command from anywhere inside the learner's fork (the script finds the fork's root itself, so the step folder or one of its parts is fine), with the path to `scripts/check.py` wherever this skill is installed. Add `--save FILE` to keep the report; a saved report ends with a seal, so a later `stepcheck` can tell if it was edited.

## stepcheck STEP [--run] [--eval] [--live] [--url URL] [--portal URL]

The check before a commit. It reads the step's README (its **Submission checklist**) and the step's files, and reports in sections:

| Section | What it looks for |
| --- | --- |
| Files and run evidence the step asks for | Steps 1 to 25: `NOTES.md`, `run.md`, `trace.png`, and every file the checklist names in backticks (`portal.png`, `eval-report.md`, `ARCHITECTURE.md`, `SECURITY.md`, `RUNBOOK.md`, `JOB.md`, `.env.example`, `evals/holdout/` and so on), found at that path in the step or inside one of its parts. Steps 26 to 28: the `exam/` and step files their checklists name. A Connector sitting screenshot is optional where the checklist offers Part I's sittings instead |
| NOTES.md | `Route:` (one route), `Hours:` (numbers), `Model:` (steps 1 to 25), `Portal:` with this step's URL (steps 6 to 25), the practice record `Practice: 11 of 13 (...)` and a `Missed:` line when something was missed (steps 1 to 25), a `## Decisions` table with a row marked **Me**, a defence video link at steps 4, 7, 11, 16, 20 and 25 (and a demo video at 25), and the three reflection lines |
| Git and the design call | `.dev.vars`, `.env`, `node_modules/`, `.wrangler/`, `.cloudflare/` or `dist/` tracked by git; a lockfile beside each `package.json`; a commit whose message names the design call (`step-NN: design call`), that it changes `NOTES.md` and holds no code, and (steps 1 to 25) that code was committed after it; the `step-NN-done` tag; files not committed yet |
| Secrets | Anthropic, OpenAI, Stripe and GitHub keys, webhook secrets, private keys, Cloudflare tokens, Postgres connection strings with a password, and secrets assigned in code or config. Placeholders (`<...>`, `your-...`) are ignored |
| Stack, tenancy and safety rules (steps 1 to 25) | From `AGENTS.md`: no `wrangler.jsonc`, `wrangler.toml` or `wrangler` dependency; each `cloudflare.config.ts` sets `compatibilityDate`, no `nodejs_compat`, and names its Worker `lsiw-step-NN-<part>`, with no earlier step's name left; Zod 4 in every part; the `dev`, `test`, `typecheck`, `deploy` (from 5) and `eval` (from 8) scripts; no module-level collection written to in a deployed Worker; a run budget in the code (from 2); no company or user ID in a tool's input. From step 3: MCP SDK v2, never `McpAgent`, `createMcpHandler` in the connector, `FORCE ROW LEVEL SECURITY`, no `BYPASSRLS`, `set_config`, `ARCHITECTURE.md`. From step 6: a cross-tenant test file. From step 12: an `actions/` part, `scripts/check-architecture.sh`, no ledger, outbox or approvals rows written outside `actions/`, and injection tests |
| Exam rules | No Mock A or Mock B question copied into a file the learner wrote (code compares the text; you never read the mocks) |
| Typecheck, tests, eval and architecture (`--run`) | In each part with a `package.json` and `node_modules`: `npm run typecheck` and `npm test -- --run`, each with its exit code and what it said; with `--eval`, also `npm run eval` (it calls the model and spends); and `bash scripts/check-architecture.sh` wherever it exists. Not available in the chat tab |
| The live connector and portal (`--live`, steps 1 to 25) | From step 3, calls the connector's `/mcp` URL from `NOTES.md` (or `--url`) with a `tools/list` request in the 2026-07-28 shape, without signing in, one try, 20-second timeout, no secret sent: it must not list tools, must answer 401 with `WWW-Authenticate: Bearer resource_metadata="…"`, that metadata must name `authorization_servers`, and the token `not-a-real-token` must be refused. From step 6, opens the `Portal:` URL (or `--portal`), which must answer. Anything behind sign-in is not tested: `run.md`, `trace.png` and `portal.png` cover it |
| Saved checker reports | Any report in the step edited after it was saved |

The rule checks read the code's text, not its meaning: a hit is a lead. A module-level `Map` that only holds constants, or an ID field in a queue envelope rather than a tool's input, is fine once the learner has looked. Comments are ignored.

## rules STEP

Only the stack, tenancy and safety rules above, for one step.

## secrets FOLDER

Only the secret scan, for any folder (for example the whole fork before the first push).

## selftest

Builds a tiny fork in a temporary folder with planted mistakes (an earlier step's Worker name, `McpAgent`, Zod 3, a company ID in a tool's input, an approvals row written outside `actions/`, no run budget, code committed with the design call, a connection string, a committed `.env`, an edited report, a copied mock question, failing tests, an open connector and more) and shows each one is caught, with fake secrets built at run time. Run it the first time the skill is used in a conversation.

# Agentic Application Verification: Four Levels and an Evidence Package

*How you prove that a worker a coding agent helped you build actually does the job for the client: not only that its code compiles and its evals pass, but that the deployed worker behaves right and the books come out right. You build this before the production release in [step 16](../step-16-resilience-and-production/) and hand it to the client in the [capstone](../step-25-capstone-self-improving-worker/).*

> [!NOTE]
> **Where this idea comes from.** The four levels below come from a practitioner who builds agentic apps for clients and shared them with the Panaversity team in December 2026. It is one practitioner's view, not an industry standard or a named method you will find elsewhere. Some people call the whole set-up an "agentic application verification harness". In this bootcamp it is simply part of harness engineering: the checks you build around an agent so that you can trust what it built. It doesn't change the stack or what the worker does.

## The four levels

| Level | What it tells you | In this bootcamp |
| --- | --- | --- |
| **1. Source code** | How the worker is built | The typecheck, `ARCHITECTURE.md` and its check (from step 3), and your own review of the diff |
| **2. Automated tests** | Whether the assertions you wrote in advance pass | Unit and cross-tenant tests, the golden-set eval in CI (step 8), the fault drill (step 16) |
| **3. The running worker** | How the deployed worker behaves on a real run | The worker does a whole month-end run on staging, and an agent drives a real browser through the portal as a test company's user and reports what it saw |
| **4. Domain verification** | Whether the work is right for the business | The ledger, the outbox and the portal compared with a **business oracle**: totals you worked out yourself |

Your golden set from step 8 is already a level 4 check for single invoices: an expert confirmed each answer before any model ran. Step 16 adds the check a finance manager actually asks: after a whole run, do the books agree?

## Level 3: the running worker

At level 3 the agent gets "hands and eyes" on the deployed system: it opens a real browser, signs in to the portal the way a company's user would (you sign in; it never types a password), and reads what the page shows, the console errors and the network calls. Pick one driver and say why in `VERIFICATION.md`: **Claude in Chrome** or the browser built into the Claude app, **[Chrome DevTools for agents](https://github.com/ChromeDevTools/chrome-devtools-mcp)** (an MCP server that drives Chrome through the [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/), CDP), or a **[Playwright](https://playwright.dev/docs/intro)** script you keep and re-run. The browser uses only your synthetic test companies. It records what it saw (each invoice's state, the approvals waiting, the totals on screen) rather than a judgement like "looks good".

## Level 4: the business oracle

An **oracle** is a trusted source of the right answer. For the AP worker it is the canary company's month-end, worked out **by you, another way**: a spreadsheet of the test invoices, approvals and bank rows, from which you compute what should be paid, held, waiting and failed, the total paid per supplier, and what stays outstanding. It must not come from the worker's code or its ledger, or the check only proves that the worker agrees with itself.

Include at least one partial payment, one duplicate invoice, one invoice that needs an approval that never came, one currency or rounding edge, and one request that names the other company. Decide the rule for a match before you run it (money exact to the cent, every invoice in exactly one state). Choosing the cases and the rule is **your** design call: an agent may suggest cases, but you work out each answer yourself.

## The evidence package

The evidence package is what gives you, a grader or a client grounds to trust the agent's work: one file, `VERIFICATION.md`, in the step folder, plus the files it points to (`verification/oracle.md`, the browser's screenshots in `verification/browser/`, `eval-report.md`):

```markdown
# Verification: <step or product>, <date>, commit <short hash>

| Level | What ran | Result | Evidence |
| --- | --- | --- | --- |
| 1. Source code | typecheck, architecture check | pass | CI run <link> |
| 2. Automated tests | tests, golden-set eval, fault drill | pass, eval 94% (target 92%) | CI run, eval-report.md |
| 3. Running worker | month-end run on staging; Claude in Chrome on the portal | 1 mismatch, fixed | run.md, verification/browser/*.png |
| 4. Domain | canary month-end vs my spreadsheet, exact to the cent | 23 of 23 invoices, totals match | verification/oracle.md |

## What failed and what I changed
## What this does not prove
```

Write failures down rather than hiding them: a level that found a bug is doing its job. Say honestly what you did not check (for example, a real bank's statement format, or a month with ten times the volume). The evidence package is evidence, not a guarantee.

## Build it

The prompt is in [step 16, instruction 6](../step-16-resilience-and-production/README.md#build-it-with-claude-code), and the release in instruction 7 refuses to go ahead without it. In the capstone, the oracle comes from the client's acceptance tests and the evidence package is part of what you hand over.

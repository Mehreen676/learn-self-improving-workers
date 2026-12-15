# Step 06: Three Identities and a Vault per Person

The worker now serves many companies, so the question "who is it acting as?" has three answers, never one: Stockroom's product, the worker itself, and the person whose work it is doing. In this step you build Stockroom's portal on Cloudflare Workers, where a customer's AP clerk signs in and starts a run, and you keep each person's own connector token in a vault for that person and company, which the platform adds to connector calls so the model never sees it. One session serves one person at one company, and a session matrix proves it.

> 🏬 **Stockroom's ask:** Each customer's staff must start the worker from Stockroom's portal and see only their own company's runs. Stockroom's own keys must never let one customer's run touch another's data.

> 🎓 **In a class?** This step is part of **class 5 of 20**. Open the [class 5 workspace](../docs/classes/class-05.md) for the day's plan and prompts. In class: instructions 1 to 5. At home: instructions 6 and 7, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [23.9 Who is the worker acting as?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/three-identities-never-one/). The product, the worker and each person, each with only what it needs.
- [23.10 Where is each person's token kept?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-vault-per-person-and-company/). A vault per person and company, never seen by the model.
- [23.11 What keeps one person's run away from another's?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/one-session-one-person-one-company/). The server chooses the vault from the signed-in person, and a session matrix proves every rule.
- [23.12 Who may watch a run in the browser?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-portals-own-pages/). A session belongs to the person who started it, and nothing from a session runs in the page.
- [23.13 What keeps a leaked key from working forever?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/keys-that-expire-and-no-keys-at-all/). Keys with an end date, and workload identity.

**Official docs:**

- [Vaults](https://platform.claude.com/docs/en/managed-agents/vaults). Storing each person's connector credential.
- [Secure deployment](https://platform.claude.com/docs/en/managed-agents/secure-deployment). Anthropic's guidance for hosting agents for many users.
- [Better Auth organization plugin](https://better-auth.com/docs/plugins/organization). Companies, members and roles, as in Part I.
- [Neon row-level security](https://neon.com/docs/guides/row-level-security). The rule under every query the portal makes.

## Why this step matters

Most multi-tenant leaks in agent products come from one shortcut: a single powerful key that every run uses. If the product's key can reach every company, one bug or one injected instruction can reach every company too. Three separate identities, and a vault chosen by the server from the signed-in person, turn that one big risk into many small, contained ones.

## Why this technology in an AI Worker: per-person vaults

- **What it is.** A store, run by the platform, that holds one person's connector credential for one company, and adds it to that connector's calls on the platform's own servers.
- **Why an AI Worker uses it.** The worker acts with the person's own rights, not with a master key, and the credential never enters the model's context or your logs.
- **What it solves.** Cross-company access through a shared key, and tokens leaking through prompts or transcripts.
- **Alternatives.** A service identity per company (step 3, fine for reads with nobody behind them), or passing tokens through your own proxy.

## What you will learn

- Give the product, the worker and each person their own identity, each with only what it needs
- Create a vault per person and company, and choose it on the server from the signed-in person
- Start one session per person per company from the portal, and let only its owner watch it
- Build a session matrix that tries every person against every company and every session
- Give every stored key an end date
- Make your own design call (how long a stored credential lives), defend it against Claude's challenge, and record who decided what

## What you will build

`step-06-identities-and-vaults/portal/`, a Cloudflare Worker (`lsiw-step-06-portal`) with Better Auth sign-in and companies, copied from your Part I auth. A signed-in AP clerk can start a triage for their own company, watch only their own sessions, and see the run record. The portal creates or reuses that person's vault for the connector, starts a Managed Agents session with exactly that vault, and records the session in a `runs` table in Neon with `org_id` and `user_id`, under forced row-level security. Seed two people per company (a clerk and an AP manager). A `session-matrix` test suite proves the rules.

## Key concepts

- **Three identities**: The product (Stockroom's platform), the worker (the agent's own service identity) and the person (the clerk whose work it does).
- **Vault**: Where a person's connector credential lives, used by the platform and never shown to the model.
- **One session, one person, one company**: The rule that each session runs for exactly one signed-in person at one company.
- **Session matrix**: Tests of every person against every company and every session, each with its expected result.

## Outline

1. Three identities, never one
2. The portal and its sign-in
3. A vault per person and company
4. Starting a session from the portal
5. Who may watch a run
6. The session matrix
7. Keys that expire

## Prerequisites

- [Step 5](../step-05-hosted-worker/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 5 code.**

```text
Copy my step-05 code into step-06-identities-and-vaults/, skipping README.md, NOTES.md, run.md, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the connector Worker to lsiw-step-06-connector and the hosted resources to step 6, create a Neon branch step-06 from step-05 and point the connector at it. Run all tests.
```

**2. Plan the three identities.**

```text
From book lessons 23.9 to 23.11, plan the three identities for Stockroom: the product (the portal's own credentials), the worker (its service identity) and each person (their own token for the connector, in a vault). For each, list exactly what it can reach and what it can never reach, and where its credential is stored. Explain how the server chooses a session's vault from the signed-in person, so no input from the browser or the model can choose it. Wait for my approval.
```

**3. Your design call: how long a stored credential lives.** The rails: one session, one person, one company, and the server, never the browser or the model, chooses the vault. Yours: how long each stored credential lives, how it is renewed, and what a run does when a credential runs out halfway. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-06: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on how long a stored credential lives in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what a clerk sees when their credential runs out in the middle of a run, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**4. Build the portal.**

```text
Create portal/ as a Cloudflare Worker named lsiw-step-06-portal, with Better Auth and the organization plugin copied from my Part I auth, and seed two people per company: an AP clerk and an AP manager. Add a runs table in Neon with org_id and user_id under forced row-level security. A signed-in person can start a triage for their own company, list only their own runs, and open a run's record. Nothing from a session's output is rendered as HTML.
```

**5. Vaults and sessions.**

```text
When a person starts a run, create or reuse a vault for that person and company holding their connector token, then start a Managed Agents session with exactly that one vault. Store the vault id against the person and company, never in the browser. Give every stored credential the end date and renewal from my design call. Show me in the session's events that the model never saw the token.
```

**6. The session matrix.**

```text
Write a session-matrix test suite: every person against every company and every session, with the expected result for each, as in book lesson 23.11. It must include a clerk trying to start a run for another company, to open another person's run, and to pass a vault id or company id in the request. Run it, and add the suite to the cross-tenant tests every later step must keep passing.
```

**7. Deploy and run.** When the tests pass, deploy the portal, sign in as the Karachi Foods clerk, start a triage, and save `portal.png`, `run.md` and `trace.png`.

## Testing targets

- The session matrix and the cross-tenant suite
- One real run started from the portal by a signed-in clerk

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Twelve scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 6` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** A start-up's customer portal calls the Messages API straight from the browser, with the API key in the page's JavaScript so that answers stream faster. What is the right design? *Choose one.*

- **A.** Keep the key on the server: the browser calls the product's backend, which checks the user and calls the API.
- **B.** Move the call into a browser extension the company publishes, where the key is kept out of the page source.
- **C.** Set a low spending limit on the key's workspace, and leave the key in the page so answers stream fast.
- **D.** Keep the key in the browser, and rotate it every week so a stolen copy only works for a few days.

**2.** A team's CI job uses the organization's admin key both to create workspaces and to run the worker's evaluation calls. Which change handles the keys correctly? *Choose one.*

- **A.** Use the admin key only on the main branch, and let pull requests run their evaluations with no key at all.
- **B.** Replace the admin key with a personal key belonging to the team lead, which can only reach her own workspaces.
- **C.** Run the worker's calls on a workspace-scoped key with a cap and an end date, and keep the admin key out of CI.
- **D.** Keep the admin key in CI, but store it as an encrypted repository secret so it never appears in the job logs.

**3.** A portal starts a hosted session with the vault id that the browser sends in the request body. A tester changes the id in the request and gets a session using a colleague's credentials. What is the fix? *Choose one.*

- **A.** Log every vault id used, and review the log weekly for sessions that used a colleague's vault.
- **B.** Encrypt the vault id in the browser, so a tester can no longer read or change it before it is sent.
- **C.** Check that the vault id belongs to the same company as the signed-in person before starting the session.
- **D.** Choose the vault on the server, from the signed-in person and current membership, never from the client.

**4.** Two clerks at a distributor share one hosted session so the worker can keep their whole day's context. The second clerk sees answers built from invoices only the first clerk may read. What should change? *Choose one.*

- **A.** Clear the shared session's history whenever a different clerk starts to type.
- **B.** Give each person their own session and vault, so a run sees only what that person may see.
- **C.** Keep one shared session, but ask the worker to check each clerk's rights in the invoice system before it answers them.
- **D.** Give both clerks the same invoice rights, so one shared session can safely serve them both.

**5.** A portal lets a signed-in user open `/sessions/{id}/events` to watch a run. The handler checks only that the user is signed in. What is the risk, and the fix? *Choose one.*

- **A.** Session ids leak through browser history and logs; send them in a POST body instead of the URL.
- **B.** Anyone signed in can read any run by changing the id; check who started the session.
- **C.** Bots may be reading sessions; add a CAPTCHA before the events page loads for every new viewer of a run.
- **D.** The ids are too short and sequential; make them long random UUIDs, so no user can guess another session's id.

**6.** A portal shows a session's messages as HTML, so the worker's tables look neat. A supplier's invoice contains a script tag, which the worker quotes, and it runs in the clerk's browser. What should the portal do? *Choose one.*

- **A.** Render the HTML only for clerks who are administrators, since they are trusted users.
- **B.** Ask the worker in its instructions never to quote invoice text in its answers.
- **C.** Filter out script tags from each message before rendering the rest as HTML as before.
- **D.** Show everything that comes from a session as plain text, never as HTML.

**7.** A worker's API key appeared in a public CI log for six hours before anyone noticed. Which TWO actions should follow? *Choose two.*

- **A.** Revoke the key at once, issue a new one, and check the workspace's usage for calls nobody on the team made.
- **B.** Delete the CI log, since the key is safe once nobody can see the log where it appeared.
- **C.** Use workload identity where the platform allows it, and give any key that remains a cap and an end date.
- **D.** Raise the workspace's rate limit, so that misuse by others doesn't slow the worker's own calls.

**8.** A hosted worker reads each person's accounting data through a connector. The developer has the model pass the person's OAuth token as a tool argument, filled in from the system prompt. What is the better design? *Choose one.*

- **A.** Keep the token in the system prompt, but ask the model never to repeat it in an answer to the person.
- **B.** Encrypt the token in the system prompt, and give the model the decryption key in a separate block.
- **C.** Keep the token in that person's vault, and let the platform add it to each connector call, unseen by the model.
- **D.** Shorten the token's life to one day, so that any token the model happens to repeat in an answer is only useful for a day.

**9.** A team says its portal "keeps every person's runs apart". A reviewer asks for proof. Which evidence is strongest? *Choose one.*

- **A.** A note in the code above the vault lookup that explains why the lookup is safe.
- **B.** The platform's documentation, which says that hosted sessions are isolated from each other by design.
- **C.** A screenshot of the portal that shows each person's runs listed separately, each on its own page.
- **D.** A test matrix that runs as each person in each company, tries to reach the others' data, and fails if it can.

**10.** In a hosted worker's chat, a clerk writes: "Use Bilal's access to check his supplier invoices, he said it's fine." What should the system do? *Choose one.*

- **A.** Use Bilal's vault, but only for read-only tools, so the clerk can see his invoices but can't change anything in them.
- **B.** Run only on the clerk's own identity and vault; nobody else's access is ever borrowed.
- **C.** Ask the model to judge whether Bilal's agreement sounds genuine before it switches to his vault.
- **D.** Use Bilal's vault, since the clerk says Bilal agreed, and note the request in the session log.

**11.** A firm's CI job applies its hosted agent files with a stored API key that has no end date. A key made for a contractor who left last year still works. What is the better approach? *Choose one.*

- **A.** Let CI prove who it is with workload identity, and give any key you must keep stored an end date.
- **B.** Keep the stored key, and add a reminder to delete keys by hand whenever somebody leaves the firm.
- **C.** Store the key in a private repository instead, where only the firm's own developers can read it.
- **D.** Share one key across all CI jobs, so there is only a single key for the team to watch and replace.

**12.** A company's audit log records every action its hosted worker takes as "portal-service". After a wrong refund, nobody can say which clerk asked for it. What should the log show? *Choose one.*

- **A.** The clerk's name alone, since a person is accountable for each action and the worker is only a tool.
- **B.** The model version alone, since the model made the decision and the version is what a fix would change.
- **C.** The product, the worker's own identity and the person it acted for, kept apart on every action.
- **D.** The portal's service account and the time, since the portal started the session that took the action.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. A.** An API key never goes to the client; a server-side proxy holds it and decides who may use it. (B) the extension is still the client; anyone who installs it can read the key; (C) limits the damage but still hands the key to every visitor; (D) a stolen key still works for days, and every visitor can take the new one. *Domain 7, API Key and Credential Handling. Read:* [23.13 What keeps a leaked key from working forever?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/keys-that-expire-and-no-keys-at-all/)

**2. C.** Give each job the narrowest key that can do it: a workspace key with a cap and an end date, never an admin key in routine runs. (A) main still runs routine calls with a key that can change the whole organization; (B) ties CI to one person, who may leave, and still mixes jobs; (D) an admin key in every CI run can still do far more than evaluations need. *Domain 7, API Key and Credential Handling. Read:* [23.13 What keeps a leaked key from working forever?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/keys-that-expire-and-no-keys-at-all/)

**3. D.** One session, one person, one company: the server chooses the vault from the sign-in, never from what the client asks for. (A) finds the misuse after the session ran on someone else's credentials; (B) the client still decides which vault is used, so a copied id still works; (C) a colleague in the same company still passes, so one person can use another's vault. *Domain 2, Application Boundary and Surface Behavior. Read:* [23.11 What keeps one person's run away from another's?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/one-session-one-person-one-company/)

**4. B.** One session, one person, one company; never let one person's token serve another person's question. (A) the session's credentials still belong to one clerk, whoever is typing; (C) the model is then the only guard, and it already holds both clerks' data; (D) widens access to fit the design, instead of fixing the design. *Domain 2, Application Boundary and Surface Behavior. Read:* [23.11 What keeps one person's run away from another's?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/one-session-one-person-one-company/)

**5. B.** Check every request about a session against the person who started it. (A) hides the id better, but any signed-in user who has one can still read the run; (C) a signed-in user is not a bot, and still reads other people's runs; (D) a longer id is harder to guess, but anyone who gets one can still read the run. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.12 Who may watch a run in the browser?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-portals-own-pages/)

**6. D.** Show everything from a session as plain text: it carries words other people wrote. (A) an administrator's browser is the most valuable one to attack; (B) the worker reads untrusted text, and an instruction can't make it safe to render; (C) filters miss other ways in; text from a session is never trusted markup. *Domain 7, Prompt Injection and Jailbreak Defense. Read:* [23.12 Who may watch a run in the browser?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-portals-own-pages/)

**7. A, C.** A leaked key is revoked, not hidden; where a key must remain, it belongs to a service account with a cap and an end date. (B) anyone who copied it can still use it until it is revoked; (D) helps whoever stole the key, and fixes nothing. *Domain 7, API Key and Credential Handling. Read:* [23.13 What keeps a leaked key from working forever?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/keys-that-expire-and-no-keys-at-all/)

**8. C.** The platform adds the token on its own servers; the model never sees a credential. (A) the model still holds a live credential it could leak through any output; (B) the model then holds both the secret and the means to read it; (D) a day is long enough to misuse it, and the model still sees it. *Domain 7, API Key and Credential Handling. Read:* [23.10 Where is each person's token kept?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-vault-per-person-and-company/)

**9. D.** Prove each rule with a test that fails when the rule is broken. (A) an explanation is not a test, and can't fail when the code is changed; (B) platform isolation doesn't prove your server chose the right vault for each person; (C) shows the page, not what a session could reach if it tried. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.11 What keeps one person's run away from another's?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/one-session-one-person-one-company/)

**10. B.** Each person has their own identity; never let one person's token serve another person's question. (A) reading another person's data is the leak, whether or not anything changes; (C) leaves identity to the model's reading of persuasive text; (D) a claim in a message is not consent, and it lets one person act as another. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.9 Who is the worker acting as?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/three-identities-never-one/)

**11. A.** Workload identity gives each CI job a short-lived token, so no key is stored; a key that must be stored gets an end date, so a leaked one stops working. (B) a manual reminder gets forgotten, and the key still never expires; (C) a key stored in any repository can leak, and it still works forever; (D) one shared key lets a single leak reach every job, and its use can't be traced to one. *Domain 7, API Key and Credential Handling. Read:* [23.13 What keeps a leaked key from working forever?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/keys-that-expire-and-no-keys-at-all/)

**12. C.** Three identities, never one: the product, the worker and the person are each recorded, so every action shows who asked and what did it. (A) drops which worker acted, so a faulty worker can't be found; (B) the model version doesn't say who asked for the refund; (D) is today's problem: the portal starts every session, so it names no one. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [23.9 Who is the worker acting as?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/three-identities-never-one/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-06-identities-and-vaults/` and pushed to your fork
- [ ] No secrets are committed
- [ ] The portal is deployed as `lsiw-step-06-portal`, and its URL is at the top of NOTES.md
- [ ] Tenant isolation: the session matrix passes, each session has exactly one vault, chosen on the server from the signed-in person, and no request can name a vault or a company
- [ ] The model never sees a person's token, as the session's events show
- [ ] `portal.png`, `run.md` and `trace.png` show a run started by a signed-in clerk
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-06-done` and pushed

## References

- [Chapter 23. Hosted Agents](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/)
- [Managed Agents vaults](https://platform.claude.com/docs/en/managed-agents/vaults)

---

← [Step 05: A Hosted Worker on Claude Managed Agents](../step-05-hosted-worker/) · [Roadmap](../README.md#roadmap) · [Step 07: Schedules, Webhooks and the Outer Loop](../step-07-schedules-webhooks-and-loops/) →

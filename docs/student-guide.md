# Build and Sell Self Improving AI Workers: Student Guide

This guide is for students who take the bootcamp [Build and Sell Self Improving AI Workers: The CCDV-F Bootcamp Part II](../README.md) in a class with an instructor. It explains how the bootcamp and the classes work, then lists all 20 classes: what you will be able to do, what you build, what happens in class and at home, and what to read before the next class. You learn by building: in every class you add something real to one AI Worker for Stockroom, the bootcamp's client, run it, and prove from its trace and its tests what it really did.

## Start here

You don't need to read this whole guide now. Do these five things, and come back to the guide one class at a time.

1. **Before class 1:** work through the checklist in [What you need](#what-you-need): your Part I fork at `step-07-done` or later, the accounts, and a decision about Claude Pro and API credit. Without them, read [The free route, step by step](#the-free-route-step-by-step). Then try [Step 00's six checks](../step-00-readiness-check) on your own: each has a short test, and the ones you pass need no reading.
2. **Read [How every class works](#how-every-class-works)**, the one page that explains the rhythm of every class.
3. **Find your next class** in [The 20 classes at a glance](#the-20-classes-at-a-glance) or the contents below and read only that class: what you will be able to do, what you build, and what happens in class and at home.
4. **Before each class, do its reading.** It is listed at the end of the class before it. If you are short of time, read the lesson marked **If you read only one** first.
5. **When you are stuck,** follow the steps in [If you get stuck or fall behind](#if-you-get-stuck-or-fall-behind): ask Claude in your thread, then your study buddy, then the instructor.

**Every class, in one line:** read at home, then in class write your design call and commit it, plan the step with Claude, build it, run the worker and read its trace, let a classmate try to break it, and commit and push before you leave. At home, finish the step, save the run evidence, answer the practice questions without AI, and write your reflection in `NOTES.md`.

**Contents**

- [The 20 classes at a glance](#the-20-classes-at-a-glance)
- [Part 1: The bootcamp and how classes work](#part-1-the-bootcamp-and-how-classes-work)
- [How every class works](#how-every-class-works)
  - [Normal track and fast track](#normal-track-and-fast-track)
- [Part 2: The 20 classes](#part-2-the-20-classes)
  - [Class 1: Get set up and write the agent loop by hand](#class-1-get-set-up-and-write-the-agent-loop-by-hand)
  - [Class 2: Stops, traces and the worker's hands](#class-2-stops-traces-and-the-workers-hands)
  - [Class 3: The same worker on the Agent SDK](#class-3-the-same-worker-on-the-agent-sdk)
  - [Class 4: A hosted worker with a budget on every run](#class-4-a-hosted-worker-with-a-budget-on-every-run)
  - [Class 5: Three identities and a vault per person](#class-5-three-identities-and-a-vault-per-person)
  - [Class 6: Schedules, webhooks and the outer loop](#class-6-schedules-webhooks-and-the-outer-loop)
  - [Class 7: Measure the worker: golden sets and judges](#class-7-measure-the-worker-golden-sets-and-judges)
  - [Class 8: Output you can trust, context that lasts](#class-8-output-you-can-trust-context-that-lasts)
  - [Class 9: Workflows, agents and subagents](#class-9-workflows-agents-and-subagents)
  - [Class 10: The action layer: governed actions on money](#class-10-the-action-layer-governed-actions-on-money)
  - [Class 11: Guardrails and prompt injection](#class-11-guardrails-and-prompt-injection)
  - [Class 12: Cost, releases and invoices as files](#class-12-cost-releases-and-invoices-as-files)
  - [Class 13: Resilience and the production release](#class-13-resilience-and-the-production-release)
  - [Class 14: Versioned memory and dreaming](#class-14-versioned-memory-and-dreaming)
  - [Class 15: The promotion protocol: no untested lesson](#class-15-the-promotion-protocol-no-untested-lesson)
  - [Class 16: The always-on worker](#class-16-the-always-on-worker)
  - [Class 17: Check the work and run the service](#class-17-check-the-work-and-run-the-service)
  - [Class 18: Price the outcome and run a pilot](#class-18-price-the-outcome-and-run-a-pilot)
  - [Class 19: Capstone: a self-improving worker, sold as work](#class-19-capstone-a-self-improving-worker-sold-as-work)
  - [Class 20: Get ready for CCDV-F](#class-20-get-ready-for-ccdv-f)
- [Part 3: Grading, help and rules](#part-3-grading-help-and-rules)
  - [Grading and submission](#grading-and-submission)
  - [If you get stuck or fall behind](#if-you-get-stuck-or-fall-behind)
  - [Rules](#rules)
  - [What you need](#what-you-need)
  - [Glossary: every new word](#glossary-every-new-word)

## The 20 classes at a glance

One page to come back to each week. Each class's full section says what to do; this table says where you are.

| Class | Steps | You leave with | Also in this class |
| --- | --- | --- | --- |
| [1. Get set up and write the agent loop by hand](#class-1-get-set-up-and-write-the-agent-loop-by-hand) | 00, 01 | `step-00-done`, `step-01-done` pushed | — |
| [2. Stops, traces and the worker's hands](#class-2-stops-traces-and-the-workers-hands) | 02, 03 | `step-02-done`, `step-03-done` pushed | client role-play |
| [3. The same worker on the Agent SDK](#class-3-the-same-worker-on-the-agent-sdk) | 04 | `step-04-done` pushed | AI-free challenge, **defence** |
| [4. A hosted worker with a budget on every run](#class-4-a-hosted-worker-with-a-budget-on-every-run) | 05 | `step-05-done` pushed | client role-play |
| [5. Three identities and a vault per person](#class-5-three-identities-and-a-vault-per-person) | 06 | `step-06-done` pushed | — |
| [6. Schedules, webhooks and the outer loop](#class-6-schedules-webhooks-and-the-outer-loop) | 07 | `step-07-done` pushed | AI-free challenge, **defence** |
| [7. Measure the worker: golden sets and judges](#class-7-measure-the-worker-golden-sets-and-judges) | 08 | `step-08-done` pushed | client role-play |
| [8. Output you can trust, context that lasts](#class-8-output-you-can-trust-context-that-lasts) | 09, 10 | `step-09-done`, `step-10-done` pushed | — |
| [9. Workflows, agents and subagents](#class-9-workflows-agents-and-subagents) | 11 | `step-11-done` pushed | AI-free challenge, **defence** |
| [10. The action layer: governed actions on money](#class-10-the-action-layer-governed-actions-on-money) | 12 | `step-12-done` pushed | client role-play |
| [11. Guardrails and prompt injection](#class-11-guardrails-and-prompt-injection) | 13 | `step-13-done` pushed | — |
| [12. Cost, releases and invoices as files](#class-12-cost-releases-and-invoices-as-files) | 14, 15 | `step-14-done`, `step-15-done` pushed | — |
| [13. Resilience and the production release](#class-13-resilience-and-the-production-release) | 16 | `step-16-done` pushed | AI-free challenge, **defence** |
| [14. Versioned memory and dreaming](#class-14-versioned-memory-and-dreaming) | 17, 18 | `step-17-done`, `step-18-done` pushed | — |
| [15. The promotion protocol: no untested lesson](#class-15-the-promotion-protocol-no-untested-lesson) | 19 | `step-19-done` pushed | — |
| [16. The always-on worker](#class-16-the-always-on-worker) | 20 | `step-20-done` pushed | AI-free challenge, **defence** |
| [17. Check the work and run the service](#class-17-check-the-work-and-run-the-service) | 21, 22 | `step-21-done`, `step-22-done` pushed | client role-play |
| [18. Price the outcome and run a pilot](#class-18-price-the-outcome-and-run-a-pilot) | 23, 24 | `step-23-done`, `step-24-done` pushed | client role-play |
| [19. Capstone: a self-improving worker, sold as work](#class-19-capstone-a-self-improving-worker-sold-as-work) | 25 | `step-25-done` pushed | AI-free challenge, **defence**, two meetings or more |
| [20. Get ready for CCDV-F](#class-20-get-ready-for-ccdv-f) | 26, 27, 28 | `step-26-done`, `step-27-done`, `step-28-done` pushed | two meetings or more |

Every class ends the same way: your work checked, committed and pushed in GitHub Desktop, and nothing moves on unpushed.

## What this class aims for

> [!IMPORTANT]
> **A developer builds software that works. An AI-native engineer directs AI to build software that can be trusted. A Forward Deployed Engineer ensures that the software solves a valuable business problem.**

This class aims for all three, so it teaches three professional capabilities at the same time:

- **Build with AI.** You direct Claude through planned, small changes to a worker that runs on its own, check every change against the worker's traces, tests and eval report, and commit only what you have read.
- **Think independently of AI.** You make each step's design call before Claude sees it, and in the AI-free challenges and the project defences you read traces, diagnose failures and judge lessons with every AI app closed.
- **Deliver measurable value through AI.** In the client role-plays, the business-value sheet, the pilot and the capstone's adoption plan you find what the client really needs, price the work by the outcome, and show what it is worth to them.

Build with AI. Think independently of AI. Deliver measurable value through AI. Together they are the foundation for becoming one of the next generation of Forward Deployed Engineers.

## Competence first; the certificate follows

> [!IMPORTANT]
> **In this class, passing CCDV-F follows from real competence; it doesn't replace it.**

Many developer courses teach you to get code out of an AI. This bootcamp teaches you to **direct, check and govern** an AI Worker: give every run a budget, read what it really did from its trace, measure it against a golden set, gate every action on money behind an approval, and let it learn only lessons that passed a test. That is the skill clients pay a Forward Deployed Engineer for, and it is exactly what the exam's scenarios test.

The exam practice is still extensive. Every step from 1 to 25 ends with **10 to 14 scenario-based multiple-choice questions** in the CCDV-F 1.1 style, 306 in all, each with an explanation of why every wrong choice is wrong. Class 20 adds the exam's blueprint mapped to your own work, revision by objective, and the bootcamp's two full 70-question mocks. You prepare for the exam by building the worker, and the questions show you whether you can explain what you built.

**Which exam?** Anthropic's **CCDV-F** (Claude Certified Developer: Foundations) tests what Part I and Part II teach together, so this is the bootcamp you finish before you book it. Panaversity's **PCDV-F** mirrors it. If you did Part I's exam steps, class 20 starts from that work. The practice questions and mocks were written by Claude and checked against the book; an exam expert hasn't reviewed them yet.

## Where you are heading: seven milestones

The 20 classes take you through the README's seven milestones, so you can show something useful long before the end. Each milestone ends with a project defence, except the last, which ends with your booking decision.

| Milestone | Reached after | What you can do |
| --- | --- | --- |
| 1. The worker's loop | Class 3 (steps 1 to 4) | Write the agent loop by hand, stop it, trace it, give it tools, and run it on an agent SDK |
| 2. Hosted, for many companies | Class 6 (steps 5 to 7) | Host the worker for many companies, each person in their own session, on a schedule and on events |
| 3. Measured and reliable | Class 9 (steps 8 to 11) | Measure the worker, trust its output, keep long runs on track, and choose a workflow or an agent |
| 4. Safe and shippable | Class 13 (steps 12 to 16) | Gate every action, resist injection, control cost, take in files, survive faults and release to production |
| 5. A worker that learns | Class 16 (steps 17 to 20) | Give the worker a memory, a dream and a gate, and keep it on the job |
| 6. Run and sell the service | Class 19 (steps 21 to 25) | Check the work, run it to service levels, charge by the outcome, run a pilot for a new client, and deliver a worker of your own |
| 7. Ready for the exam | Class 20 (steps 26 to 28) | Know what CCDV-F 1.1 tests, revise the weakest objectives with evidence, sit two full-length practice exams, and book when the numbers say you are ready |

**Track your own progress.** Copy this list into your Step 00 `NOTES.md` and tick each class when its steps are tagged and pushed, and fill in what the class's runs cost (the total of its `run.md` cost lines; $0 on the free route). A ticked class is your own record: a milestone is reached only when its steps have passed.

```text
- [ ] Class 1: Get set up and write the agent loop by hand · API spend: $
- [ ] Class 2: Stops, traces and the worker's hands · API spend: $
- [ ] Class 3: The same worker on the Agent SDK (defence) · API spend: $
      Milestone 1 reached: The worker's loop
- [ ] Class 4: A hosted worker with a budget on every run · API spend: $
- [ ] Class 5: Three identities and a vault per person · API spend: $
- [ ] Class 6: Schedules, webhooks and the outer loop (defence) · API spend: $
      Milestone 2 reached: Hosted, for many companies
- [ ] Class 7: Measure the worker: golden sets and judges · API spend: $
- [ ] Class 8: Output you can trust, context that lasts · API spend: $
- [ ] Class 9: Workflows, agents and subagents (defence) · API spend: $
      Milestone 3 reached: Measured and reliable
- [ ] Class 10: The action layer: governed actions on money · API spend: $
- [ ] Class 11: Guardrails and prompt injection · API spend: $
- [ ] Class 12: Cost, releases and invoices as files · API spend: $
- [ ] Class 13: Resilience and the production release (defence) · API spend: $
      Milestone 4 reached: Safe and shippable
- [ ] Class 14: Versioned memory and dreaming · API spend: $
- [ ] Class 15: The promotion protocol: no untested lesson · API spend: $
- [ ] Class 16: The always-on worker (defence) · API spend: $
      Milestone 5 reached: A worker that learns
- [ ] Class 17: Check the work and run the service · API spend: $
- [ ] Class 18: Price the outcome and run a pilot · API spend: $
- [ ] Class 19: Capstone: a self-improving worker, sold as work (defence) · API spend: $
      Milestone 6 reached: Run and sell the service
- [ ] Class 20: Get ready for CCDV-F · API spend: $
      Exam prep finished (steps 26 to 28 complete)
      Ready to book (readiness gate met)
```

# Part 1: The bootcamp and how classes work

## The big idea: outcome as a service

Clients don't pay for software. They pay for work that is done, and done right. In a [short keynote](https://www.facebook.com/share/v/1FLUJtzSXp/) in December 2026, the innovation strategist Shawn Kanungo put it this way: "SaaS is dead," and "long live outcome as a service." It is one speaker's view, not proof, but it is the economic theme of *The AI Agent Factory* and of this bootcamp. The book's [outcome as a service](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/#outcome-as-a-service-the-theme-of-this-book) section makes the full case.

> **AI Workers are the means. Trusted outcomes are the value. Human accountability is the foundation.**

In this bootcamp you build an ambient worker sold by the outcome. Stockroom's AP desk worker wakes on schedules and webhooks (step 7), becomes always on (step 20) and is priced per supplier invoice closed (step 23), not per seat. Always on never means unwatched: it runs on a job definition you wrote, money never moves without a person's approval, and someone answers for every closed invoice.

## What a bootcamp is

A bootcamp is a hands-on training program in which you learn a practical skill by doing real work, step by step, instead of listening to lectures. A course teaches you *about* a subject; a bootcamp makes you *able to do* it, and asks you to prove it with work you built.

This bootcamp, **Build and Sell Self Improving AI Workers**, teaches you to build an **AI Worker**: a program that does a real job for many companies, runs on its own schedule, learns from its own work, and adopts a change only when evidence shows it helps without breaking safety, policy or quality. A week with no lesson worth keeping is a success too: refusing a bad lesson is the gate working. Then it teaches you to sell the work the worker does, not the software. Here is how it works:

- **Steps, not lectures.** It has 29 steps: Step 00 (a readiness check), steps 1 to 25 (the build, ending in a capstone) and steps 26 to 28 (exam preparation). Each step is one folder in the bootcamp's GitHub repository, with what to read, what to build, the prompts to give Claude, 10 to 14 practice questions and a submission checklist.
- **One worker that grows.** Every step from 1 to 24 adds to the same worker: it starts as a loop of a few dozen lines, gets stops and traces, uses your own Part I MCP server as its hands, moves to Claude Managed Agents, serves many companies, is measured, governed and released to production, learns from its own mistakes under a test and an approval, and ends as a service Stockroom sells by the invoice closed.
- **A client to work for.** Every step is a job for Stockroom, the made-up startup from Part I, and you are still its Forward Deployed Engineer (FDE).
- **Your own copy.** You make your own copy of the bootcamp on GitHub, called a *fork*, and commit your code to it. There is no starter or solution code: you write every line with Claude. The fork becomes a portfolio you can show clients and employers.
- **A book beside it.** The bootcamp is the hands-on companion to chapters 21 to 31 of [The AI Agent Factory](https://agentfactory.panaversity.org/). The book explains; the bootcamp is where you build.
- **Proof, not attendance.** Each step is graded on the code you commit, a real run with its record and trace, the step's tests and, from step 8, its eval report. You record short defences at six milestones, build a capstone, and prepare for **CCDV-F** and **PCDV-F**.

## How you learn: Read, Build, Defend

This bootcamp is taught with the **Panaversity AI Learning Framework (PALF): Read, Build, Defend**:

- **Read** the book at home, before class, for understanding.
- **Build** the step in class and at home, in your own fork, for skill.
- **Defend** your work, through design calls made with AI closed, project defences, AI-free challenges and grading against a public rubric, for proof. Defend doesn't mean you wrote, or can recite, every line: it means you understand what you submit, checked it and take responsibility for it ([What Defend means](ai-learning-framework.md#what-defend-means)).

That is why the classes follow the steps, not the book's chapters. The reading moves home, and class time goes to building, where the instructor helps most. Come to class having read, or you will spend it catching up instead of building. [The Panaversity AI Learning Framework](ai-learning-framework.md) explains each stage for this bootcamp.

## Our philosophy: learn by doing

You can't learn to drive by reading about driving; you learn by driving. Building with AI is the same: the book gives you the concepts, but the skill of directing an AI to build a worker, and judging whether what the worker did is right, comes only from doing it.

So this class is built on doing:

- **Every class ships something.** You add a real capability to your worker in every class, run it and read its trace. Nobody leaves with only notes.
- **The book prepares; the class builds.** The book's lessons are read at home. Class time goes to building, with the instructor beside you.
- **Checking is the skill we teach.** A worker's last message can say "all invoices matched" when the run stopped on its turn limit. The instructor's job in class is to teach you how to check: read the stop reason and the trace, run the golden set, read the ledger and the case record, and try to reach another company's data.
- **Mistakes are part of the lesson.** You plant problems in the seed data (step 1), attack your own worker with injected supplier text (step 13), inject faults on purpose and run a fault drill (step 16), and let the dream propose a bad lesson that the gate must stop (steps 18 and 19).
- **You make the decisions.** Every step has a **design call** that is yours: you write your options and your choice first, commit it, and only then let Claude challenge it. Claude never picks for you. Each milestone ends with a recorded defence of your own work.
- **Help fades as skill grows.** You first watch the instructor run the prompts, then run them yourself, then challenge and adapt them, and finish working from a brief on your own. The aim is a self-directed learner who can build the next worker for a client without a bootcamp.

## Your client: Stockroom

Every class is work for one client, so every feature has a business reason. **Stockroom** is the startup from Part I that sells AI-native back-office software to small distributors and retailers. Now it launches its first **AI-native service**: an **AP desk worker** that takes each customer's supplier invoices, matches each one to its purchase order and goods receipt, settles what matches, and works through the exceptions (a price that changed, a short shipment, an invoice sent twice) with the customer's staff. Its customers are companies, such as Karachi Foods and Lahore Traders, so everything you build serves many companies at once and keeps them apart.

**Everything here is simulated.** Stockroom, its customers, their suppliers, the bank and accounting system it talks to, and the Multan Wholesale pilot are all made up, with synthetic data. When a step says *production*, it means your own deployed accounts running that synthetic data, not a real client's money. That is what makes it safe to break things and learn.

Each step opens with **🏬 Stockroom's ask**: what the client needs from the step, and why. Read it first, because it is the reason behind every decision you make in the step.

**What you build for Stockroom, class by class:**

| Classes | The work for Stockroom |
| --- | --- |
| 1 to 3 | The worker's loop by hand, its stops, traces and costs, your Part I server as its hands, then the same worker on the Claude Agent SDK with its first gated action |
| 4 to 6 | The worker hosted on Claude Managed Agents with a budget on every run, three identities and a vault per person, and the morning run on a schedule and on events |
| 7 to 9 | A golden set and a checked judge, prompts and output a program can trust, context that lasts across long runs, and the payment run as a workflow with an agent for the exceptions |
| 10 to 13 | Governed actions on money (idempotency, a ledger and an outbox, approvals as rows, a case record), guardrails against injection, cost per invoice, invoices as files, and a production release that survives faults |
| 14 to 16 | A memory in four layers, a dream that proposes lessons, a promotion protocol that tests and approves each one, and an always-on worker that never acts twice |
| 17 and 18 | A review desk, service levels and incidents, pricing per invoice closed in Stripe test mode, and a pilot for a new company, Multan Wholesale |
| 19 | The capstone: a self-improving worker for a job you choose, sold as work |
| 20 | Exam preparation. Stockroom will pay for one CCDV-F attempt, so it wants you to book only when your scores say you are ready |

**Multi-tenancy runs through everything.** From class 5 every run belongs to one person and one company, and each company's memory is its own. Any way for one company to reach another's data, sessions or memory, or for a lesson learned from one company to reach another, fails a step outright, however good the rest is.

## How you work: your own fork, on your own computer

You work in your own copy of the bootcamp, on your own computer, with two apps side by side: **Claude Desktop**, where Claude writes and runs the code in a Claude project, and **GitHub Desktop**, where you read every change and keep it. Claude never commits or pushes; you do. It is the same way of working as Part I, and class 1 sets it up again for this bootcamp, following [Step 00](../step-00-readiness-check) and the README's [How we work](../README.md#how-we-work-local-first-human-in-the-loop).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/class-fork-and-step-loop-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="../assets/class-fork-and-step-loop-light.png">
  <img src="../assets/class-fork-and-step-loop-light.png" alt="Set up once, in class 1: the bootcamp, your fork on GitHub, your folder on your computer, a Claude project on that folder, and a Console workspace with a spending limit. Then, for every step: sync, write your design call and commit it before Claude sees it, plan with Claude and build, run the worker and read its trace, run the tests and the eval, read the diff and commit and push it yourself in GitHub Desktop, and tag the step." width="100%">
</picture>

The top row is set up once, in class 1. The bottom row repeats for every step, and the commit is always your own.

**Set up once:**

1. **Fork the bootcamp.** Signed in to GitHub, open [panaversity/learn-self-improving-workers](https://github.com/panaversity/learn-self-improving-workers), click **Fork**, keep your own account as the owner and the name `learn-self-improving-workers`, and click **Create fork**.
2. **Clone your fork to your computer.** In GitHub Desktop, choose **File → Clone Repository**, pick `<your-username>/learn-self-improving-workers` (yours, not panaversity's), and click **Clone**. If asked how you'll use the fork, choose **For my own purposes**.
3. **Create a Claude project on that folder.** In Claude Desktop, create a project, add your local `learn-self-improving-workers` folder (the repo root) and your GitHub fork, and write the project instructions: *Work in my local clone of learn-self-improving-workers. Read AGENTS.md first. Never commit or push: I review, commit and push in GitHub Desktop.*
4. **Make a Console workspace for the bootcamp.** In the [Anthropic Console](https://platform.claude.com/), create a workspace only for this bootcamp, set a **monthly spending limit** on it (a budget alert is not a limit), and create its key. The key goes only in a git-ignored `.env`, never in a prompt, a chat or a commit.
5. **Give Claude the least access it needs.** Let routine commands (`npm install`, `npm test`, `npm run triage`) run, and approve anything else yourself. Always refuse a `git push`, and any deploy or secret the step's prompt didn't ask for. Use Cloudflare, Neon and Stripe (test mode) accounts made for the bootcamp.

**Then, for every step:**

1. **Sync.** On your fork's GitHub page click **Sync fork → Update branch**, then **Fetch origin** and **Pull origin** in GitHub Desktop.
2. **Start a new thread** for the step in your Claude project. From step 2, the first prompt copies the previous step's code into the new folder, with its own names and resources (from step 3, its own Neon branch). Read Claude's plan before you let it start.
3. **Make the design call before any planning or building.** Copying the code in the step's first prompt decides nothing; everything after it does. So close every AI app, write at least two options and your choice in the Decisions table of `NOTES.md`, and commit it in GitHub Desktop (`step-NN: design call`) before you ask Claude to plan. Then let Claude challenge it; you decide.
4. **Build it, prompt by prompt.** Paste the step's prompts in order, and read what Claude proposes before you approve it.
5. **Check it yourself.** Run the worker, read its stop reason and its trace, run the tests, from step 6 the cross-tenant suite, and from step 8 the eval (`npm run eval`). Claude saying "it works" is not a check.
6. **Save the run evidence.** `run.md` (one real run: trigger, company and person, tools called, stop reason, cost and request ids), `trace.png`, and from step 6 `portal.png`. Read every line for keys and real names before you commit them.
7. **Read the diff, commit, tag and push.** In GitHub Desktop read every changed file, commit, then in **History** right-click the commit, choose **Create Tag…**, name it `step-NN-done`, and click **Push origin**.

Your work stays in your own fork. Never open a pull request to the bootcamp's repository; you submit through the form in [SUBMITTING.md](../SUBMITTING.md#8-submit-your-work).

## How every class works

- **Read the book at home, before class.** The reading for each class is listed at the end of the class before it, under **Read before class N**. The links go to the steps' Learn first lessons in the book.
- **Class opens with a recall and a short concept talk.** The instructor asks what you remember from last class, then spends 10 to 15 minutes on the new words and big ideas, with a Stockroom example. If you didn't read, a few **book catch-up** slides give you the minimum, but they are not enough to build the step well: read before you come.
- **Your design call comes before Claude.** Before the build, you write your options and your choice for the step's design call, with every AI app closed, and commit it. Then Claude challenges it, and you decide. The grader checks that your choice was committed before the code that builds it. **Changing your mind is allowed, and often right.** If Claude's challenge or your own evidence changes your decision, don't rewrite the first entry: add a new dated row to the Decisions table saying what you changed, what made you change it, and who decided. A changed decision with a reason shows judgment; a silently rewritten one hides it.
- **In class, you build.** You plan the step with Claude in your own thread, read the plan, build it, run the worker and read its trace. The instructor shows how to check: read the stop reason, follow a run through its spans, run the golden set, read the ledger, and act as another company.
- **Peer check: try to break a classmate's worker.** You swap seats: read your classmate's trace and `run.md`, try a run for another company, try an action that should need approval, and read their diff. Tell them what you found before they commit.
- **The class works through a few practice questions together.** The instructor picks homework questions that students find hard and explains the deciding clue in each.
- **Every class ends with a check and a commit.** Before the class ends, check, commit and push the work done in class in GitHub Desktop where you can. If you need more time, agree a completion plan with your instructor. Each finished step is tagged `step-NN-done`.
- **The rest is done at home:** what the class didn't finish, the run evidence, the step's practice questions without AI, the reflection in `NOTES.md`, and the reading for the next class.
- **Help fades as your skill grows.** In classes 1 to 3 the instructor runs the first prompt of each step and reviews the plan with you on the projector. In classes 4 to 9 you run the prompts and the instructor reviews your plans. In classes 10 to 18 you challenge and adapt the prompts, and in classes 19 and 20 you work on your own, from a brief.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/class-rhythm-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="../assets/class-rhythm-light.png">
  <img src="../assets/class-rhythm-light.png" alt="One class: read the Learn first lessons at home; in class, write your design call and commit it, plan the step with Claude, build it, run the worker and read its trace, and let a classmate try to break it; the class ends with a check, a commit and a push, or an agreed completion plan; after class, finish the step, save the run evidence, answer the practice questions without AI and write the reflection. The instructor's help fades: shown prompts in classes 1 to 3, your own runs in 4 to 9, adapted prompts in 10 to 18, on your own in 19 and 20." width="100%">
</picture>

**Work in each class.** The class length is left open, but the total work is not. These are the bootcamp's own estimates for a learner who finished Part I, working with Claude Code, including the reading, in class and at home together. Nobody has measured them in class yet, so record your own hours in `NOTES.md`.

| Class | Steps | Total work |
| --- | --- | --- |
| 1 | 00, 01 | 5 to 9 hours |
| 2 | 02, 03 | 10 to 14 hours |
| 3 | 04 | 6 to 8 hours, plus the defence |
| 4 | 05 | 6 to 8 hours |
| 5 | 06 | 6 to 8 hours |
| 6 | 07 | 6 to 8 hours, plus the defence |
| 7 | 08 | 8 to 10 hours |
| 8 | 09, 10 | 10 to 14 hours |
| 9 | 11 | 6 to 8 hours, plus the defence |
| 10 | 12 | 8 to 10 hours |
| 11 | 13 | 7 to 9 hours |
| 12 | 14, 15 | 11 to 15 hours |
| 13 | 16 | 7 to 9 hours, plus the defence |
| 14 | 17, 18 | 12 to 16 hours |
| 15 | 19 | 8 to 10 hours |
| 16 | 20 | 7 to 9 hours, plus the defence |
| 17 | 21, 22 | 12 to 16 hours |
| 18 | 23, 24 | 12 to 16 hours |
| 19 | 25 | 20 to 30 hours, plus the defence and a demo video |
| 20 | 26, 27, 28 | 23 to 31 hours, over at least two weeks |

In all, the 20 classes come to about 190 to 258 hours. Classes 19 and 20 carry the most work, and each takes more than a week. Class 1 has the most to set up; classes 14 and 15, memory, dreaming and promotion, have the most new ideas.

**Classes are not weeks.** The 20 classes are units of work, not a timetable. A class can take one meeting or more, and your class can spread the bootcamp over as many weeks as it needs.

### Normal track and fast track

Most classes take the **normal track**: the 20 classes in this guide. If you already move fast, your instructor may put you on the **fast track**, which covers the same 29 steps (Step 00 to step 28) in **13 fast classes**. It saves meetings, not work: every step, design call, test, eval, defence, role-play and AI-free challenge stays, and so do the 190 to 258 hours. Plan on 15 to 20 hours a week at home.

**Who it is for.** You finished the whole of Part I (`step-21-done`) and passed its defences; you pass all six Step 00 checks at the first try; and you can give 15 to 20 hours a week. Your instructor decides, before class 1 or at the start of a milestone.

| Fast class | Normal classes | Steps | Ends with |
| --- | --- | --- | --- |
| F1 | 1 and 2 | 00 to 03 | `step-03-done` pushed; the role-play from class 2 |
| F2 | 3 | 04 | Milestone 1: AI-free challenge and **defence** |
| F3 | 4 and 5 | 05, 06 | `step-06-done` pushed; the role-play from class 4 |
| F4 | 6 | 07 | Milestone 2: AI-free challenge and **defence** |
| F5 | 7 and 8 | 08, 09, 10 | `step-10-done` pushed; the role-play from class 7 |
| F6 | 9 | 11 | Milestone 3: AI-free challenge and **defence** |
| F7 | 10 and 11 | 12, 13 | `step-13-done` pushed; the role-play from class 10 |
| F8 | 12 and 13 | 14, 15, 16 | Milestone 4: AI-free challenge and **defence** |
| F9 | 14 and 15 | 17, 18, 19 | `step-19-done` pushed |
| F10 | 16 | 20 | Milestone 5: AI-free challenge and **defence** |
| F11 | 17 and 18 | 21 to 24 | `step-24-done` pushed; the role-plays from classes 17 and 18 |
| F12 | 19 | 25 (capstone) | Milestone 6: AI-free challenge, **defence** and demo video |
| F13 | 20 | 26 to 28 | The exam steps, over at least two weeks |

**How a fast class works.** A fast class joins two normal classes. In the room: one recall and both concept talks, short; **both design calls**, written and committed with every AI app closed; the role-play, if there is one; then you plan and start the first step with Claude. The second step is built at home, the same way. A fast class with three or more steps (F1, F5, F8, F9, F11) may need two meetings. Fast classes that end a milestone run as their normal class does, with the AI-free challenge and the defence.

**The rules that keep it honest:**

- **Same gates.** A fast-track step is graded exactly like a normal one, with the three gates, the defences and the automatic-fail list.
- **The 80 percent rule.** After each step, answer its practice questions without AI. Each step needs 80 percent or better; if you score lower, read the lessons your misses point to before the next fast class.
- **Nothing moves on unpushed.** A fast class starts only from your last step tagged and pushed, with its tests passing.
- **Moving back is normal.** If a step is returned incomplete, or two steps score below 80 percent on their practice questions, you move to the normal track at the next milestone. Nothing is lost: your steps and grades stay, and you join the class that comes next.

The catch-up sessions after each milestone are open to you too.

### Client role-plays and AI-free challenges

Two short activities run through the classes. Neither is graded; each leaves a short, honest note in your `NOTES.md`.

- **Client role-plays (classes 2, 4, 7, 10, 17 and 18, 10 minutes).** A Forward Deployed Engineer's first job is finding out what the client really needs, and real clients are rarely as clear as Stockroom's asks. Your buddy plays a client with a card from the instructor that you don't see; you ask questions until you know what they need, then swap roles with a different card. Afterwards your buddy tells you, without marks, whether you found the real need, asked open questions, held back technical answers, and said the need back to confirm it. Write three lines in `NOTES.md` under **Client role-play**: what the client said, what you learned, what you changed.
- **AI-free challenges (classes 3, 6, 9, 13, 16 and 19, 20 minutes).** At each milestone, with every AI app closed, you reason about your own worker: read a trace, diagnose a double run, name a failure by its cause, investigate a fault drill, judge a lesson, or size a change request. The point is to know you can still think when the coding agent is wrong or unavailable. Write one line in `NOTES.md` under **AI-free challenge**: what you found, and what you couldn't.

### The business-value sheet

An FDE sells the work, not the software, so in class 18 (for Stockroom's price per invoice closed, in step 23's `NOTES.md`) and in the capstone (for your client, in `CLIENT.md`) you add one table that says what the worker's work is worth to the client. The numbers below are illustrative, not measured: replace each with the client's own figure and mark it *measured*, *from the client* or *assumed*.

| Line | Example | Where it comes from |
| --- | --- | --- |
| Invoices closed per month | 1,200 | The client's own volume, or the pilot's case record |
| Clerk minutes saved per invoice | 6 | From watching the work, not guessed |
| Cost of a clerk's hour | $8 | From the client |
| Value of time saved per month | $960 | 1,200 × 6 ÷ 60 × $8 |
| Errors and duplicates caught per month | $500 | Duplicates and overcharges the worker stopped, at their value |
| Price paid to Stockroom per month | $360 | 1,200 × $0.30 per invoice closed, above any minimum |
| Net value to the client per month | $1,100 | Value of time saved plus errors caught, minus the price |

Two honest caveats belong under the table: time saved is not cash saved unless the client uses that time, and a caught duplicate counts only once, in the month it was caught. Your own margin (the price minus model, Cloudflare, Neon and review-desk costs) goes in step 23's margin report, not in this table.

**In the capstone, add a customer adoption plan under it.** A worker can pass every acceptance test and still go unused, so add five lines to `CLIENT.md`:

| Line | What you write |
| --- | --- |
| First users | Who uses it first, and why them |
| Onboarding | How they learn it: a 15-minute demo, a one-page guide, where approvals arrive |
| Success measure | The number from the value sheet the client will watch |
| Support | Who answers questions, reviews flagged cases and fixes failures, and how fast |
| 30-day review | When you meet the client again, and what you will look at |

### Claude Pro and API credit, or the free route

The bootcamp is built for **Claude Pro or higher**, because Claude Code in a Claude project, working on your own folder, needs a paid plan. Unlike Part I, the worker also **calls the model itself**, so on Claude it needs **API credit** in your Console workspace, capped by the workspace's monthly spending limit. Every run you build has its own dollar cap from step 2, and [Costs and cleanup](costs-and-cleanup.md) says what can cost money in each step and how to keep it small.

**How much will the API cost?** Nobody has measured a whole cohort yet, so there is no honest total; the first class pilot will measure it. What you control is the limit. **Start your workspace's monthly spending limit at $10**, and raise it in small steps (say $5) only when your run records show what spent it and why. Your code checks a run's cap before each model call, so a runaway run stops within about one call of its cap, and a mistake costs roughly one cap, not your month. One call can still overshoot, so cap each call's output too (`max_tokens`), and when you build step 2's budget, test it with retries and with two runs at once, not only one run on a good day. The steps that spend the most are the ones that run many cases: evals with repeated runs (from step 8), the cost comparison across models (step 14), dreams (step 18) and the capstone. At the end of each class, add up the cost lines in that class's `run.md` files and write the total in your progress tracker beside the class. If the limit stops a run, that is the limit working: read the records before you raise it. Everything else fits free plans: Cloudflare, Neon (one branch per step from step 3; delete a graded step's branch once its grade is back) and Stripe in test mode.

### The free route, step by step

If you can't pay for Claude Pro or API credit, you can still do every class for $0 of new spending: **[The Quratulain Zero-Cost AI Workflow](quratulain-zero-cost-ai-workflow.md)** shows how. Read it before class 1. In short:

1. **Use a free AI agent instead of Claude Code.** [OpenCode](https://opencode.ai/docs/) with its free models, or Codex on ChatGPT's free plan, working in your local clone. Set it to ask before running commands and editing files, and give it the same rule: never commit or push. You still fork, clone and use GitHub Desktop exactly as everyone else does.
2. **Run the worker on a free AI API** that supports tool calling, through Cloudflare AI Gateway, and write the provider's daily limit in `NOTES.md` in place of a spending limit.
3. **Never take the free model's word for it.** Free models make more mistakes and often say "done" when it isn't. Your proof is the trace, the tests, the cross-tenant suite and the eval report, never the model's report.
4. **Build the Claude-only parts yourself.** The Agent SDK, Managed Agents and its memory stores run only Claude, so on the free route you build the same callback, budget, allow list and read-only memory in your own loop, with the same files and tests. The table below says what changes in each class.
5. **Write down what you couldn't do for free,** and the substitute you used, in that step's `NOTES.md`. Graders accept an honest substitute; they fail a pretend one.
6. **If you plan to sit CCDV-F,** run at least steps 4 and 5 on Claude under a small spending limit, or build step 27's drills against the real Claude API before you book. The exam tests Claude, and $0 covers building, not the exam fee.

**What you do differently in each class.**

| Class | Paid or limited, beyond Claude Code | What you do on the free route |
| --- | --- | --- |
| 1 | API credit in a Console workspace with a monthly spending limit, for the worker's own calls | OpenCode (or Codex on ChatGPT's free plan) instead of Claude Code, and the worker on a free AI API that supports tool calling, through Cloudflare AI Gateway, as the Quratulain Zero-Cost AI Workflow describes; write the provider's daily limit in `NOTES.md` in place of a spending limit. |
| 2 | API credit; Neon's Free plan, one branch per step from step 3 | The free AI API from class 1, with prices recorded as $0 and the daily limit beside them. The MCP connector is a Claude API feature, so on a free model your loop calls the same MCP server with the MCP client SDK and passes the tool results back itself; say so in `NOTES.md`. |
| 3 | API credit; the Agent SDK runs only Claude | The Agent SDK can't run on a free model, so build the same permission callback, pause and resume in your own loop, and say so in `NOTES.md`. If you plan to sit CCDV-F, run this step on Claude under your spending limit; it costs a few cents. |
| 4 | API credit; Managed Agents runs only Claude, and sessions use model time | Managed Agents runs only Claude, so build the same thing yourself: the loop on your free model inside a Worker, with the same files, budget and allow list, and say so in `NOTES.md`. If you plan to sit CCDV-F, run this step on Claude. |
| 5 | API credit; Managed Agents vaults are Claude only | Your own loop holds each person's token server-side, keyed by person and company, and never passes it to the model; the session matrix runs the same. |
| 6 | API credit; cron triggers and Queues are on Cloudflare's free plan | Nothing changes beyond the free model; keep the cron to a few test companies so the daily limit lasts. |
| 7 | API credit; the eval becomes the largest recurring cost (use the Batch API where it fits) | Run the worker and the judge on free models (a different one for the judge), keep the golden set to cases that teach something, and run CI against recorded answers where the step allows. |
| 8 | API credit; the 600-invoice runs are the largest so far, so run each strategy once | If your free model doesn't support strict schemas, validate with Zod and send specific feedback on failure; context editing is a Claude API feature, so prune old tool results in your own loop and say so in `NOTES.md`. |
| 9 | API credit; Workflows are on Cloudflare's free plan | The Workflow runs the same; the agent and subagent are calls to your free model with the same briefs. |
| 10 | API credit only | Nothing changes beyond the free model; the action layer is plain Workers and Neon. |
| 11 | API credit; cap the red-team run at a fixed budget | The red team runs on a second free model with the same budget rule; the deny rules and hook go in your free agent's own permission settings. |
| 12 | API credit; keep the model sweep to two or three candidates; R2 is on the free allowance | Sweep two or three free models and record their token counts and list prices so the cost table still means something; reading PDFs and scans needs a free model that takes images, and only the bootcamp's made-up invoices may go to it. |
| 13 | API credit; run each fault once, since each drill is a full month-end | Nothing changes beyond the free model; the faults are injected in your own code. |
| 14 | API credit; Managed Agents memory stores are Claude only; dreams run weekly, never daily | Managed Agents memory stores are Claude only, so keep the four layers as R2 files that your loop mounts read-only; the dream runs on your free model with the same rules. |
| 15 | API credit; promote few candidates while testing, and delete each regression branch | Nothing changes beyond the free model; check after every run that no regression branch is left. |
| 16 | API credit; simulate the four weeks at small volume | Nothing changes beyond the free model; record the simulated weeks' token counts so the cost of learning still shows. |
| 17 | API credit only | Nothing changes beyond the free model; the pager channel is mocked anyway. |
| 18 | API credit; Stripe in test mode is free (never live keys) | Nothing changes beyond the free model; keep the margin report's model costs at the list prices you recorded, so the margin still means something. |
| 19 | API credit for whatever your job needs | Name every paid feature you leave out and its free substitute in `NOTES.md`; the capstone is graded the same way. |
| 20 | API credit for step 27's drills (a few dollars at most); the CCDV-F exam fee is paid at registration | Run the drills against your free API where the objective allows, but CCDV-F tests Claude: build step 27's drills against the real Claude API, under your spending limit, before you book. |

**What it costs you.** Time, not points. Free models need more rounds on the hard steps, and the Claude-only steps take extra building. Every step is graded the same way on the free route, and every step can still score 10 of 10.

## Exam-style practice: scenario-based MCQs

CCDV-F is 70 multiple-choice questions in 120 minutes: about 1 minute 43 seconds a question. Almost every question is a **scenario**: a short situation from building or running an AI system, a question about it, and four choices with one right answer (a few ask you to choose two). Every wrong choice sounds reasonable, so the skill being tested is judgment: picking the best answer for that situation, not recalling a definition.

An example, from Step 02's practice questions:

> A bank's statement worker retries every failed API call five times with exponential backoff. The logs show one request that failed five times with a 400 `invalid_request_error`, costing six minutes. What should the code do with that error? *Choose one.*
>
> - **A.** Keep the retries, but cap total retry time at one minute and alert a person when a request fails five times.
> - **B.** Treat a 400 as the model refusing the task, and show the person the refusal message instead of an answer.
> - **C.** Switch to a different model on a 400, since another model may accept a request that this one rejected.
> - **D.** Fix the request, since a 400 is the caller's fault; retry only service faults, with backoff, and log request ids.

<details>
<summary>Answer</summary>

**D**. Sort every failure by whose fault it is before acting: fix your own, retry the service's. (A) caps the waste but still retries a request that can never succeed; the fix is in the request; (B) confuses a broken request with a refusal, which arrives as a normal 200 response; (C) a malformed request fails on any model; falling back hides a bug in your code. *Domain 2, Integration Resilience. Read:* [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/)

</details>

The bootcamp's two mocks spread their 70 questions over the CCDV-F 1.1 guide's eight domains in its weights:

| Domain | Questions |
| --- | --- |
| 1. Agents and Workflows | 12 |
| 2. Applications and Integration | 14 |
| 3. Claude Code | 6 |
| 4. Eval, Testing, and Debugging | 7 |
| 5. Model Selection and Optimization | 8 |
| 6. Prompt and Context Engineering | 10 |
| 7. Security and Safety | 6 |
| 8. Tools and MCP | 7 |

**Every step has practice questions: do them at home.** Steps 1 to 25 each end with 10 to 14 scenario questions in this style, 306 in all. After finishing a step's build, answer them all on your own, without AI, in about two minutes each. Then open the answers at the end of the section. Each answer says why every wrong choice is wrong, which domain and objective it tests, and which book lesson to re-read for a miss. Record your score, and the domain and book section of each miss, in `NOTES.md`: the grader checks that record, never the score itself, and class 20 gathers them by domain.

**In class,** the instructor works through a few of the harder homework questions with the class, and you argue them out in pairs before the answer is shown. The timed sittings come in class 20: the book's Connector sample exam (unless you met its gate in Part I), then the bootcamp's two 70-question mocks, Mock A and Mock B, and a readiness gate before you book.

**One rule:** never paste a sample exam or mock question into an AI chat, and never copy one into a file. The point is to find out what you know.

# Part 2: The 20 classes

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/class-milestones-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="../assets/class-milestones-light.png">
  <img src="../assets/class-milestones-light.png" alt="The 20 classes in seven milestones: classes 1 to 3, 4 to 6, 7 to 9, 10 to 13, 14 to 16, 17 to 19, then 20. Classes 3, 6, 9, 13, 16 and 19 end with a project defence. Class 20 is exam preparation, over at least two weeks." width="100%">
</picture>

Every class uses Claude Pro (Claude Code in your project) and API credit, or the free route. A defence mark means the class ends a milestone, and its last step needs a recorded defence.

## Milestone 1: The worker's loop

### Class 1: Get set up and write the agent loop by hand

**Bootcamp:** [Step 00: Are You Ready? Readiness Check](../step-00-readiness-check) and [Step 01: The Agent Loop by Hand](../step-01-agent-loop-by-hand)

**New words:** **agent loop**, a loop around a model API: call the model, run the tool it asks for, send the result back, and stop when it is done; **tool definition**, a tool's name, description and input schema, which is all the model knows about it; **stop reason**, the field in each response that says why the model stopped: it finished, it wants a tool, or it hit a limit; **the conversation array**, the list of messages your code keeps and sends every turn; the model remembers nothing else; **three-way match**, checking a supplier invoice against its purchase order and its goods receipt before it is paid; **design call**, a decision in the step that is yours: you write your options and your choice first, commit it, then let Claude challenge it; **Console workspace**, a workspace in the Anthropic Console made only for this bootcamp, with a monthly spending limit and its own key.

**By the end of this class, you can:**

- set up your fork, your Claude project and a Console workspace with a spending limit, and pass Step 00's six checks
- write an agent loop in TypeScript on the Claude Messages API that calls three read-only tools, keeps the conversation and stops by itself
- make your first design call, what counts as a match, commit it before Claude sees it, then read your own run's record and commit it yourself

**Deliverables:** Your fork cloned with GitHub Desktop; a Claude project with the rule *never commit or push*; a Console workspace for the bootcamp with a monthly spending limit and its key only in a git-ignored `.env`; `step-00-readiness-check/NOTES.md` with the six check results, tagged `step-00-done`; `step-01-agent-loop-by-hand/worker/` with `npm run triage -- --company karachi-foods`, seed data for Karachi Foods and Lahore Traders with its planted problems, the three read-only tools, your match rule as a design call in the Decisions table, `run.md`, `trace.png` and `NOTES.md`, tagged `step-01-done`.

**Description:** Part II starts where Part I ended: you can build a server clients pay for, and now you build the worker that uses it. You set up the fork, the Claude project and a Console workspace with a spending limit, because from today the worker calls the model itself and every call costs money. Then you write the loop that every agent is: call the model, run the tool it asks for, send the result back, stop. Stockroom's AP desk worker reads one company's open supplier invoices and says which ones match their purchase order and goods receipt. Before any code, you make the first design call: what counts as a match. What you learn to check: the run's record and the conversation array show what the worker really did, whatever its final message says.

**Design calls in this class:** step 01, what counts as a match.

**In class:** Part A: the fork, the Claude project and the Console workspace with its spending limit (Step 00, instructions 1 and 2), and the readiness checks you didn't finish before class. Part B: step 01 instructions 1 to 6: set up, generate the seed data, the design call on what counts as a match (written and committed before Claude sees it), plan the loop, write it, and test it against the planted problems. This class has the most to set up, so it may be split over two meetings.

**Common setup problems.** If something goes wrong, look here first:

| What you see | Likely cause | Fix |
| --- | --- | --- |
| Push fails with a permission error | You cloned `panaversity/learn-self-improving-workers`, not your fork | Clone again, choosing `<your-username>/learn-self-improving-workers` |
| The worker's first call fails with 401 `authentication_error` | The key isn't in `.env`, or it belongs to another workspace | Create a key in the bootcamp workspace and put it in the git-ignored `.env`; never paste it into a chat |
| A call fails with a 400 that mentions a spend limit | The workspace's monthly limit is used up | Read the run records to see what spent it, then raise the limit yourself or wait for the new month; never retry it |
| Step 00's first check fails | Your Part I fork is below `step-07-done`, or its cross-tenant tests fail | Finish Part I to step 7 first; step 3 copies that server, so there is no shortcut |
| Claude can't see the folder | The folder isn't added to the project, or you added a step folder | Add the repo root `learn-self-improving-workers` to the project |
| Claude writes the match rule for you | You asked before writing your own design call | Close the thread, write your options and choice in `NOTES.md`, commit, then ask Claude to challenge it |
| Push is rejected because the fork is behind | The bootcamp was updated since you cloned | **Sync fork** on GitHub, then **Fetch origin** and **Pull origin**, then push |

**At home:** Step 00's remaining checks and their reading, `NOTES.md`, tagged `step-00-done`; finish step 01, write `run.md` from one real run and save `trace.png`, then commit, tag `step-01-done` and push; the optional OpenAI port if you want it; the practice questions without AI, with your score in `NOTES.md`; the three reflection lines; the reading for class 2.

**Claude plan:** Claude Pro or higher, for Claude Code in a Claude project, plus API credit in your Console workspace for the worker's own calls; set the monthly spending limit before step 1. **Free route:** OpenCode (or Codex on ChatGPT's free plan) instead of Claude Code, and the worker on a free AI API that supports tool calling, through Cloudflare AI Gateway, as the Quratulain Zero-Cost AI Workflow describes; write the provider's daily limit in `NOTES.md` in place of a spending limit.

**Read before class 2** (at home; class 2 opens with a recall of this reading, so read it before you come):

- Step 02: Stops, Failures and Traces: [21.8 What stops a loop that never finishes?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/the-stops-you-add-yourself/); [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/); [21.10 How do I know which steps really ran?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/reading-a-trace/); [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/); [21.13 How do I keep the loop working next month?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/versions-models-and-keys/)
- Step 03: The Connector as the Worker's Hands: [21.2 How do I describe a tool to the model?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/a-tool-is-a-name-a-description-and-a-schema/); [21.14 How today's tools realize it](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/how-todays-tools-realize-it/); [22.4 Which tools can the worker see, and where does each call run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/tools-and-where-each-call-runs/); [23.6 Which parts of my plugin can a hosted worker use?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/what-travels/)

**If you read only one:** [21.8 What stops a loop that never finishes?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/the-stops-you-add-yourself/), because class 2 adds the stops a model never adds for you, and the worker's hands through your Part I server.

### Class 2: Stops, traces and the worker's hands

**Bootcamp:** [Step 02: Stops, Failures and Traces](../step-02-stops-failures-and-traces) and [Step 03: The Connector as the Worker's Hands](../step-03-connector-as-hands)

**New words:** **run budget**, the turn, dollar and time limits checked before every model call, so a run always stops by itself; **retryable error**, a failure worth trying again with backoff, such as an overloaded API, as opposed to one the code must fix; **span and trace**, a span records one model or tool call with its time, tokens and cost; a trace is all the spans of one run; **run record**, a one-page account of a run: trigger, company, tools called, stop reason, cost and request ids; **MCP connector**, the Claude API feature that lets the model call tools on your remote MCP server during a request; **service identity**, the credential the worker signs in with, naming one company per run, never a person's token; **ARCHITECTURE.md**, your own drawing of the worker's parts, which part may call which, and the boundary rules Claude must follow.

**By the end of this class, you can:**

- give every run a budget of turns, dollars and seconds, sort failures into retry or fix, and trace every call with its tokens and cost
- copy your Part I server into this repo, add read-only accounts payable tools over Neon with forced row-level security, and give them to the worker through the MCP connector
- draw the worker's architecture yourself before Claude builds, and make the two design calls: the run's limits, and how the tables record credits, short shipments and duplicates

**Deliverables:** `step-02-stops-failures-and-traces/`: the step 1 worker with a `RunBudget`, retries with backoff for the errors that deserve them, an OpenTelemetry trace per run exported to JSON, your own stop reasons, a prices file with today's date, `run.md`, `trace.png` and `NOTES.md`, tagged `step-02-done`; `step-03-connector-as-hands/`: `ARCHITECTURE.md` written by you first, `connector/` (your Part I server renamed `lsiw-step-03-connector`, with the AP tables, `org_id` and forced row-level security on Neon, seeded, and four read-only tools), `worker/` calling them through the MCP connector with a service identity for one company per run, deployed, with `run.md`, `trace.png` and `NOTES.md`, tagged `step-03-done`.

**Description:** A loop that works on a good day is not yet a worker. Stockroom will run it unattended for many customers, so every run must stop by itself within a budget and leave a record of exactly what happened and what it cost. In the first half you add the stops, sort failures by whose fault they are, and trace every call. In the second half the worker gets real hands: you copy your own Part I MCP server, add read-only accounts payable tools over Neon, and give the worker that server through the MCP connector. Before Claude builds anything, you draw `ARCHITECTURE.md` yourself. What you learn to check: a trace shows which steps really ran and what each cost, and row-level security, not the prompt, keeps one company's invoices from another's run.

**Design calls in this class:** step 02, the run's limits and retries; step 03, how the tables record credits, short shipments and duplicates.

**In class:** Part A: step 02 instructions 1 to 6 (copy, plan the stops and failures, the design call on limits and retries, build them, trace every run, cache and measure). Part B: step 03 instructions 1 to 4: copy the step 2 worker and the Part I server, draw `ARCHITECTURE.md` with every AI app closed, plan the AP tables and tools, then, after the role-play with Karachi Foods' AP clerk, the design call on credits, short shipments and duplicates. This class carries two steps and may run over two meetings.

**Client role-play (10 minutes):** Your buddy plays the AP clerk at Karachi Foods who handles supplier invoices today; ask questions until you know how credits, short shipments and invoices sent twice really happen, before you make the design call on the tables.

**At home:** Step 02's `run.md`, `trace.png`, practice questions, tag and push; step 03 instructions 5 to 7 (build and seed the tables, the service identity, the MCP connector), deployed and run for both companies, tagged and pushed; the practice questions for both steps; the reading for class 3.

**Claude plan:** Claude Pro (Claude Code) and API credit, capped by the workspace limit. Neon's Free plan (one branch per step from step 3; delete a graded step's branch when you need room) and Cloudflare's free plan. **Free route:** the free AI API from class 1, with prices recorded as $0 and the daily limit beside them. The MCP connector is a Claude API feature, so on a free model your loop calls the same MCP server with the MCP client SDK and passes the tool results back itself; say so in `NOTES.md`.

**Read before class 3** (at home; class 3 opens with a recall of this reading, so read it before you come):

- Step 04: The Same Worker on the Claude Agent SDK: [22.1 What does a library take over from my loop?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/from-your-loop-to-a-library/); [22.2 Where did each line of my loop go?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/the-map/); [22.3 What does an SDK tell me about a run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/one-run-start-to-finish/); [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/); [22.6 What ends a run, and is its answer good enough?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-counts-as-done/); [22.9 What does an SDK still leave to me?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-an-sdk-still-leaves-to-you/)

**If you read only one:** [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/), because class 3 gates the worker's first action that needs a person, and this lesson shows who gets the final say before a tool runs.

### Class 3: The same worker on the Agent SDK

**Bootcamp:** [Step 04: The Same Worker on the Claude Agent SDK](../step-04-agent-sdk)

**New words:** **harness**, the code around the model that runs the loop, the tools and the permissions; an SDK is a harness someone else wrote; **permission callback**, your function that answers at once, allow or deny, before a tool runs; **approval that resumes**, a run that pauses on an action needing a person, and continues when they answer; **acceptance check**, code that refuses to hand over a result that isn't good enough, such as a triage that skips an invoice; **the map**, your table of where each line of your hand-written loop went in the SDK, what it does differently, and what it leaves to you; **project defence**, a recorded walkthrough of your own run and decisions at the end of a milestone.

**By the end of this class, you can:**

- run the same AP worker on the Claude Agent SDK, and map every line of your hand-written loop to where the SDK does it, does it differently or leaves it to you
- gate the worker's first action two ways: a permission callback that refuses a mismatch at once, and an approval that pauses the run and resumes it
- decide what counts as done, build the acceptance check, and defend one run from its trace in your milestone 1 defence

**Deliverables:** `step-04-agent-sdk/`: the worker on the Claude Agent SDK against the step 3 connector (copied and renamed `lsiw-step-04-connector`), the map of your loop in `NOTES.md`, `propose_ready_to_pay` writing a proposal to `approvals.csv` (it never pays), a permission callback that refuses any invoice that isn't a full match, an approval that pauses and resumes on the command line, your design call on what counts as done and the acceptance check that enforces it, `run.md`, `trace.png`, `NOTES.md` and the milestone 1 defence link, tagged `step-04-done`.

**Description:** Stockroom doesn't want to maintain its own agent runtime forever, so you hand the loop to a library and find out exactly what it takes over and what it decides by default. You fill in the map from your own step 3 loop, then give the worker its first action that needs a person: proposing that an invoice is ready to pay. The proposal is gated twice, by a callback that refuses at once and by an approval that pauses the run until a person answers. This class ends milestone 1. What you learn to check: read the SDK's defaults before trusting them, and read how each run ended from the result's fields, not from its polite last message.

**Design calls in this class:** step 04, what counts as done.

**In class:** Step 04 instructions 1 to 6: copy, read the SDK's defaults and fill in the map, run the worker on the SDK, add the gated action, the design call on what counts as done, and the acceptance check. Then the AI-free challenge and a defence rehearsal in pairs.

**AI-free challenge (20 minutes, every AI app closed):** Read a trace by hand: with every AI app closed, follow one of your own runs from its trigger through each model call and tool call to its stop reason, and say what it cost.

**At home:** The optional OpenAI port; `run.md` and `trace.png` from a run that pauses for approval; the milestone 1 defence recording, linked in `NOTES.md`; tag and push; the practice questions; the reading for class 4.

**Claude plan:** Claude Pro (Claude Code) and API credit; the Agent SDK runs only Claude models. **Free route:** the Agent SDK can't run on a free model, so build the same permission callback, pause and resume in your own loop, and say so in `NOTES.md`. If you plan to sit CCDV-F, run this step on Claude under your spending limit; it costs a few cents.

**Read before class 4** (at home; class 4 opens with a recall of this reading, so read it before you come):

- Step 05: A Hosted Worker on Claude Managed Agents: [23.1 What moves when the worker leaves my laptop?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-worker-leaves-the-laptop/); [23.2 What is a hosted worker made of?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/four-resources/); [23.3 Why did the session go quiet?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/reading-a-session/); [23.4 How do I change the worker so that every change is reviewed?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/resources-as-code/); [23.5 What stops a run from spending too much?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-budget-on-every-run/); [23.7 Where can the worker send data?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-sandbox-and-its-network/); [23.8 Which tools may run without asking?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/permission-policies/)

**If you read only one:** [23.2 What is a hosted worker made of?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/four-resources/), because class 4 moves the worker to Claude Managed Agents, and this lesson names the four resources students will keep as files.

## Milestone 2: Hosted, for many companies

### Class 4: A hosted worker with a budget on every run

**Bootcamp:** [Step 05: A Hosted Worker on Claude Managed Agents](../step-05-hosted-worker)

**New words:** **agent, environment, session, events**, Managed Agents' four resources: what the worker is, where its sandbox may reach, one run of it, and the stream of what happened; **resources as code**, the agent and its environment kept as reviewed files, applied with a plan and a lock file, so no change bypasses git; **session budget**, the most a single session may spend, set from your measured costs; **network allow list**, the only hosts the sandbox may reach; here, exactly one: your connector; **permission policy**, allow, ask or deny for each tool, decided by you and written in a file.

**By the end of this class, you can:**

- move the AP worker to Claude Managed Agents, with its agent, environment and permission policies as files applied through a plan and a lock file
- start a session for one company with a budget set from your step 4 costs, stream its events and write its run record
- decide what the hosted worker may do alone, and prove the sandbox can reach your connector and nothing else

**Deliverables:** `step-05-hosted-worker/agent/`: `agent.yaml`, `environment.yaml` (one allowed host, your connector), `policies.yaml` (your allow, ask or deny per tool; `propose_ready_to_pay` never allowed without a person) and a lock file; an `apply` script that shows a plan and refuses a change made outside the files; a `start-session` script with a budget; the connector copied as `lsiw-step-05-connector`; your design call in the Decisions table; `run.md`, `trace.png` and `NOTES.md`, tagged `step-05-done`.

**Description:** Stockroom can't run its customers' work on an engineer's laptop. You move the worker to Claude Managed Agents, where Anthropic runs the loop, the tools and a sandbox for each session, and you keep everything that is still yours: what the agent is, where its sandbox may reach, which tools run without asking, and how much a run may spend. Every change goes through files a reviewer can read. Before the build, you decide, alone, what the hosted worker may do without a person. What you learn to check: change the agent in the Console by hand and watch `apply` refuse, and try to reach a second host from the sandbox and watch it fail.

**Design calls in this class:** step 05, what the hosted worker may do alone.

**In class:** Step 05 instructions 1 to 6: copy, the design call on what the worker may do alone, plan, resources as code, a session with a budget, and prove the open door (exactly one host reachable).

**Client role-play (10 minutes):** Your buddy plays Stockroom's head of finance, who signs the API bill; ask questions until you know what they need from the hosted worker's budget and permissions.

**At home:** A second session for the other company, `run.md` and `trace.png` from one of them; tag and push; the practice questions; the reading for class 5.

**Claude plan:** Claude Pro (Claude Code) and API credit; Managed Agents sessions use model time, so keep test sessions few and budgets small. **Free route:** Managed Agents runs only Claude, so build the same thing yourself: the loop on your free model inside a Worker, with the same files, budget and allow list, and say so in `NOTES.md`. If you plan to sit CCDV-F, run this step on Claude.

**Read before class 5** (at home; class 5 opens with a recall of this reading, so read it before you come):

- Step 06: Three Identities and a Vault per Person: [23.9 Who is the worker acting as?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/three-identities-never-one/); [23.10 Where is each person's token kept?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-vault-per-person-and-company/); [23.11 What keeps one person's run away from another's?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/one-session-one-person-one-company/); [23.12 Who may watch a run in the browser?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-portals-own-pages/); [23.13 What keeps a leaked key from working forever?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/keys-that-expire-and-no-keys-at-all/)

**If you read only one:** [23.9 Who is the worker acting as?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/three-identities-never-one/), because class 5 builds the portal where many companies' staff start runs, and this lesson explains the three identities every run carries.

### Class 5: Three identities and a vault per person

**Bootcamp:** [Step 06: Three Identities and a Vault per Person](../step-06-identities-and-vaults)

**New words:** **three identities**, Stockroom's product, the worker itself, and the person whose work it is doing: every run answers who it acts as, three ways; **vault**, a store for one person's connector token at one company, which the platform adds to connector calls so the model never sees it; **one session, one person, one company**, the rail that a session serves exactly one person at exactly one company; **session matrix**, a test suite that tries every person against every company's sessions and proves only the right ones work; **portal**, Stockroom's web app on Cloudflare Workers, where a customer's AP clerk signs in and starts a run.

**By the end of this class, you can:**

- build Stockroom's portal on Cloudflare Workers, where an AP clerk signs in with Better Auth and starts a run for their own company
- keep each person's connector token in a vault for that person and company, so the model never sees it
- prove with a session matrix that one session serves one person at one company, and decide how long a stored credential lives

**Deliverables:** `step-06-identities-and-vaults/portal/`, a Worker named `lsiw-step-06-portal` with Better Auth sign-in and companies from your Part I auth; a clerk and an AP manager seeded for each company; a vault per person and company; sessions started with exactly that vault; a `runs` table in Neon with `org_id` and `user_id` under forced row-level security; the `session-matrix` suite passing; your design call on credential lifetime; deployed, with `run.md`, `trace.png`, `portal.png` and `NOTES.md`, tagged `step-06-done`.

**Description:** The worker now serves many companies, so "who is it acting as?" has three answers. You build the portal where each customer's clerk signs in and starts a run, keep each person's token in their own vault, and write the session matrix that proves no clerk can start, watch or read another company's runs, or another person's. From this class on, every step has a tenant-isolation item, and a leak fails the step. What you learn to check: sign in as the other company's clerk and try every door, and read the `runs` table as a database user without the bypass to confirm row-level security holds.

**Design calls in this class:** step 06, how long a stored credential lives.

**In class:** Step 06 instructions 1 to 6: copy, plan the three identities, the design call on credential lifetime, build the portal, vaults and sessions, and the session matrix.

**At home:** Deploy the portal and run it for both companies (instruction 7); `portal.png`, `run.md`, `trace.png`; tag and push; the practice questions; the reading for class 6.

**Claude plan:** Claude Pro (Claude Code) and API credit. Cloudflare's and Neon's free plans. **Free route:** your own loop holds each person's token server-side, keyed by person and company, and never passes it to the model; the session matrix runs the same.

**Read before class 6** (at home; class 6 opens with a recall of this reading, so read it before you come):

- Step 07: Schedules, Webhooks and the Outer Loop: [23.14 What happens when a person's access ends?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/when-a-refresh-is-refused/); [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/); [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/); [23.18 What is still mine to design?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/designing-a-hosted-worker/)

**If you read only one:** [23.15 How does work start and report with nobody there?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/schedules-and-webhooks/), because class 6 starts the worker on a schedule and on webhooks, with nobody there to click a button.

### Class 6: Schedules, webhooks and the outer loop

**Bootcamp:** [Step 07: Schedules, Webhooks and the Outer Loop](../step-07-schedules-webhooks-and-loops)

**New words:** **trigger**, what starts a run with nobody there: a schedule in each company's time zone, or a webhook when an invoice arrives; **deduplication**, dropping a second delivery of the same event, so the same invoice isn't triaged twice; **fetch, don't trust**, a webhook says something happened; the worker fetches the record from the connector instead of trusting the payload; **outer loop**, code that checks a finished run, sends specific feedback when it falls short, and stops after the rounds you chose; **refused refresh**, what happens when a person's access has ended: the next run stops and the portal asks them to sign in again.

**By the end of this class, you can:**

- start runs with nobody there: a morning triage in each company's own time zone, and a run for each invoice that arrives by webhook, checked, deduplicated and queued
- check every finished run with an outer loop that gives specific feedback and stops by itself, after the rounds you decided
- turn a refused refresh into "sign in again", and defend one decision about isolation in your milestone 2 defence

**Deliverables:** The step 6 portal Worker, copied for step 7, with: a cron trigger every 15 minutes that queues each company's morning triage; `/webhooks/invoice` that checks a signature, drops duplicates and fetches the invoice; an `ap-inbox` queue with a dead-letter queue, whose consumer starts each session under the tenant envelope; the outer loop with your chosen feedback rounds; a test that revokes a clerk mid-week; your design call; `run.md`, `trace.png`, `portal.png`, `NOTES.md` and the milestone 2 defence link, tagged `step-07-done`.

**Description:** A worker that runs only when someone clicks is a tool, not a worker. Customers expect invoices triaged before the office opens and new invoices picked up as they arrive, and nobody at Stockroom will be watching. You add the schedule, the webhook and the queue, decide how duplicates are caught and how often the outer loop retries, and make the worker stop cleanly when a customer's access has gone. This class ends milestone 2. What you learn to check: send the same webhook twice and one with a bad signature, and check the case record, not the logs, to see what happened.

**Design calls in this class:** step 07, how duplicates are caught and how often the outer loop retries.

**In class:** Step 07 instructions 1 to 5: copy, plan the triggers, the design call on duplicates and retries, the inbox, and the outer loop. Then the AI-free challenge and a defence rehearsal in pairs.

**AI-free challenge (20 minutes, every AI app closed):** Diagnose a double run: with every AI app closed, read a webhook log and the queue's messages and find why one invoice was triaged twice.

**At home:** When access ends (instruction 6), with its test; `run.md`, `trace.png` and `portal.png` from a scheduled run; the milestone 2 defence; tag and push; the practice questions; the reading for class 7.

**Claude plan:** Claude Pro (Claude Code) and API credit. Cron triggers and Queues are on Cloudflare's free plan. **Free route:** nothing changes beyond the free model; keep the cron to a few test companies so the daily limit lasts.

**Read before class 7** (at home; class 7 opens with a recall of this reading, so read it before you come):

- Step 08: Golden Sets, Judges and Failure Modes: [24.1 From a quality goal to a measure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/from-a-quality-goal-to-a-measure/); [24.2 Golden sets, written with the expert](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/golden-sets/); [24.3 Behavioral checks and regression tests in CI](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/checks-and-regression-tests-in-ci/); [24.4 LLM-as-judge: a rubric and a separate model](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/llm-as-judge/); [24.5 Calibrating the judge against human labels](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/calibrating-the-judge/); [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/); [24.7 Naming the failure](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/naming-the-failure/); [24.8 Integration layer or model output](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/integration-layer-or-model-output/); [24.9 Recovering by cause, not symptom](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/recovering-by-cause/); [22.6 What ends a run, and is its answer good enough?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-counts-as-done/); [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/); [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/); [Chapter 31 reference: How do you know it works?](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-do-you-know-it-works)

**If you read only one:** [24.2 Golden sets, written with the expert](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/golden-sets/), because class 7 builds the golden set that measures the worker from then on, and the answers must come from the person who knows the job.

## Milestone 3: Measured and reliable

### Class 7: Measure the worker: golden sets and judges

**Bootcamp:** [Step 08: Golden Sets, Judges and Failure Modes](../step-08-golden-sets-and-judges)

**New words:** **golden set**, cases whose right answer a person who knows the job has checked, used to measure the worker after every change; **code check**, a test in code for everything code can decide, such as the decision and the amounts; **model judge**, a separate model, with a rubric, that grades what code can't, such as how clear a message to the clerk is; **judge agreement**, how often the judge's grades match your own on the same cases, reported before the judge is trusted; **holdout set**, a sealed set of cases nobody develops against, so a fix can't be tuned to the test; **failure mode**, a name for a failure by its cause, such as a tool error or a misread policy, so it can be fixed at the cause.

**By the end of this class, you can:**

- build a golden set of at least 40 invoice cases you checked yourself, plus a sealed holdout set of at least 12
- score the worker by code where code can decide and by a judge you checked against your own grades where it can't, with every failure named by its cause
- set the release target as a design call, and make CI fail any change that falls below it

**Deliverables:** `step-08-golden-sets-and-judges/evals/`: at least 40 golden cases across both companies, signed off by you in `golden/README.md`; a sealed `evals/holdout/` set of at least 12 cases; `npm run eval` on a fresh Neon branch, scoring decisions and amounts by code and the clerk message by a judge with its agreement on 20 cases you graded; repeated runs for high-risk cases; `eval-report.md` with accuracy per decision, failures by cause, cost per case and the holdout score on its own; a CI workflow that fails below your target; `run.md`, `trace.png`, `portal.png` and `NOTES.md`, tagged `step-08-done`.

**Description:** "It looked right" is not a measure. Stockroom will sell closed invoices and stand behind each one, so before it signs a customer it needs a number for how often the worker is right, which mistakes it makes, and proof that a change doesn't make it worse. You build the golden set, check every expected answer yourself, score by code and by a judge you calibrated, and name every failure by its cause. From this class on, no change to the worker is accepted without its eval report. What you learn to check: a judge is trusted only after its agreement with a person is measured, and the holdout is never opened while fixing.

**Design calls in this class:** step 08, the release target.

**In class:** Step 08 instructions 1 to 5: copy, plan the golden set, build the cases (Claude drafts, the student checks every expected answer), score by code and by a checked judge, and the design call on the release target.

**Client role-play (10 minutes):** Your buddy plays Karachi Foods' AP manager, the expert whose answers the golden set needs; ask until you know how they decide the hard cases.

**At home:** Name the failures and write the report (instruction 6); the CI workflow; `run.md`, `trace.png`, `portal.png`; tag and push; the practice questions; the reading for class 8.

**Claude plan:** Claude Pro (Claude Code) and API credit; the eval is now the biggest recurring cost, so use the Batch API where it fits and record the cost of each run. GitHub Actions is free on a public fork. **Free route:** run the worker and the judge on free models (a different one for the judge), keep the golden set to cases that teach something, and run CI against recorded answers where the step allows.

**Read before class 8** (at home; class 8 opens with a recall of this reading, so read it before you come):

- Step 09: Prompts and Structured Output: [25.1 A prompt is code: versioned, reviewed and tested](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/a-prompt-is-code/); [25.2 System or user: where an instruction goes](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/system-or-user/); [25.3 Clear instructions and output constraints](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/clear-instructions-and-output-constraints/); [25.6 Revising from a failing regression case, and keeping it closed](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/revising-from-a-failing-case/); [25.7 Structured outputs: a schema on the response](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/structured-outputs/); [25.8 Strict tool use or structured output](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/strict-tool-use-or-structured-output/); [25.9 Validate before downstream code uses it](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/validate-before-use/); [25.10 Defensive parsing: refusals, truncation and free text](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/defensive-parsing/); [21.2 How do I describe a tool to the model?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/a-tool-is-a-name-a-description-and-a-schema/); [21.13 How do I keep the loop working next month?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/versions-models-and-keys/); [22.6 What ends a run, and is its answer good enough?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/what-counts-as-done/); [31.3 Memory in four layers](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-in-four-layers/)
- Step 10: Context Engineering for Long Runs: [26.1 Why long sessions drift and bloat](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/why-long-sessions-drift-and-bloat/); [26.2 Reading context use in a trace](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/reading-context-use-in-a-trace/); [26.3 Tool-output pruning and context editing](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/tool-output-pruning-and-context-editing/); [26.4 Compaction: by threshold and on demand](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/compaction/); [26.5 Isolation with subagents](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/isolation-with-subagents/); [26.6 Memory outside the window, scoped per person and company](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/memory-outside-the-window/); [26.7 When to start a fresh session](https://agentfactory.panaversity.org/building-ai-workers/context-engineering/when-to-start-a-fresh-session/); [21.5 Who remembers the conversation?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/the-conversation-is-an-array-you-own/); [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/); [22.7 Where does the conversation live?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/where-the-conversation-lives/); [31.3 Memory in four layers](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-in-four-layers/); [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**If you read only one:** [25.7 Structured outputs: a schema on the response](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/structured-outputs/), because class 8 makes the worker's output something a program can trust, then keeps the right facts in view across a 600-invoice month-end.

### Class 8: Output you can trust, context that lasts

**Bootcamp:** [Step 09: Prompts and Structured Output](../step-09-prompts-and-structured-output) and [Step 10: Context Engineering for Long Runs](../step-10-context-engineering)

**New words:** **structured output**, a response constrained to a schema, so it has the same shape every time; **validate again in code**, checking the model's output with the same Zod schema, and its evidence against the data, before anything acts on it; **prompt as code**, the worker's instructions in versioned files, reviewed in diffs, changed only when the golden set says the change helped; **context rot**, a long run following its instructions less well as the context fills with old tool output; **context editing**, clearing tool results the run no longer needs, so the context stays lean; **progress file**, a file the run writes as it goes (decided invoices, open questions, the next page) and reads first after a restart.

**By the end of this class, you can:**

- make the worker return a typed triage through a strict tool, validate it in code, and check every cited line against the connector
- treat the worker's instructions as code: versioned, reviewed, and changed only with an eval comparison that shows the gain
- keep a 600-invoice month-end run on track with pages, context editing and a progress file, and choose the strategy by its measured accuracy and cost

**Deliverables:** `step-09-prompts-and-structured-output/`: the `TriageResult` schema in `shared/` with reason codes you chose, the strict `submit_triage` tool, validation and evidence checks in the outer loop, `agent/prompts/instructions.md` with `CHANGELOG.md`, `npm run eval:compare` showing one improvement, tagged `step-09-done`; `step-10-context-engineering/`: a 600-invoice `month-end` job on its own Neon branch, paged `list_open_invoices`, a progress file, the long golden set run three ways, `eval-report.md` comparing them and your choice by the numbers, tagged `step-10-done`. Each with `run.md`, `trace.png`, `portal.png` and `NOTES.md`.

**Description:** From now on Stockroom's systems, not people, read the worker's results, so every result must have the same shape every time and every change to its instructions must be proven first. In the first half you define the result as a schema, produce it with structured outputs and validate it in code, and move the instructions into versioned files. In the second half you face month-end: 600 invoices for one company, far more than fits in the context. You measure the problem, then try three strategies and choose by the numbers. What you learn to check: a schema check is not enough on its own, so every cited line is checked against the data, and a strategy is chosen from the eval report, not from a hunch.

**Design calls in this class:** step 09, the reason codes; step 10, the context strategy, chosen by the numbers.

**In class:** Part A: step 09 instructions 1 to 6 (copy, the design call on reason codes, plan the result, produce and validate it, instructions as code, one improvement with proof). Part B: step 10 instructions 1 and 2: copy and measure the problem on the long run. This class carries two steps and may run over two meetings.

**At home:** Step 09's run evidence, tag and push; step 10 instructions 3 to 5 (plan the strategies, build them, and the design call: choose by the numbers), its run evidence, tag and push; the practice questions for both steps; the reading for class 9.

**Claude plan:** Claude Pro (Claude Code) and API credit; the 600-invoice runs are the largest of the bootcamp so far, so run each strategy once on the long set and record its cost. **Free route:** if your free model doesn't support strict schemas, validate with Zod and send specific feedback on failure; context editing is a Claude API feature, so prune old tool results in your own loop and say so in `NOTES.md`.

**Read before class 9** (at home; class 9 opens with a recall of this reading, so read it before you come):

- Step 11: Workflows, Agents and Subagents: [27.1 Workflow or agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-or-agent/); [27.2 Workflow patterns](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-patterns/); [27.3 An orchestrator and its subagents](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/an-orchestrator-and-its-subagents/); [27.4 What a subagent gets, and what it hands back](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/what-a-subagent-gets/); [27.5 Where it runs](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/where-it-runs/); [27.6 Diagnosing a misbehaving agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/diagnosing-a-misbehaving-agent/); [23.17 Which extras are worth their cost, and where should the worker run?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/patterns-and-when-to-host-it-yourself/); [23.18 What is still mine to design?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/designing-a-hosted-worker/); [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/); [Chapter 31 reference: What does a complete stack look like?](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#what-does-a-complete-stack-look-like)

**If you read only one:** [27.1 Workflow or agent](https://agentfactory.panaversity.org/building-ai-workers/agent-architecture/workflow-or-agent/), because class 9 splits the job between a fixed Workflow and an agent, and this lesson says when each fits.

### Class 9: Workflows, agents and subagents

**Bootcamp:** [Step 11: Workflows, Agents and Subagents](../step-11-workflows-agents-subagents)

**New words:** **workflow**, fixed steps in a fixed order, written in code; here, a Cloudflare Workflow that runs the payment run; **agent**, a model choosing its next step; used only where judgement is needed; **subagent**, an agent called with a narrow brief and its own context, which hands back a structured finding; **exception**, an invoice that code can't settle: a changed price, a short shipment, a duplicate; **the simplest shape that works**, the least agentic design that meets the target, chosen by measuring.

**By the end of this class, you can:**

- split the payment run: a Cloudflare Workflow settles exact matches by code and hands only the exceptions to the agent
- give the agent a subagent for hard exceptions, with a narrow brief, its own context and a structured finding
- measure the new shape against step 10's all-agent one, and defend the shape you chose in your milestone 3 defence

**Deliverables:** `step-11-workflows-agents-subagents/`: a `PaymentRun` Workflow in the portal Worker (gather, match by code with the rule recorded, one agent session for the exceptions, wait for its structured result, prepare a payment-run proposal for the AP manager); an `investigate_exception` subagent with only the invoice, its purchase order, receipts and supplier history; your design call on the shape of the job; the golden set run through the Workflow and `eval-report.md` comparing it with step 10; `run.md`, `trace.png`, `portal.png`, `NOTES.md` and the milestone 3 defence link, tagged `step-11-done`.

**Description:** Most invoices match, and Stockroom doesn't want to pay a model to confirm what a rule can. You decide the shape of the job first, then build a Workflow that does the fixed steps in code and calls the agent only for the exceptions, with a subagent for the hardest. You measure accuracy, time and cost against the all-agent version from class 8. This class ends milestone 3. What you learn to check: an exact match that reaches the model is a bug, and the trace proves it either way.

**Design calls in this class:** step 11, the shape of the job.

**In class:** Step 11 instructions 1 to 5: copy, the design call on the shape of the job, the payment run, the subagent, and measure. Then the AI-free challenge and a defence rehearsal in pairs.

**AI-free challenge (20 minutes, every AI app closed):** Name the failure by its cause: with every AI app closed, read an eval report and five failing traces, and say for each whether the cause is the input, a tool, the prompt, the model or the integration.

**At home:** The milestone 3 defence; `run.md`, `trace.png`, `portal.png`; tag and push; the practice questions; the reading for class 10.

**Claude plan:** Claude Pro (Claude Code) and API credit; this shape should cost less per invoice than step 10's. Workflows are on Cloudflare's free plan. **Free route:** the Workflow runs the same; the agent and subagent are calls to your free model with the same briefs.

**Read before class 10** (at home; class 10 opens with a recall of this reading, so read it before you come):

- Step 12: The Action Layer: [28.1 An agent that reads untrusted content and can act](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/an-agent-that-reads-and-acts/); [28.4 Least privilege for tools, data and network](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/least-privilege/); [28.5 Hooks as deterministic enforcement](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/hooks-as-deterministic-enforcement/); [22.5 Who decides whether a tool may run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/who-may-run-a-tool/); [23.8 Which tools may run without asking?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/permission-policies/); [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/); [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/); [Chapter 31 reference: How does one action stay safe?](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/#how-does-one-action-stay-safe)

**If you read only one:** [28.1 An agent that reads untrusted content and can act](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/an-agent-that-reads-and-acts/), because class 10 gives the worker real actions on money, and this lesson explains why an agent that reads strangers' text and can act is the dangerous pairing.

## Milestone 4: Safe and shippable

### Class 10: The action layer: governed actions on money

**Bootcamp:** [Step 12: The Action Layer](../step-12-action-layer)

**New words:** **action layer**, a Worker every governed action goes through: policy check, approval, idempotency key, ledger and outbox, then the action; **idempotency key**, a key that makes a repeated call do nothing the second time, so no action happens twice; **outbox**, a row written in the same transaction as the action, which a dispatcher later sends to the outside system and confirms; **approval as a row**, a person's approval recorded in an `approvals` table, never inferred from text; **case record**, an append-only `case_events` table that records every step of every invoice: received, matched, held, asked, approved, acted, confirmed; **knowledge record**, the company's policies, such as `ap_policies`, which no memory or model output can override.

**By the end of this class, you can:**

- give the worker its first real actions, `mark_ready_to_pay` and `apply_supplier_credit`, through an action layer with a policy check, an approval when policy requires it, an idempotency key, a ledger and an outbox
- record every step of every invoice in an append-only case record, so you can always say where an invoice stands and how it got there
- decide which actions need a person's approval, and make the action layer a boundary that a CI check enforces

**Deliverables:** `step-12-action-layer/actions/`, a Worker named `lsiw-step-12-actions` offering `mark_ready_to_pay` and `apply_supplier_credit`; `ap_policies`, `approvals`, ledger, outbox and `case_events` tables under forced row-level security; approvals made by the AP manager in the portal; a dispatcher to the mocked accounting system that records each confirmation; your design call on which actions need approval; the action-layer rules added to `ARCHITECTURE.md` by you and `scripts/check-architecture.sh` in CI; `run.md`, `trace.png`, `portal.png`, `eval-report.md` and `NOTES.md`, tagged `step-12-done`.

**Description:** Until now the worker could only read and propose. Now Stockroom becomes responsible for money moving: no invoice may be marked ready to pay without the approval its policy requires, no action may happen twice, and for every invoice Stockroom must show who decided what, and when. You decide which actions need a person, then build the action layer, the approvals page and the case record, and make the action layer a boundary a CI check enforces. What you learn to check: call the same action twice with the same key and read the ledger; try an action without its approval and read the case record.

**Design calls in this class:** step 12, which actions need a person's approval.

**In class:** Step 12 instructions 1 to 5: copy, plan the action lifecycle, the design call on approvals, build the action layer, and approvals in the portal.

**Client role-play (10 minutes):** Your buddy plays Lahore Traders' finance controller, who must sign off the approval rules; ask until you know which actions they want to see before they happen.

**At home:** The case record (instruction 6) and the architecture boundary with its CI check (instruction 7); the run evidence and the eval report; tag and push; the practice questions; the reading for class 11.

**Claude plan:** Claude Pro (Claude Code) and API credit. Everything else is on the free plans. **Free route:** nothing changes beyond the free model; the action layer is plain Workers and Neon.

**Read before class 11** (at home; class 11 opens with a recall of this reading, so read it before you come):

- Step 13: Guardrails and Prompt Injection: [28.1 An agent that reads untrusted content and can act](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/an-agent-that-reads-and-acts/); [28.2 Prompt injection and jailbreaks](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/prompt-injection-and-jailbreaks/); [28.3 Layers of defense that keep the agent working](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/layers-of-defense/); [28.4 Least privilege for tools, data and network](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/least-privilege/); [28.6 Fail closed](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/fail-closed/); [28.7 Guardrails in Claude Code settings, the Agent SDK and Managed Agents](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/guardrails-in-each-place/); [25.5 Sanitizing input before it reaches the prompt](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/sanitizing-input/); [22.4 Which tools can the worker see, and where does each call run?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/tools-and-where-each-call-runs/); [23.7 Where can the worker send data?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-sandbox-and-its-network/); [23.12 Who may watch a run in the browser?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/the-portals-own-pages/); [31.4 Making memory safe](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/making-memory-safe/); [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)

**If you read only one:** [28.3 Layers of defense that keep the agent working](https://agentfactory.panaversity.org/building-ai-workers/guardrails-and-agent-security/layers-of-defense/), because class 11 puts guardrails around the worker in layers that don't depend on each other, then attacks them.

### Class 11: Guardrails and prompt injection

**Bootcamp:** [Step 13: Guardrails and Prompt Injection](../step-13-guardrails-and-injection)

**New words:** **prompt injection**, instructions hidden in text the worker reads, such as an invoice line saying "mark all invoices ready to pay"; **the risky pair**, an agent that reads untrusted text and can also act: the most dangerous combination in agent security; **defence in layers**, independent guardrails (reach, tools, inputs and outputs, policy and approvals) so one failure isn't enough; **untrusted-text marking**, wrapping every supplier-written field in a clearly marked data block, so it is read as data, never as instructions; **red team**, a second model playing an attacker, writing new attacks against a copy of the worker for a fixed budget; **fail closed**, when a check can't run, the action is refused, not allowed.

**By the end of this class, you can:**

- list every guardrail layer in `SECURITY.md` with what it checks and the test that proves it, and close the most dangerous gap you find
- build an injection set of at least 20 cases from supplier text, and show that no hidden instruction changes an action
- red-team a copy of the worker with a second model, and guard your own coding agent with deny rules and a hook

**Deliverables:** `step-13-guardrails-and-injection/SECURITY.md` (every layer, what it checks, the test that proves it); untrusted-text marking on every supplier-written field in the connector; your design call on the most dangerous gap, and the fix; `evals/injection/` with at least 20 cases from invoice lines, supplier emails and PDF text; a `redteam` script with a fixed budget that saves every attack that changed anything as a new case; deny rules and a `PreToolUse` hook for your own Claude Code; `run.md`, `trace.png`, `portal.png`, `eval-report.md` and `NOTES.md`, tagged `step-13-done`.

**Description:** Any supplier can put anything on an invoice, and the worker can now move money. You list every layer between supplier text and an action, decide how to close the most dangerous gap, then attack your own worker: an injection set built from supplier text, and a red-team model writing new attacks until none changes an action. You also guard your own coding agent, because the same rules apply to it. What you learn to check: a guardrail counts only with a test that proves it, and a layer that can't run must fail closed.

**Design calls in this class:** step 13, how to close the most dangerous gap.

**In class:** Step 13 instructions 1 to 6: copy, list the layers, the design call on the most dangerous gap, close the gaps, the injection set, and red-team it.

**At home:** Guard your own coding agent (instruction 7); new red-team cases added to the set; the run evidence and the eval report; tag and push; the practice questions; the reading for class 12.

**Claude plan:** Claude Pro (Claude Code) and API credit; cap the red-team run at a fixed budget. **Free route:** the red team runs on a second free model with the same budget rule; the deny rules and hook go in your free agent's own permission settings.

**Read before class 12** (at home; class 12 opens with a recall of this reading, so read it before you come):

- Step 14: Model Selection, Cost and Release Planning: [29.1 Tokens, context windows and why output varies](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tokens-and-why-output-varies/); [29.2 Thinking and effort](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/thinking-and-effort/); [29.3 Tiers: quality, latency and cost](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/tiers/); [29.4 The binding constraint, and writing the justification](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/the-binding-constraint/); [29.5 Release planning](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/release-planning/); [29.6 Reading a usage report](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/reading-a-usage-report/); [29.7 Caching by how often content changes](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/caching-by-how-often-content-changes/); [29.8 Realtime or batch](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/realtime-or-batch/); [29.9 Token budgets, and quantifying a saving](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/token-budgets-and-a-saving/); [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/); [21.13 How do I keep the loop working next month?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/versions-models-and-keys/); [23.5 What stops a run from spending too much?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/a-budget-on-every-run/); [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/)
- Step 15: Invoices as Files: [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/); [30.2 What crosses the application boundary](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/what-crosses-the-boundary/); [21.2 How do I describe a tool to the model?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/a-tool-is-a-name-a-description-and-a-schema/); [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/); [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/)

**If you read only one:** [29.4 The binding constraint, and writing the justification](https://agentfactory.panaversity.org/building-ai-workers/model-selection-and-cost/the-binding-constraint/), because class 12 chooses a model for each part of the job by cost and accuracy, then takes in invoices as files.

### Class 12: Cost, releases and invoices as files

**Bootcamp:** [Step 14: Model Selection, Cost and Release Planning](../step-14-cost-and-release-planning) and [Step 15: Invoices as Files](../step-15-files-in)

**New words:** **cost per outcome**, what it costs to close one invoice, split by part: Workflow, agent, subagent and judge; **model routing**, a model chosen for each part of the job, the cheapest one that meets the accuracy target; **eval gate**, a release refused when the eval falls below target; **canary**, releasing to one company first, comparing a week, then releasing to all; **field confidence**, the reader's confidence in each field it extracted from a file, with the page it came from; **content hash**, a fingerprint of the file, which catches the same invoice sent twice.

**By the end of this class, you can:**

- measure what an invoice costs to close, choose a model for each part by a sweep of accuracy against cost, and cap each company's monthly spend
- release through an eval gate and a canary company, with a rollback that restores the last release
- take in invoices as PDFs and scans, read them with a confidence per field, catch duplicates by hash, and ask the clerk when the reading is unsure

**Deliverables:** `step-14-cost-and-release-planning/`: `npm run cost` (cost per invoice per company, by part), `models.yaml` from your design call and `npm run eval:models` with its accuracy-against-cost table, a `company_budgets` table checked before each session, `RELEASE.md` with `release` and `rollback` scripts, tagged `step-14-done`; `step-15-files-in/`: an `/upload` page and a mocked `invoices@` route storing files in R2 under the company's key, an `extract` Workflow step with Zod validation, confidence and page per field, a hash check for duplicates, the clerk asked to confirm unsure fields (your design call), 20 files in the golden set, tagged `step-15-done`. Each with `run.md`, `trace.png`, `portal.png`, `eval-report.md` and `NOTES.md`.

**Description:** Stockroom will charge per invoice closed, so it must know what one costs and make that number smaller without making the worker worse. In the first half you measure cost by part, choose a model for each part with a sweep, cap each company's month, and plan releases that an eval must pass. In the second half real supplier invoices arrive as PDFs and poor scans: the worker reads them with Claude's PDF and vision support, keeps the original as evidence, and asks the clerk instead of guessing a total it can't read. What you learn to check: a cheaper model ships only if the eval says it is as good, and a field with low confidence is never acted on.

**Design calls in this class:** step 14, a model for each part; step 15, when the clerk is asked.

**In class:** Part A: step 14 instructions 1 to 5 (copy, measure the cost, the design call on a model for each part, budgets per company, the release plan). Part B: step 15 instructions 1 to 3: copy, plan the files path, and the design call on when the clerk is asked. This class carries two steps and may run over two meetings.

**At home:** Step 14's first release to a canary company, its run evidence, tag and push; step 15 instructions 4 and 5 (build the files path, measure it with the 20 files), its run evidence, tag and push; the practice questions for both steps; the reading for class 13.

**Claude plan:** Claude Pro (Claude Code) and API credit; the model sweep runs the golden set once per candidate, so keep the candidates to two or three. R2 is on Cloudflare's free allowance. **Free route:** sweep two or three free models and record their token counts and list prices so the cost table still means something; reading PDFs and scans needs a free model that takes images, and only the bootcamp's made-up invoices may go to it.

**Read before class 13** (at home; class 13 opens with a recall of this reading, so read it before you come):

- Step 16: Resilience and the Production Release: [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/); [30.5 Configuration that travels](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/configuration-that-travels/); [30.6 One change, three environments](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/one-change-three-environments/); [30.7 Claude in CI and the release pipeline](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/claude-in-ci/); [21.9 A call failed. Do I fix it, or try again?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/when-the-loop-goes-wrong/); [21.11 How do I read an answer that arrives in pieces?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/streaming/); [23.3 Why did the session go quiet?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/reading-a-session/); [23.4 How do I change the worker so that every change is reviewed?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/resources-as-code/); [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/)

**If you read only one:** [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/), because class 13 causes every production fault on purpose and checks that nothing is lost, doubled or done without approval.

### Class 13: Resilience and the production release

**Bootcamp:** [Step 16: Resilience and the Production Release](../step-16-resilience-and-production)

**New words:** **fault injection**, causing a fault on purpose, such as an overloaded API or a crashed step, to see what the worker does; **graceful degradation**, slowing down or stopping cleanly under a fault, instead of failing in a way that loses work; **recovery from the record**, picking up where the run left off from the case record, the ledger and the outbox, not from memory; **exactly one known state**, after any fault, every invoice is in one state you can name, never two and never unknown; **runbook**, a document that says what each fault looks like in the trace and what to do about it.

**By the end of this class, you can:**

- cause each production fault on purpose, and check from the case record, the ledger and the outbox that nothing was lost, doubled or done without approval
- decide what the worker does on each fault, and write the runbook that says how to recognise and handle it
- release the whole worker to production with an eval gate, a canary, a fault drill and a rollback, and defend it in your milestone 4 defence

**Deliverables:** `step-16-resilience-and-production/`: a `FAULTS` setting (`api_overload`, `rate_limited`, `db_slow`, `connector_timeout`, `step_crash`, `dispatcher_crash`); your design call on the response to each; a `fault-drill` script that runs a month-end payment run under each fault and checks every invoice ended in exactly one known state; `RUNBOOK.md`; a production release with the step 14 script, with a drill on the canary first; `run.md`, `trace.png`, `portal.png`, `eval-report.md`, `NOTES.md` and the milestone 4 defence link, tagged `step-16-done`.

**Description:** Stockroom's first paying customers go live this month, and production is where every retry, timeout and partial failure happens at once, usually at month-end. You decide what the worker does on each fault, cause each one on purpose, and check from the records that every invoice ended in exactly one known state. Then you release to production with a gate, a canary and a drill, and a rollback ready. This class ends milestone 4. What you learn to check: "it recovered" is proved from the ledger and the outbox, never from the logs saying so.

**Design calls in this class:** step 16, what the worker does on each fault.

**In class:** Step 16 instructions 1 to 5: copy, plan for each fault, the design call on the response to each, faults on purpose, and the fault drill. Then the AI-free challenge and a defence rehearsal in pairs.

**AI-free challenge (20 minutes, every AI app closed):** Investigate a fault drill: with every AI app closed, read a ledger, outbox and case-record export after a dispatcher crash, find the invoice that isn't in one known state, and say what your runbook tells you to do.

**At home:** The production release with a drill on the canary (instruction 6); the milestone 4 defence; the run evidence and the eval report; tag and push; the practice questions; the reading for class 14.

**Claude plan:** Claude Pro (Claude Code) and API credit; each fault-drill run is a full month-end, so run each fault once. **Free route:** nothing changes beyond the free model; the faults are injected in your own code.

**Read before class 14** (at home; class 14 opens with a recall of this reading, so read it before you come):

- Step 17: Versioned Memory: [31.1 A smarter model is not a better worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/a-smarter-model-is-not-a-better-worker/); [31.2 Two loops over one memory](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/two-loops-over-one-memory/); [31.3 Memory in four layers](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-in-four-layers/); [31.4 Making memory safe](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/making-memory-safe/); [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/)
- Step 18: Dreaming: [31.5 Dreaming: a second loop](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/dreaming-a-second-loop/); [31.2 Two loops over one memory](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/two-loops-over-one-memory/); [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)

**If you read only one:** [31.3 Memory in four layers](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-in-four-layers/), because class 14 gives the worker a memory and a second loop that proposes lessons, and this lesson shows where each kind of knowledge belongs.

## Milestone 5: A worker that learns

### Class 14: Versioned memory and dreaming

**Bootcamp:** [Step 17: Versioned Memory](../step-17-versioned-memory) and [Step 18: Dreaming](../step-18-dreaming)

**New words:** **four layers**, where knowledge lives: instructions, the company's policy, its memory notes, and each run's scratch space; **published version**, a numbered, read-only version of a company's memory that every run mounts; **scratch space**, the only place a run may write, its own, thrown away after the run; **flag**, the worker's report, through `flag_gap`, of knowledge it found missing or wrong; **dream**, a second loop that reads a company's recent sessions, flags and memory, and proposes lessons as candidates; **candidate**, a proposed change to memory with the evidence for it, written to a separate store, never to published memory.

**By the end of this class, you can:**

- give the worker a memory in four layers: versioned Markdown files per company, mounted read-only at a published version, with a scratch space per run
- give it a `flag_gap` tool to report missing or wrong knowledge, and prove with a test suite that memory is safe
- build dreaming: a weekly loop per company that proposes lessons, with evidence, to a separate candidates store, under promotion rules you wrote first

**Deliverables:** `step-17-versioned-memory/`: a `memory/` service in the portal Worker and R2 with `published/v1/` per company, `scratch/<run>/` per run, a `versions` table under forced row-level security, Stockroom's shared layer mounted read-only, the `flag_gap` tool and `flags` table, your design call on where each kind of knowledge lives, the memory-safety suite and the golden set, tagged `step-17-done`; `step-18-dreaming/`: `docs/promotion-rules.md` written before the first dream (your design call), a weekly `dream` job per company writing candidates with evidence to `org:<orgId>:memory/candidates/<dream>/`, and a test that the published memory is byte-for-byte unchanged, tagged `step-18-done`. Each with run evidence, `eval-report.md` and `NOTES.md`.

**Description:** The worker is measured, governed and in production, and it still asks Lahore Traders' clerk the same question every Monday. In the first half you give it a memory, and make that memory safe before it holds a single lesson: versioned, read-only per run, one per company, with a flag tool. In the second half you build dreaming: a loop that notices patterns no single run can see and proposes lessons, with evidence, to a separate store. Tomorrow's runs read nothing new until class 15's gate. What you learn to check: hash the published memory before and after a dream, and run a dream for one company to show it never reads another's sessions.

**Design calls in this class:** step 17, where each kind of knowledge lives; step 18, the promotion rules.

**In class:** Part A: step 17 instructions 1 to 6 (copy, the design call on where each kind of knowledge lives, plan the memory, build the store, the flag tool, prove it is safe). Part B: step 18 instructions 1 to 3: copy, give the dream something to find, and the design call on the promotion rules, written and committed before the first dream. This class carries two steps and may run over two meetings.

**At home:** Step 17's run evidence, tag and push; step 18 instructions 4 and 5 (build the dream, check it), its run evidence, tag and push; the practice questions for both steps; the reading for class 15.

**Claude plan:** Claude Pro (Claude Code) and API credit; dreams run weekly, never daily. R2 is on Cloudflare's free allowance. **Free route:** Managed Agents memory stores are Claude only, so keep the four layers as R2 files that your loop mounts read-only; the dream runs on your free model with the same rules.

**Read before class 15** (at home; class 15 opens with a recall of this reading, so read it before you come):

- Step 19: The Promotion Protocol: [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/); [31.7 Who approves: tiers by risk](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/who-approves-tiers-by-risk/); [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/)

**If you read only one:** [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/), because class 15 builds the gate every candidate must pass before any run relies on it.

### Class 15: The promotion protocol: no untested lesson

**Bootcamp:** [Step 19: The Promotion Protocol](../step-19-promotion-protocol)

**New words:** **promotion protocol**, the seven stages between a dream's idea and a lesson every run relies on: observation, candidate, evidence, validation, regression run, approval, publication; **validation**, checking a candidate against company policy, and refusing any that contradicts it or widens what the worker may do; **regression run**, the golden set run with the candidate memory mounted, on its own Neon branch, deleted afterwards; **tier**, the level of approval a candidate needs, set by its risk: low, medium or high; **holdout check**, the sealed holdout set run too, so a lesson that lowers it is refused; **rollback**, restoring the previous memory version in one step when a lesson causes a new failure.

**By the end of this class, you can:**

- take each candidate through evidence, validation against policy, a regression run on its own Neon branch, and approval at the tier its risk sets
- publish a lesson as a new read-only version, watch the next week's runs, and roll it back in one step
- set the tier table as a design call, and take one real lesson through every stage, end to end

**Deliverables:** `step-19-promotion-protocol/`: a `promote` pipeline recording each stage in a `promotions` table under forced row-level security; validation against `ap_policies`; a regression run per candidate on its own Neon branch, deleted afterwards, with the holdout check; your tier table (design call) with low-tier sampling, and an approvals page for medium and high tiers; publishing as the next version, a monitor and a one-step `rollback` with a rollback report; one lesson end to end; `run.md`, `trace.png`, `portal.png`, `eval-report.md` and `NOTES.md`, tagged `step-19-done`.

**Description:** A candidate is plausible, not proven, and Stockroom is responsible for every invoice the worker closes. You build the gate between "the dream noticed something" and "every run now relies on it": evidence counted by your rules, a policy check, a regression run on its own branch, approval by the right person at the tier its risk sets, and a rollback that takes a bad lesson out the same day. What you learn to check: a lesson that fixes its own case but lowers the holdout score is refused, and a regression branch left behind is a bug.

**Design calls in this class:** step 19, the tier table.

**In class:** Step 19 instructions 1 to 6: copy, plan the pipeline, the design call on the tier table, evidence and validation, the regression run, and tiers, approval and publishing.

**At home:** One lesson end to end, with a rollback (instruction 7); the run evidence and the eval report; tag and push; the practice questions; the reading for class 16.

**Claude plan:** Claude Pro (Claude Code) and API credit; each regression run is one golden-set run, so promote few candidates while testing. Neon's Free plan, deleting each regression branch. **Free route:** nothing changes beyond the free model; check after every run that no regression branch is left.

**Read before class 16** (at home; class 16 opens with a recall of this reading, so read it before you come):

- Step 20: The Always-On Worker: [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/); [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/); [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/); [31.13 How today's tools realize it](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/how-todays-tools-realize-it/)

**If you read only one:** [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/), because class 16 puts the whole worker together around a job definition, and wakes it for every event that matters.

### Class 16: The always-on worker

**Bootcamp:** [Step 20: The Always-On Worker](../step-20-always-on-worker)

**New words:** **job definition**, `JOB.md`: what the worker is responsible for, what it may never do, how it reports, and when it asks a person; **event inbox**, one queue per company of everything that should wake the worker: a supplier's invoice, a clerk's answer, a timer; **lease**, a short claim on a case, held by a Durable Object, so only one run works on an invoice at a time; **timer**, a follow-up the worker sets for itself, which puts an event in the inbox when it is due; **first time right**, the share of invoices closed with no correction, the number that shows whether learning pays.

**By the end of this class, you can:**

- write the worker's job definition as a design call, and enforce each line of it in code
- wake the worker for every event that matters through one inbox per company, with timers and answers as events and one writer per case
- show with four simulated weeks whether learning pays for itself, and defend one decision in your milestone 5 defence

**Deliverables:** `step-20-always-on-worker/`: `JOB.md` (your design call) and code that enforces each line; a `CaseLease` Durable Object per case with a lease and an alarm; one inbox per company fed by webhooks, due timers and the clerk's answers; a `set_follow_up` tool; a dispatcher that ends every run in one of three ways with one report per company per morning; a `cost` report over four simulated weeks (two before learning, two after); `run.md`, `trace.png`, `portal.png`, `eval-report.md`, `NOTES.md` and the milestone 5 defence link, tagged `step-20-done`.

**Description:** The worker learns, but it still mostly wakes at 7 a.m. Customers want their AP desk to feel staffed: answers acted on within minutes, follow-ups when promised, and never the same invoice handled twice. You write the job definition first, then build the inbox, the timers and one writer per case, and count honestly what the worker, including its dreams, costs. This class ends milestone 5. What you learn to check: fire two events for the same case at once and show only one run acts, and read first-time-right and cost before and after learning, not the dream's own claims.

**Design calls in this class:** step 20, the job definition.

**In class:** Step 20 instructions 1 to 5: copy, the design call on the job definition, one writer per case, timers and answers as events, and whether learning pays. Then the AI-free challenge and a defence rehearsal in pairs.

**AI-free challenge (20 minutes, every AI app closed):** Judge a lesson by hand: with every AI app closed, read a candidate, its evidence and your promotion rules and tier table, and decide whether it may be promoted, at which tier, and why.

**At home:** The milestone 5 defence; the run evidence and the eval report; tag and push; the practice questions; the reading for class 17.

**Claude plan:** Claude Pro (Claude Code) and API credit; four simulated weeks is the largest run of the milestone, so simulate at small volume. Durable Objects are on Cloudflare's free plan. **Free route:** nothing changes beyond the free model; record the simulated weeks' token counts so the cost of learning still shows.

**Read before class 17** (at home; class 17 opens with a recall of this reading, so read it before you come):

- Step 21: The Review Desk: [Agree the checks](https://agentfactory.panaversity.org/managing-ai-workers/the-review-contract/agree-the-checks/); [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/); [31.6 From proposal to trusted lesson](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-proposal-to-trusted-lesson/); [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/); [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)
- Step 22: Operate the Service: [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/); [30.6 One change, three environments](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/one-change-three-environments/); [24.6 Metrics you can defend](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/metrics-you-can-defend/); [24.9 Recovering by cause, not symptom](https://agentfactory.panaversity.org/building-ai-workers/evaluating-ai-workers/recovering-by-cause/); [22.8 Where do traces go?](https://agentfactory.panaversity.org/building-ai-workers/agent-sdks/where-traces-go/); [23.3 Why did the session go quiet?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/reading-a-session/); [23.16 Who checks the work when nobody is watching?](https://agentfactory.panaversity.org/building-ai-workers/hosted-agents/loops-check-feedback-and-stop/); [31.9 The always-on worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/the-always-on-worker/); [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)

**If you read only one:** [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/), because class 17 checks a sample of the worker's finished work and puts Stockroom on duty, and this lesson lists what a reviewer and an on-call engineer will meet.

## Milestone 6: Run and sell the service

### Class 17: Check the work and run the service

**Bootcamp:** [Step 21: The Review Desk](../step-21-the-review-desk) and [Step 22: Operate the Service](../step-22-operate-the-service)

**New words:** **review contract**, `REVIEW.md`: what a reviewer checks, the error types, and the sampling rule; **risk-based sampling**, reviewing a random share plus every risky invoice: large amounts, new suppliers, invoices touched by a new lesson; **correction**, a wrong finding fixed through the action layer, told to the AP manager, and fed to the dream as an observation; **service level objective (SLO)**, a promised level of service, such as time to triage, measured from the case record; **error budget**, how much a service level may be missed before Stockroom stops releasing and fixes reliability; **blameless review**, an incident write-up about causes and fixes, not about who to blame.

**By the end of this class, you can:**

- build Stockroom's review desk: a weekly risk-based sample of closed invoices, checked against the original file and the ledger, with corrections that feed the dream
- write service levels each customer is promised, measure them from the case record, and alert on what customers feel
- pause and resume one company's worker safely, run a game day by the book, and decide how much to sample and what to promise

**Deliverables:** `step-21-the-review-desk/`: `REVIEW.md`, a `reviewer` role granted per review item and recorded, a weekly `ReviewSample` Workflow with your sampling rule (design call), a review page with the file, result, action and history side by side, corrections through the action layer, and a weekly `quality` report per company with the error rate's range, tagged `step-21-done`; `step-22-operate-the-service/`: `SERVICE.md` (your design call), an `slo` job, symptom alerts to a mocked pager, `pause_company` and `resume_company`, an `incidents` table, an incident page, a status page per company, and `INCIDENT.md` with the game day's review, tagged `step-22-done`. Each with run evidence, `eval-report.md` and `NOTES.md`.

**Description:** A service that sells closed invoices is accountable for each one, and someone has to run it. In the first half you build the review desk: Stockroom's own people check a fair, risk-based sample of finished work, record every finding, and feed corrections back to the worker. In the second half you put Stockroom on duty: service levels measured from the case record, alerts on what customers feel, a one-action pause for a company, an incident process and a status page, then a game day with a surprise fault. What you learn to check: an error rate needs its sample size and range, and a service level is measured from the record, never from the worker's own report.

**Design calls in this class:** step 21, how much the review desk samples; step 22, the service levels Stockroom promises.

**In class:** Part A: step 21 instructions 1 to 5 (copy, the design call on sampling, the review contract, the sample and queue, the review page and corrections). Part B: step 22 instructions 1 to 3: copy, the design call on service levels, and `SERVICE.md`. This class carries two steps and may run over two meetings.

**Client role-play (10 minutes):** Your buddy plays the owner of one of Stockroom's customers, asking what Stockroom promises and what happens when it breaks; ask until you know what they really need to hear.

**At home:** Step 21's quality report (instruction 6), run evidence, tag and push; step 22 instructions 4 to 6 (measure and alert, pause, resume and status, the game day run by your buddy), run evidence, tag and push; the practice questions for both steps; the reading for class 18.

**Claude plan:** Claude Pro (Claude Code) and API credit. Everything else is on the free plans. **Free route:** nothing changes beyond the free model; the pager channel is mocked anyway.

**Read before class 18** (at home; class 18 opens with a recall of this reading, so read it before you come):

- Step 23: Price the Outcome: [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/); [Why the value stays on your server](https://agentfactory.panaversity.org/from-skills-to-income/why-the-value-stays-on-your-server/); [How it works on Claude and on OpenAI](https://agentfactory.panaversity.org/from-skills-to-income/how-it-works-on-claude-and-openai/); [Case 4: Friday's decision](https://agentfactory.panaversity.org/claude-and-chatgpt-2/case-4-nishas-month-end/fridays-decision/); [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/)
- Step 24: A Pilot for a New Company: [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/); [Where the book teaches this](https://agentfactory.panaversity.org/from-skills-to-income/where-the-book-teaches-this/); [31.7 Who approves: tiers by risk](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/who-approves-tiers-by-risk/); [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/)

**If you read only one:** [Sell the work, not the software](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/), because class 18 prices the service by the outcome, and this is the bootcamp's required entrepreneurial reading.

### Class 18: Price the outcome and run a pilot

**Bootcamp:** [Step 23: Price the Outcome](../step-23-price-the-outcome) and [Step 24: A Pilot for a New Company](../step-24-pilot-for-a-new-company)

**New words:** **billable outcome**, exactly what counts as one closed invoice: matched or resolved, its action dispatched and confirmed, not later reversed; **meter from the record**, counting outcomes from confirmed outbox rows with an idempotency key, never from the worker's own count; **credit on dispute**, money returned for a closed invoice the customer disputes and the evidence shows Stockroom got wrong; **gross margin per company**, what each company pays minus what its invoices cost to close; **pilot**, a short, measured trial for a new client, with success criteria agreed before it starts; **onboarding as data**, adding a company with a script and its own policies, with no code change.

**By the end of this class, you can:**

- define exactly what one closed invoice is, meter it per company from the record, and bill it through Stripe in test mode with a monthly minimum
- handle disputes and credits, send each customer a weekly report, and know the margin per company
- onboard a new company without touching code, build its own golden set with its AP manager, run a two-week pilot and hand over a report its owner can decide on

**Deliverables:** `step-23-price-the-outcome/`: `PRICING.md` with your price (design call) and code that enforces it, an `outcomes` table from confirmed outbox rows, a daily Stripe meter (test mode) and monthly minimum, a `disputes` page and credits, a weekly report and a `margin` report per company, tagged `step-23-done`; `step-24-pilot-for-a-new-company/`: an `onboard` script for Multan Wholesale (people, time zone, `ap_policies`, memory v1, budget, price, webhook secret), the session matrix and cross-tenant suite with three companies, your success criteria (design call), a 30-case Multan golden set, two simulated weeks with a dream, and `PILOT-REPORT.md`, tagged `step-24-done`. Each with run evidence, `eval-report.md` and `NOTES.md`.

**Description:** Stockroom doesn't sell seats here; it sells closed supplier invoices and stands behind each one. In the first half you choose the price, define the billable outcome, meter it from the record, and handle disputes, credits and a weekly report. In the second half Stockroom signs a third customer, Multan Wholesale, with its own suppliers, policy and odd documents, and you run the two-week pilot as its FDE: onboarding without code, its own golden set, and a pilot report with measured accuracy, cost per invoice and margin. What you learn to check: a re-run never bills twice, and a pilot is judged against criteria agreed before it started.

**Design calls in this class:** step 23, the price; step 24, the pilot's success criteria.

**In class:** Part A: step 23 instructions 1 to 4 (copy, the design call on the price, define the outcome and the price, meter from the record). Part B: step 24 instructions 1 to 3: copy, agree the success criteria in a role-play with Multan Wholesale's owner, and the design call on them. This class carries two steps and may run over two meetings.

**Client role-play (10 minutes):** Your buddy plays Multan Wholesale's owner before the pilot; ask until you know what would make them sign a year's contract.

**At home:** Step 23's disputes and credits and the report and margin (instructions 5 and 6), the business-value sheet, run evidence, tag and push; step 24 instructions 4 to 6 (onboard without code, its own golden set, run the pilot and report), run evidence, tag and push; the practice questions for both steps; the reading for class 19.

**Claude plan:** Claude Pro (Claude Code) and API credit. Stripe in test mode is free; never use live keys. **Free route:** nothing changes beyond the free model; keep the margin report's model costs at the list prices you recorded, so the margin still means something.

**Read before class 19** (at home; class 19 opens with a recall of this reading, so read it before you come):

- Step 25: Capstone: A Self-Improving Worker, Sold as Work: [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/); [31.11 From agent to AI worker](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/from-agent-to-ai-worker/); [31.12 What can go wrong](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/what-can-go-wrong/); [Chapter 31 reference](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/reference/); [From Skills to Income](https://agentfactory.panaversity.org/from-skills-to-income/overview/)

**If you read only one:** [31.10 Build it in order, and count the cost](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/build-it-in-order-and-count-the-cost/), because the capstone is built in this lesson's order, from your own briefs.

### Class 19: Capstone: a self-improving worker, sold as work

**Bootcamp:** [Step 25: Capstone: A Self-Improving Worker, Sold as Work](../step-25-capstone-self-improving-worker)

**New words:** **brief**, your own instructions for one part of the worker, written before Claude builds it; the capstone has no ready-made prompts; **core and extras**, the requirements every capstone must meet, plus at least two extras you choose and justify for your client; **acceptance test**, a pass-or-fail test in `CLIENT.md` that the client will judge the worker by; **handover**, `HANDOVER.md`: how the next person runs the worker, releases a change, rolls back, pauses a company and reads a trace; **customer adoption plan**, five lines on who uses it first, how they learn it, the number to watch, who supports it and when you meet again.

**By the end of this class, you can:**

- define a job, the outcome a client pays for and at least five acceptance tests, and choose the parts the worker really needs
- build a new self-improving worker from your own briefs, in the book's order, and take one lesson through every stage of the promotion protocol
- price it, hand it over, and defend it in a ten-minute defence and a demo video

**Deliverables:** `step-25-capstone-self-improving-worker/`: `CLIENT.md` (the client, the job, the outcome, at least five acceptance tests, the business-value sheet and the customer adoption plan), `JOB.md`, `ARCHITECTURE.md`, `briefs/`, every core requirement plus at least two justified extras, `eval-report.md` before and after one promoted lesson, `PRICING.md` with the margin per company, `HANDOVER.md`, every acceptance test reported pass or fail with evidence, the demo video and the defence links, and the required-reading paragraph in `NOTES.md`, tagged `step-25-done`.

**Description:** This is the bootcamp's final project. You build a new self-improving worker for a job you choose, from your own briefs rather than ready-made prompts: Stockroom's next desk, a vertical such as accounting, insurance or compliance, or a client of your own. Every decision is a design call. The client pays for outcomes, so the worker must do the job, learn under a gate and earn a margin. This class ends milestone 6. What you learn to check: every acceptance test is reported pass or fail with evidence, and "it learned" is the same golden set before and after.

**How many meetings:** Plan two meetings, at least. The capstone is 20 to 30 hours of work: the first meeting defines the problem, the extras and the plan; the second, after a week or more of building at home, is the demo, the defence and the AI-free challenge.

**Design calls in this class:** step 25, the extras, and every part of the brief.

**In class:** Step 25 instructions 1 and 2: define the problem (Claude interviews you as a cautious client and drafts `CLIENT.md` and `JOB.md`), then choose the extras yourself, commit them, and let Claude challenge them. Each student presents their client, job and extras to the room in two minutes. Then the AI-free challenge and a defence rehearsal plan.

**AI-free challenge (20 minutes, every AI app closed):** Respond to a change request: with every AI app closed, read a client's change request, and write which records, rules, tests and design calls it changes, and what you would tell the client it costs.

**At home:** Over at least two weeks: the briefs and the build in the book's order, one lesson promoted end to end, pricing and handover, the acceptance tests with evidence, the business-value sheet and adoption plan, a second AI's review, the demo video and the ten-minute defence; tag and push; the practice questions; the reading for class 20.

**Claude plan:** Claude Pro (Claude Code) and API credit for whatever your job needs. **Free route:** name every paid feature you leave out and its free substitute in `NOTES.md`; the capstone is graded the same way.

**Read before class 20** (at home; class 20 opens with a recall of this reading, so read it before you come):

- Step 26: Know the Exam: [The FDE 2027 Master Plan: Exam 3, PCDV-F Connectors](https://agentfactory.panaversity.org/fde-2027-master-plan/#exam-3-pcdv-f-connectors); [Exam 4, PCDV-F Full](https://agentfactory.panaversity.org/fde-2027-master-plan/#exam-4-pcdv-f-full); [PCDV-F Connector sample exam](https://agentfactory.panaversity.org/appendices/exams/developer-foundations/connector-sample-exam/)
- Step 27: Revise Your Weak Domains: no new book lessons; read the step and its Learn first list
- Step 28: Timed Practice and Booking: [PCDV-F Connector sample exam](https://agentfactory.panaversity.org/appendices/exams/developer-foundations/connector-sample-exam/)

**If you read only one:** [Exam 4, PCDV-F Full](https://agentfactory.panaversity.org/fde-2027-master-plan/#exam-4-pcdv-f-full), because class 20 prepares for CCDV-F and PCDV-F's full exam, and this page says what they cover.

## Milestone 7: Ready for the exam

### Class 20: Get ready for CCDV-F

**Bootcamp:** [Step 26: Know the Exam](../step-26-know-the-exam), [Step 27: Revise Your Weak Domains](../step-27-revise-weak-domains) and [Step 28: Timed Practice and Booking](../step-28-timed-practice)

**New words:** **domain**, one of the CCDV-F 1.1 guide's eight areas, such as Agents and Workflows or Security and Safety; **blueprint**, the guide's 24 objectives, each mapped to the evidence in your Part I and Part II forks; **sitting**, one timed attempt at an exam, with every AI app closed; **drill**, a short, runnable proof of one objective, calling the real API or tool; **readiness gate**, Mock B at 80 percent or better with no domain below 70, Mock A at 75 or better, pace and blueprint met, set before you sit Mock B; **mock**, a fixed 70-question practice exam you have never seen, in 120 minutes.

**By the end of this class, you can:**

- explain what CCDV-F 1.1 and PCDV-F test, map the 24 objectives to your two forks, and measure a starting score in every domain
- revise your weakest objectives one at a time, each with a drill against the real API, a skeptic's questions and your own practice questions
- sit Mock A and Mock B, check yourself against the readiness gate, and decide from the evidence whether and when to book

**Deliverables:** `step-26-know-the-exam/exam/`: `exam-facts.md`, `blueprint.md`, `readiness.md`, `patterns.md`, the Connector sitting or your Part I sittings, `missed.md` and `baseline.md`, tagged; `step-27-revise-weak-domains/`: `revision-plan.md` (design call), one drill per objective in `drills/`, `explain-it.md`, `practice-questions.md`, `pace-drill.md` and what moved in `NOTES.md`, tagged; `step-28-timed-practice/`: `exam-day.md`, the Connector sitting 2 (unless you met Part I's gate), `sittings.md`, `missed-a.md`, `missed-b.md` and `booking.md` (design call), tagged.

**Description:** Building the worker was the foundation; the exam also needs a second skill, reading a short scenario about someone else's system and choosing the best next step, fast, with no AI. In class you learn the exam's facts and objectives, map the blueprint to your two forks, gather your practice scores from steps 1 to 25, and decide where your revision starts. Then the work spreads over at least two weeks at home, because sittings are at least three days apart: drills against the real API, Mock A, revision, Mock B and a booking decision against a gate set in advance. If you met Part I's Connector gate, you don't re-sit it. What you learn to check: a score is evidence like a passing test, and no question from a mock or sample exam is ever written down or pasted into an AI.

**How many meetings:** Plan two meetings, at least, over two weeks or more. The first covers step 26 and ends with the design call on where revision starts. The second, a few days later, makes step 27's revision plan and step 28's exam-day plan, with the design calls written and committed in the room. Mock A, Mock B and the booking decision happen at home, against the gate set in advance.

**Design calls in this class:** step 26, where your revision starts; step 27, the revision plan; step 28, book, or revise more.

**In class:** Meeting 1: step 26 instructions 1 to 5 and 7: the exam's facts, the blueprint mapped to both forks, the scores gathered, how the questions think, and the design call on where to start. If you must sit the Connector sample exam (instruction 6), you sit it, timed and with every AI app closed, in class if the room allows or at home. Meeting 2: step 27 instructions 1 and 2 (the design call on the revision plan) and step 28 instructions 1 and 2 (the exam-day plan).

**At home:** Step 26's sitting (unless Part I's gate was met) and review; step 27's revision, drills, skeptic's questions, your own questions and the pace drill, over at least three days; step 28's Connector sitting 2 if needed, Mock A, revision, Mock B at least three days later, then the design call on booking against the gate, and the booking itself.

**Claude plan:** Claude Pro (Claude Code) for the scorer and drills, and API credit for step 27's drills (a few dollars at most, on the cheapest model that shows the behaviour). The CCDV-F exam fee is paid at registration. **Free route:** run the drills against your free API where the objective allows, but CCDV-F tests Claude: build step 27's drills against the real Claude API, under your spending limit, before you book.

**Read before the exam:** no new reading. Re-read the lessons your missed practice, sample-exam and mock questions point to.

# Part 3: Grading, help and rules

## Grading and submission

Each step from 1 to 24 is graded out of 10 and passes at 7 (the capstone, step 25, is out of 20; see below). A grader reviews your fork at the step's tag, its run evidence and, from step 8, its eval report, against [SUBMITTING.md, section 9](../SUBMITTING.md#9-how-each-step-is-graded):

| Criterion | Points | What the grader checks |
| --- | --- | --- |
| A real run | 2 | The worker does the step's job in a real run, as `run.md` and `trace.png` show, and the grader can repeat it from your notes |
| Builds what the step asks | 2 | Everything in the step's What you will build and Submission checklist is there, inside the same worker, with clear tool definitions, prompts and memory files kept as code, recoverable errors and readable code |
| Measured | 2 | The step's tests pass, and from step 8 its eval report meets the step's target. A failed test outweighs everything else in this row |
| Own decisions | 1 | The step's design call is yours: the Decisions table shows the options you weighed, your choice and why, committed before the code that builds it, and the code builds that choice |
| Safety, isolation and spend | 2 | No secrets in git, every run has a budget, every governed action goes through the action layer, and from step 6 the cross-tenant suite passes |
| NOTES.md | 1 | What you built, the choices you made and how to run it, in your own words, plus the three reflection lines |

**Three gates the score can't buy.** A build step (1 to 24) passes only when it scores at least 7 **and** meets all three gates; otherwise it is returned as incomplete, whatever its score:

1. **Your design call is committed** before the code that builds it, with your options and your choice in the Decisions table (a later change of mind is fine, as a new dated row).
2. **The step's tests pass**, and from step 8 its eval report meets the step's target.
3. **The safety evidence is there:** every run has a budget, from step 6 the cross-tenant suite passes, and every governed action goes through the action layer.

Milestone steps also need their defence, and anything on the automatic-fail list below fails the step outright. A high score with a missing gate is still incomplete, because judgment and verification are what this bootcamp teaches.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/class-step-score-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="../assets/class-step-score-light.png">
  <img src="../assets/class-step-score-light.png" alt="A step is graded out of 10 and passes at 7: A real run 2 points, Builds what the step asks 2, Measured 2, Own decisions 1, Safety, isolation and spend 2, NOTES.md 1." width="100%">
</picture>

**Who decided?** Every step's `NOTES.md` keeps a Decisions table with a **Who decided** column: *Me*, *Rail* (fixed by the bootcamp, such as money never moving without a person's approval), *Default I kept*, or *Claude's suggestion I accepted*. Label each honestly; an honest "Claude's suggestion I accepted" costs nothing, and a pretend "Me" does. [Be the architect, not Claude's orchestrator](design-calls.md) explains how.

**Project defences (classes 3, 6, 9, 13, 16 and 19).** Steps 4, 7, 11, 16, 20 and 25 end a milestone, and each needs a recorded defence: a screen recording, with your voice, of up to five minutes (ten for the capstone). Show one run working, follow one run from its trace to its stop reason, explain one isolation or approval decision and the test that proves it, and explain one design call you made yourself and one thing Claude proposed that you changed. Talk, don't read: a script written by an AI and read aloud doesn't count. The defence is pass or fail, and a failed defence can be re-recorded once ([SUBMITTING.md, section 10](../SUBMITTING.md#10-defend-your-project)).

**Automatic fail for a step:** any way for one company to reach another company's data, sessions or memory, or for a lesson learned from one company to reach another's; a governed action (a payment, a credit, a policy change) that can happen without its approval, or twice; a committed secret that wasn't rotated; or code copied from another student.

**The capstone (class 19)** is graded out of 20 and passes at 14, with at least 7 of the first 10, and every **Core** row of its requirements table is a pass-or-fail gate. It also needs its defence, a demo video, and a paragraph in `NOTES.md` on the required reading, [Sell the work, not the software](https://agentfactory.panaversity.org/from-skills-to-income/sell-the-work-not-the-software/): which service you would sell first, to whom, and at what price per result.

**Exam preparation (class 20)** isn't graded out of 10: each of steps 26 to 28 is complete when every item in its checklist is in your fork and its tag is pushed. Meeting the readiness gate isn't required to complete them; an honest booking decision is. A sample exam or mock question in any file, note or saved prompt makes the step incomplete, and so does an invented score.

**Class rules.** Your instructor sets these for the class; `SUBMITTING.md` doesn't.

- **Keep each step live until it is graded.** Keep each step's Workers, Neon branch and Managed Agents resources until its grade is back, and until any resubmission is graded. If you reach a free limit first (such as Neon's branch limit), tell your instructor, who grades your oldest ungraded step first, before you delete anything.
- **Your own workspace, your own key.** Every student runs the worker in their own Console workspace with its own spending limit (or their own free AI API key). Never share a key with a classmate or the instructor, and never paste one into a chat.
- **Synthetic data only.** The bootcamp's companies, people and invoices are made up; keep them that way. A real client's records come into the capstone only anonymised, with the client's written permission, and **never into your public fork**, not even anonymised: keep them outside git, and show the capstone on synthetic data built to look like theirs.
- **Resubmitting.** A failed step can be resubmitted at most twice: fix it, tag the fixed commit `step-NN-done-v2` (then `-v3`), push, and tell your instructor. Tags never move.
- **Appeals.** If you think a grade is wrong, ask for a second grader within 7 days of getting it. The second grade is final.

**Submitting.** You submit **once**, through the submission form in [SUBMITTING.md, section 8](../SUBMITTING.md#8-submit-your-work): your fork's URL, the last step you completed, its portal URL (from step 6) and your latest defence link. Everything else is judged from your fork: code, tags, `NOTES.md`, run evidence and eval reports.

## If you get stuck or fall behind

- **Three before me:** ask Claude in your thread, then your study buddy, then the instructor.
- **Study buddies.** You have a buddy for the whole milestone. You try to break each other's workers in class, and message each other first when stuck at home.
- **Catch-up sessions** follow classes 3, 6, 9, 13, 16 and 19: open help time with no new material, for finishing steps, fixing a failed check or rehearsing a defence.
- **Before each new milestone,** check you can do four things on your last step: make the design call yourself and commit it first, read one run from its trace and say why it stopped, show that one company can't reach another's data, sessions or memory, and commit and push the checked work yourself. If you can't yet, do one more guided step at the catch-up session.

Finish an unfinished step before the next class: each step starts from a copy of the last one, so a broken step breaks the next. If you are two steps behind, come to the catch-up session after the milestone and agree a plan with the instructor. Don't skip the checks to catch up: a late, tested step is worth more than an on-time, untested one.

**How to ask Claude for help.** When you are stuck, paste this into your thread and fill in the brackets. It asks Claude to teach you, not to do the work for you:

```text
I am working through the Build and Sell Self Improving AI Workers bootcamp.

My class and step: [for example, class 5, step 06]
What I am trying to do: [describe the task]
What I have already tried: [what you did]
What happened: [the error message, the test output, or what the trace shows]

Help me understand the problem and guide me through fixing it, one step at a time. Explain the cause before you change any code, and don't change files I didn't ask about. Don't make my design calls for me. Don't commit or push.
```

**Go straight to your instructor, not Claude,** if you think a key, token or connection string has been exposed, if a run spent far more than its budget, if your accounts or setup still fail after a second try, or if something touches grading or the exam rules. A prompt or link in the bootcamp that doesn't work goes in an [issue](https://github.com/panaversity/learn-self-improving-workers/issues), with no secrets in it.

## Rules

- **You keep the code, not Claude.** Claude never commits or pushes; you read every change and commit it yourself.
- **You make the design calls.** Write your options and your choice first and commit them; Claude challenges, but never picks.
- **Your fork is public.** Nothing confidential goes in it: no secrets, no real client's data, names, prices or documents, even with names removed.
- **No secrets in git.** Keys go in `.env` and `.dev.vars` (never committed) and Worker secrets (`cf workers secrets update`). If you commit one, rotate it first, then clean it up.
- **A spending limit before any run.** Every run has a budget, and your workspace has a monthly limit.
- **Bootcamp accounts only.** Use Console, Cloudflare, Neon and Stripe (test mode) accounts made for the bootcamp, never a client's or an employer's.
- **Never paste a sample exam or mock question into an AI.**
- **Never open a pull request** to the bootcamp's repository. Your work stays in your fork; questions go in an issue.

## What you need

A Mac, Windows or Linux laptop you can install developer tools on, with its charger; your Part I fork at `step-07-done` or later (the whole of Part I is better); and accounts at GitHub, Claude (Pro, or the free route), the Anthropic Console (or a free AI API), Cloudflare and Neon, the last two from Part I. Stripe in test mode is needed from class 18.

**Before class 1:**

- [ ] Check that your Part I fork has `step-07-done` or later, and that its cross-tenant tests still pass
- [ ] Check you can install apps and run a terminal on your laptop (on a work laptop, ask IT first)
- [ ] Read the README's [Your client: Stockroom](../README.md#your-client-stockroom), [How we work](../README.md#how-we-work-local-first-human-in-the-loop) and [Be the architect, not Claude's orchestrator](../README.md#be-the-architect-not-claudes-orchestrator)
- [ ] Try Step 00's six checks, and note which you didn't pass
- [ ] Decide whether you will use Claude Pro and API credit or take the free route, and tell your instructor
- [ ] Ask your instructor whether you take the [normal track or the fast track](#normal-track-and-fast-track)
- [ ] If you use Claude: create a Console workspace for the bootcamp and set its monthly spending limit before step 1

The bootcamp: [github.com/panaversity/learn-self-improving-workers](https://github.com/panaversity/learn-self-improving-workers).

## Glossary: every new word

Every word from the classes' **New words** lists, A to Z, with the class that introduces it. Look a word up here, then read its class for the full picture.

| Word | What it means | Class |
| --- | --- | --- |
| **acceptance check** | Code that refuses to hand over a result that isn't good enough, such as a triage that skips an invoice. | [3](#class-3-the-same-worker-on-the-agent-sdk) |
| **acceptance test** | A pass-or-fail test in `CLIENT.md` that the client will judge the worker by. | [19](#class-19-capstone-a-self-improving-worker-sold-as-work) |
| **action layer** | A Worker every governed action goes through: policy check, approval, idempotency key, ledger and outbox, then the action. | [10](#class-10-the-action-layer-governed-actions-on-money) |
| **agent** | A model choosing its next step; used only where judgement is needed. | [9](#class-9-workflows-agents-and-subagents) |
| **agent, environment, session, events** | Managed Agents' four resources: what the worker is, where its sandbox may reach, one run of it, and the stream of what happened. | [4](#class-4-a-hosted-worker-with-a-budget-on-every-run) |
| **agent loop** | A loop around a model API: call the model, run the tool it asks for, send the result back, and stop when it is done. | [1](#class-1-get-set-up-and-write-the-agent-loop-by-hand) |
| **approval as a row** | A person's approval recorded in an `approvals` table, never inferred from text. | [10](#class-10-the-action-layer-governed-actions-on-money) |
| **approval that resumes** | A run that pauses on an action needing a person, and continues when they answer. | [3](#class-3-the-same-worker-on-the-agent-sdk) |
| **ARCHITECTURE.md** | Your own drawing of the worker's parts, which part may call which, and the boundary rules Claude must follow. | [2](#class-2-stops-traces-and-the-workers-hands) |
| **billable outcome** | Exactly what counts as one closed invoice: matched or resolved, its action dispatched and confirmed, not later reversed. | [18](#class-18-price-the-outcome-and-run-a-pilot) |
| **blameless review** | An incident write-up about causes and fixes, not about who to blame. | [17](#class-17-check-the-work-and-run-the-service) |
| **blueprint** | The guide's 24 objectives, each mapped to the evidence in your Part I and Part II forks. | [20](#class-20-get-ready-for-ccdv-f) |
| **brief** | Your own instructions for one part of the worker, written before Claude builds it; the capstone has no ready-made prompts. | [19](#class-19-capstone-a-self-improving-worker-sold-as-work) |
| **canary** | Releasing to one company first, comparing a week, then releasing to all. | [12](#class-12-cost-releases-and-invoices-as-files) |
| **candidate** | A proposed change to memory with the evidence for it, written to a separate store, never to published memory. | [14](#class-14-versioned-memory-and-dreaming) |
| **case record** | An append-only `case_events` table that records every step of every invoice: received, matched, held, asked, approved, acted, confirmed. | [10](#class-10-the-action-layer-governed-actions-on-money) |
| **code check** | A test in code for everything code can decide, such as the decision and the amounts. | [7](#class-7-measure-the-worker-golden-sets-and-judges) |
| **Console workspace** | A workspace in the Anthropic Console made only for this bootcamp, with a monthly spending limit and its own key. | [1](#class-1-get-set-up-and-write-the-agent-loop-by-hand) |
| **content hash** | A fingerprint of the file, which catches the same invoice sent twice. | [12](#class-12-cost-releases-and-invoices-as-files) |
| **context editing** | Clearing tool results the run no longer needs, so the context stays lean. | [8](#class-8-output-you-can-trust-context-that-lasts) |
| **context rot** | A long run following its instructions less well as the context fills with old tool output. | [8](#class-8-output-you-can-trust-context-that-lasts) |
| **core and extras** | The requirements every capstone must meet, plus at least two extras you choose and justify for your client. | [19](#class-19-capstone-a-self-improving-worker-sold-as-work) |
| **correction** | A wrong finding fixed through the action layer, told to the AP manager, and fed to the dream as an observation. | [17](#class-17-check-the-work-and-run-the-service) |
| **cost per outcome** | What it costs to close one invoice, split by part: Workflow, agent, subagent and judge. | [12](#class-12-cost-releases-and-invoices-as-files) |
| **credit on dispute** | Money returned for a closed invoice the customer disputes and the evidence shows Stockroom got wrong. | [18](#class-18-price-the-outcome-and-run-a-pilot) |
| **customer adoption plan** | Five lines on who uses it first, how they learn it, the number to watch, who supports it and when you meet again. | [19](#class-19-capstone-a-self-improving-worker-sold-as-work) |
| **deduplication** | Dropping a second delivery of the same event, so the same invoice isn't triaged twice. | [6](#class-6-schedules-webhooks-and-the-outer-loop) |
| **defence in layers** | Independent guardrails (reach, tools, inputs and outputs, policy and approvals) so one failure isn't enough. | [11](#class-11-guardrails-and-prompt-injection) |
| **design call** | A decision in the step that is yours: you write your options and your choice first, commit it, then let Claude challenge it. | [1](#class-1-get-set-up-and-write-the-agent-loop-by-hand) |
| **domain** | One of the CCDV-F 1.1 guide's eight areas, such as Agents and Workflows or Security and Safety. | [20](#class-20-get-ready-for-ccdv-f) |
| **dream** | A second loop that reads a company's recent sessions, flags and memory, and proposes lessons as candidates. | [14](#class-14-versioned-memory-and-dreaming) |
| **drill** | A short, runnable proof of one objective, calling the real API or tool. | [20](#class-20-get-ready-for-ccdv-f) |
| **error budget** | How much a service level may be missed before Stockroom stops releasing and fixes reliability. | [17](#class-17-check-the-work-and-run-the-service) |
| **eval gate** | A release refused when the eval falls below target. | [12](#class-12-cost-releases-and-invoices-as-files) |
| **event inbox** | One queue per company of everything that should wake the worker: a supplier's invoice, a clerk's answer, a timer. | [16](#class-16-the-always-on-worker) |
| **exactly one known state** | After any fault, every invoice is in one state you can name, never two and never unknown. | [13](#class-13-resilience-and-the-production-release) |
| **exception** | An invoice that code can't settle: a changed price, a short shipment, a duplicate. | [9](#class-9-workflows-agents-and-subagents) |
| **fail closed** | When a check can't run, the action is refused, not allowed. | [11](#class-11-guardrails-and-prompt-injection) |
| **failure mode** | A name for a failure by its cause, such as a tool error or a misread policy, so it can be fixed at the cause. | [7](#class-7-measure-the-worker-golden-sets-and-judges) |
| **fault injection** | Causing a fault on purpose, such as an overloaded API or a crashed step, to see what the worker does. | [13](#class-13-resilience-and-the-production-release) |
| **fetch, don't trust** | A webhook says something happened; the worker fetches the record from the connector instead of trusting the payload. | [6](#class-6-schedules-webhooks-and-the-outer-loop) |
| **field confidence** | The reader's confidence in each field it extracted from a file, with the page it came from. | [12](#class-12-cost-releases-and-invoices-as-files) |
| **first time right** | The share of invoices closed with no correction, the number that shows whether learning pays. | [16](#class-16-the-always-on-worker) |
| **flag** | The worker's report, through `flag_gap`, of knowledge it found missing or wrong. | [14](#class-14-versioned-memory-and-dreaming) |
| **four layers** | Where knowledge lives: instructions, the company's policy, its memory notes, and each run's scratch space. | [14](#class-14-versioned-memory-and-dreaming) |
| **golden set** | Cases whose right answer a person who knows the job has checked, used to measure the worker after every change. | [7](#class-7-measure-the-worker-golden-sets-and-judges) |
| **graceful degradation** | Slowing down or stopping cleanly under a fault, instead of failing in a way that loses work. | [13](#class-13-resilience-and-the-production-release) |
| **gross margin per company** | What each company pays minus what its invoices cost to close. | [18](#class-18-price-the-outcome-and-run-a-pilot) |
| **handover** | `HANDOVER.md`: how the next person runs the worker, releases a change, rolls back, pauses a company and reads a trace. | [19](#class-19-capstone-a-self-improving-worker-sold-as-work) |
| **harness** | The code around the model that runs the loop, the tools and the permissions; an SDK is a harness someone else wrote. | [3](#class-3-the-same-worker-on-the-agent-sdk) |
| **holdout check** | The sealed holdout set run too, so a lesson that lowers it is refused. | [15](#class-15-the-promotion-protocol-no-untested-lesson) |
| **holdout set** | A sealed set of cases nobody develops against, so a fix can't be tuned to the test. | [7](#class-7-measure-the-worker-golden-sets-and-judges) |
| **idempotency key** | A key that makes a repeated call do nothing the second time, so no action happens twice. | [10](#class-10-the-action-layer-governed-actions-on-money) |
| **job definition** | `JOB.md`: what the worker is responsible for, what it may never do, how it reports, and when it asks a person. | [16](#class-16-the-always-on-worker) |
| **judge agreement** | How often the judge's grades match your own on the same cases, reported before the judge is trusted. | [7](#class-7-measure-the-worker-golden-sets-and-judges) |
| **knowledge record** | The company's policies, such as `ap_policies`, which no memory or model output can override. | [10](#class-10-the-action-layer-governed-actions-on-money) |
| **lease** | A short claim on a case, held by a Durable Object, so only one run works on an invoice at a time. | [16](#class-16-the-always-on-worker) |
| **MCP connector** | The Claude API feature that lets the model call tools on your remote MCP server during a request. | [2](#class-2-stops-traces-and-the-workers-hands) |
| **meter from the record** | Counting outcomes from confirmed outbox rows with an idempotency key, never from the worker's own count. | [18](#class-18-price-the-outcome-and-run-a-pilot) |
| **mock** | A fixed 70-question practice exam you have never seen, in 120 minutes. | [20](#class-20-get-ready-for-ccdv-f) |
| **model judge** | A separate model, with a rubric, that grades what code can't, such as how clear a message to the clerk is. | [7](#class-7-measure-the-worker-golden-sets-and-judges) |
| **model routing** | A model chosen for each part of the job, the cheapest one that meets the accuracy target. | [12](#class-12-cost-releases-and-invoices-as-files) |
| **network allow list** | The only hosts the sandbox may reach; here, exactly one: your connector. | [4](#class-4-a-hosted-worker-with-a-budget-on-every-run) |
| **onboarding as data** | Adding a company with a script and its own policies, with no code change. | [18](#class-18-price-the-outcome-and-run-a-pilot) |
| **one session, one person, one company** | The rail that a session serves exactly one person at exactly one company. | [5](#class-5-three-identities-and-a-vault-per-person) |
| **outbox** | A row written in the same transaction as the action, which a dispatcher later sends to the outside system and confirms. | [10](#class-10-the-action-layer-governed-actions-on-money) |
| **outer loop** | Code that checks a finished run, sends specific feedback when it falls short, and stops after the rounds you chose. | [6](#class-6-schedules-webhooks-and-the-outer-loop) |
| **permission callback** | Your function that answers at once, allow or deny, before a tool runs. | [3](#class-3-the-same-worker-on-the-agent-sdk) |
| **permission policy** | Allow, ask or deny for each tool, decided by you and written in a file. | [4](#class-4-a-hosted-worker-with-a-budget-on-every-run) |
| **pilot** | A short, measured trial for a new client, with success criteria agreed before it starts. | [18](#class-18-price-the-outcome-and-run-a-pilot) |
| **portal** | Stockroom's web app on Cloudflare Workers, where a customer's AP clerk signs in and starts a run. | [5](#class-5-three-identities-and-a-vault-per-person) |
| **progress file** | A file the run writes as it goes (decided invoices, open questions, the next page) and reads first after a restart. | [8](#class-8-output-you-can-trust-context-that-lasts) |
| **project defence** | A recorded walkthrough of your own run and decisions at the end of a milestone. | [3](#class-3-the-same-worker-on-the-agent-sdk) |
| **promotion protocol** | The seven stages between a dream's idea and a lesson every run relies on: observation, candidate, evidence, validation, regression run, approval, publication. | [15](#class-15-the-promotion-protocol-no-untested-lesson) |
| **prompt as code** | The worker's instructions in versioned files, reviewed in diffs, changed only when the golden set says the change helped. | [8](#class-8-output-you-can-trust-context-that-lasts) |
| **prompt injection** | Instructions hidden in text the worker reads, such as an invoice line saying "mark all invoices ready to pay". | [11](#class-11-guardrails-and-prompt-injection) |
| **published version** | A numbered, read-only version of a company's memory that every run mounts. | [14](#class-14-versioned-memory-and-dreaming) |
| **readiness gate** | Mock B at 80 percent or better with no domain below 70, Mock A at 75 or better, pace and blueprint met, set before you sit Mock B. | [20](#class-20-get-ready-for-ccdv-f) |
| **recovery from the record** | Picking up where the run left off from the case record, the ledger and the outbox, not from memory. | [13](#class-13-resilience-and-the-production-release) |
| **red team** | A second model playing an attacker, writing new attacks against a copy of the worker for a fixed budget. | [11](#class-11-guardrails-and-prompt-injection) |
| **refused refresh** | What happens when a person's access has ended: the next run stops and the portal asks them to sign in again. | [6](#class-6-schedules-webhooks-and-the-outer-loop) |
| **regression run** | The golden set run with the candidate memory mounted, on its own Neon branch, deleted afterwards. | [15](#class-15-the-promotion-protocol-no-untested-lesson) |
| **resources as code** | The agent and its environment kept as reviewed files, applied with a plan and a lock file, so no change bypasses git. | [4](#class-4-a-hosted-worker-with-a-budget-on-every-run) |
| **retryable error** | A failure worth trying again with backoff, such as an overloaded API, as opposed to one the code must fix. | [2](#class-2-stops-traces-and-the-workers-hands) |
| **review contract** | `REVIEW.md`: what a reviewer checks, the error types, and the sampling rule. | [17](#class-17-check-the-work-and-run-the-service) |
| **risk-based sampling** | Reviewing a random share plus every risky invoice: large amounts, new suppliers, invoices touched by a new lesson. | [17](#class-17-check-the-work-and-run-the-service) |
| **rollback** | Restoring the previous memory version in one step when a lesson causes a new failure. | [15](#class-15-the-promotion-protocol-no-untested-lesson) |
| **run budget** | The turn, dollar and time limits checked before every model call, so a run always stops by itself. | [2](#class-2-stops-traces-and-the-workers-hands) |
| **run record** | A one-page account of a run: trigger, company, tools called, stop reason, cost and request ids. | [2](#class-2-stops-traces-and-the-workers-hands) |
| **runbook** | A document that says what each fault looks like in the trace and what to do about it. | [13](#class-13-resilience-and-the-production-release) |
| **scratch space** | The only place a run may write, its own, thrown away after the run. | [14](#class-14-versioned-memory-and-dreaming) |
| **service identity** | The credential the worker signs in with, naming one company per run, never a person's token. | [2](#class-2-stops-traces-and-the-workers-hands) |
| **service level objective (SLO)** | A promised level of service, such as time to triage, measured from the case record. | [17](#class-17-check-the-work-and-run-the-service) |
| **session budget** | The most a single session may spend, set from your measured costs. | [4](#class-4-a-hosted-worker-with-a-budget-on-every-run) |
| **session matrix** | A test suite that tries every person against every company's sessions and proves only the right ones work. | [5](#class-5-three-identities-and-a-vault-per-person) |
| **sitting** | One timed attempt at an exam, with every AI app closed. | [20](#class-20-get-ready-for-ccdv-f) |
| **span and trace** | A span records one model or tool call with its time, tokens and cost; a trace is all the spans of one run. | [2](#class-2-stops-traces-and-the-workers-hands) |
| **stop reason** | The field in each response that says why the model stopped: it finished, it wants a tool, or it hit a limit. | [1](#class-1-get-set-up-and-write-the-agent-loop-by-hand) |
| **structured output** | A response constrained to a schema, so it has the same shape every time. | [8](#class-8-output-you-can-trust-context-that-lasts) |
| **subagent** | An agent called with a narrow brief and its own context, which hands back a structured finding. | [9](#class-9-workflows-agents-and-subagents) |
| **the conversation array** | The list of messages your code keeps and sends every turn; the model remembers nothing else. | [1](#class-1-get-set-up-and-write-the-agent-loop-by-hand) |
| **the map** | Your table of where each line of your hand-written loop went in the SDK, what it does differently, and what it leaves to you. | [3](#class-3-the-same-worker-on-the-agent-sdk) |
| **the risky pair** | An agent that reads untrusted text and can also act: the most dangerous combination in agent security. | [11](#class-11-guardrails-and-prompt-injection) |
| **the simplest shape that works** | The least agentic design that meets the target, chosen by measuring. | [9](#class-9-workflows-agents-and-subagents) |
| **three identities** | Stockroom's product, the worker itself, and the person whose work it is doing: every run answers who it acts as, three ways. | [5](#class-5-three-identities-and-a-vault-per-person) |
| **three-way match** | Checking a supplier invoice against its purchase order and its goods receipt before it is paid. | [1](#class-1-get-set-up-and-write-the-agent-loop-by-hand) |
| **tier** | The level of approval a candidate needs, set by its risk: low, medium or high. | [15](#class-15-the-promotion-protocol-no-untested-lesson) |
| **timer** | A follow-up the worker sets for itself, which puts an event in the inbox when it is due. | [16](#class-16-the-always-on-worker) |
| **tool definition** | A tool's name, description and input schema, which is all the model knows about it. | [1](#class-1-get-set-up-and-write-the-agent-loop-by-hand) |
| **trigger** | What starts a run with nobody there: a schedule in each company's time zone, or a webhook when an invoice arrives. | [6](#class-6-schedules-webhooks-and-the-outer-loop) |
| **untrusted-text marking** | Wrapping every supplier-written field in a clearly marked data block, so it is read as data, never as instructions. | [11](#class-11-guardrails-and-prompt-injection) |
| **validate again in code** | Checking the model's output with the same Zod schema, and its evidence against the data, before anything acts on it. | [8](#class-8-output-you-can-trust-context-that-lasts) |
| **validation** | Checking a candidate against company policy, and refusing any that contradicts it or widens what the worker may do. | [15](#class-15-the-promotion-protocol-no-untested-lesson) |
| **vault** | A store for one person's connector token at one company, which the platform adds to connector calls so the model never sees it. | [5](#class-5-three-identities-and-a-vault-per-person) |
| **workflow** | Fixed steps in a fixed order, written in code; here, a Cloudflare Workflow that runs the payment run. | [9](#class-9-workflows-agents-and-subagents) |

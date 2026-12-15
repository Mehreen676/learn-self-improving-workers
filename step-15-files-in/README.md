# Step 15: Invoices as Files

Real supplier invoices arrive as PDFs, photos and scans, not as tidy rows. In this step the worker takes them in: an uploaded or emailed file is stored in R2 under the company's key, read with Claude's PDF and vision support, and turned into a validated invoice record with a confidence for every field. When the reading is unsure, the worker asks the clerk instead of guessing, and the same invoice sent twice is caught by its fingerprint.

> 🏬 **Stockroom's ask:** Customers forward supplier invoices as PDFs, and some are poor scans. The worker must read them reliably, never guess a total it can't read, and keep the original as evidence for every decision.

> 🎓 **In a class?** This step is part of **class 12 of 20**, with step 14. Open the [class 12 workspace](../docs/classes/class-12.md) for the day's plan and prompts. In class: instructions 1 and 2. At home: instructions 3 to 5, the run evidence, the practice questions and `NOTES.md`. Studying on your own? Follow the step as written and submit once at the end ([semester edition](../docs/semester-edition.md)).

## Learn first

- [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/). How Claude reads an image or a PDF, uploading once and reusing an id, and which faults come from the file.
- [30.2 What crosses the application boundary](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/what-crosses-the-boundary/). What leaves your systems in a request, what comes back and must be checked, and what is kept.
- [21.2 How do I describe a tool to the model?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/a-tool-is-a-name-a-description-and-a-schema/). What a schema can and can't guarantee, now for extracted fields.
- [21.12 What does each call cost, and how do I pay less?](https://agentfactory.panaversity.org/building-ai-workers/agent-loop-by-hand/tokens-caching-and-what-a-call-costs/). Why a PDF's pages cost tokens, and how to keep that down.
- [31.8 Memory never overrides policy](https://agentfactory.panaversity.org/building-ai-workers/self-improving-ai-workers/memory-never-overrides-policy/). Memory is not evidence; the original document and the business system are.

**Official docs:**

- [PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support) and [Files API](https://platform.claude.com/docs/en/build-with-claude/files).
- [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs). The extracted invoice as a schema.
- [Cloudflare R2](https://developers.cloudflare.com/r2/). Storing the originals.

## Why this step matters

Reading documents is where an AP worker is most often wrong in a way that costs money: a misread total, a missed credit line, the same scan sent twice. A worker that guesses when it can't read is worse than one that asks, because a confident wrong number goes straight to the ledger.

## Why this technology in an AI Worker: R2 and Claude's PDF support

- **What it is.** Cloudflare R2 object storage for the original files, and Claude's PDF and vision input to read them.
- **Why an AI Worker uses it.** The original document is the evidence behind every decision, so it is kept, and Claude can read text, tables and scans in one call.
- **What it solves.** Lost originals, brittle template-based parsing, and numbers nobody can trace back to the page.
- **Alternatives.** A dedicated OCR service before the model, a supplier portal with structured data (best when available), or the MCP File Uploads extension once clients support it.

## What you will learn

- Store each file in R2 under `org:<orgId>:...`, with its content hash, so a duplicate is caught
- Read a PDF or image into a validated invoice record, with a confidence and a page reference for each field
- Ask a person when a field is unsure, instead of guessing
- Check every extracted record against its purchase order before it becomes an invoice
- Measure extraction on a golden set of files, including poor scans
- Make your own design call (when the clerk is asked), defend it against Claude's challenge, and record who decided what

## What you will build

An `/upload` page in the portal and an `invoices@` email route (mocked) that store files in R2 and queue an `extract` job. A Workflow step sends the file to Claude, gets a structured `ExtractedInvoice` with a confidence and page reference per field, validates it with Zod and against the purchase order, checks the hash for duplicates, and either creates the invoice record or asks the clerk in the portal to confirm the unsure fields, with the page shown beside them. A golden set of 20 files, including two poor scans, a duplicate and an invoice with a credit line, joins the eval.

## Key concepts

- **Original as evidence**: The stored file every decision about an invoice can point back to.
- **Field confidence**: How sure the extraction is of each field, which decides whether a person is asked.
- **Page reference**: Where on the document each field was read, so a person can check it in seconds.
- **Content hash**: A fingerprint of the file, which catches the same invoice sent twice.

## Outline

1. Invoices as files
2. Storing originals in R2
3. Reading a PDF into a record
4. Confidence and page references
5. When the reading is unsure
6. Duplicates by fingerprint
7. Measuring extraction

## Prerequisites

- [Step 14](../step-14-cost-and-release-planning/)

## Build it with Claude Code

> 🧭 **Work with the [Panaversity AI Method](../docs/panaversity-ai-method.md).** Read Stockroom's ask and the submission checklist first, paste the prompts below as your brief, then improve, check and commit with the [end-of-step prompt](../docs/panaversity-ai-method.md#a-prompt-for-the-end-of-each-step).

**1. Start a new thread for this step, then copy your step 14 code.**

```text
Copy my step-14 code into step-15-files-in/, skipping README.md, NOTES.md, run.md, eval-report.md, the screenshots, node_modules/, .cloudflare/, .wrangler/, dist/, traces/, .env and .dev.vars. Rename the Workers and hosted resources to step 15, create a Neon branch step-15 from step-14, and point everything at it. Run all tests and the eval.
```

**2. Plan the files path.**

```text
Read the PDF support, Files API and R2 docs. Plan how an uploaded or emailed invoice file becomes an invoice record: where it is stored (an R2 key starting org:<orgId>:), how duplicates are caught by hash, an ExtractedInvoice schema with a confidence and page reference per field, the threshold below which the clerk is asked, the check against the purchase order, and which Workflow step does each part. Wait for my approval.
```

**3. Your design call: when the clerk is asked.** The rails: the worker never invents a field, everything read from a file is untrusted, and an unsure field goes to a person. Yours: how sure is sure enough. A total may need a higher bar than a supplier's name, so decide the confidence threshold for each kind of field, and what makes two files the same invoice. Think it through yourself first: in the Decisions table of `NOTES.md`, write at least two ways to do it, the one you choose and why, and commit it in GitHub Desktop (`step-15: design call`) before you ask Claude, so your history shows you decided first ([how](../docs/design-calls.md)). Then let Claude challenge you.

```text
Read my design call on when the clerk is asked in NOTES.md. Don't give me your answer. Tell me which sound options I missed, what each option costs and how it could fail for Stockroom, then ask me what my threshold does with a clear scan whose total is handwritten, and the one question most likely to change my mind. When I have decided, record my final choice in the Decisions table, marked "Me", update ARCHITECTURE.md if it changes the shape I drew, and build that choice in the prompts that follow.
```

**4. Build it.**

```text
Add the R2 bucket (create it with npx cf r2 buckets create and bind it in cloudflare.config.ts), the portal /upload page, a mocked email route, and an extract step in the PaymentRun Workflow. Validate every extracted record with Zod and against the purchase order, never invent a field, and send unsure fields to the clerk in the portal with the page beside them. Treat everything read from a file as untrusted supplier text, as in step 13. Write a case event for every file received and every field confirmed.
```

**5. Measure it.**

```text
Generate 20 sample invoice files in evals/files/, including two poor scans, one duplicate and one with a credit line, with the right answer for each field confirmed by me. Add them to npm run eval, report field accuracy, how often the clerk was asked, and the cost per file, and tune the threshold with me. Then write eval-report.md and run.md for one run that started from an uploaded PDF.
```

## Testing targets

- The files golden set, including scans, a duplicate and a credit line
- A test that an unsure field is never written without the clerk

## Practice questions

> 📝 **Practice in the CCDV-F 1.1 style.** Thirteen scenario questions, written like the exam's: each shows a developer's system at the moment something goes wrong, and says how many answers to choose. Answer on your own, without AI, in about two minutes each, then check them all against the answers at the end. They were written for this bootcamp, not taken from the exam, and they aren't graded. Record your score in `NOTES.md` ([step 26](../step-26-know-the-exam/) brings the scores together), and for every miss read the section the answer names. A question marked *PCDV-F only* tests a part of the book that CCDV-F doesn't cover; Panaversity's PCDV-F does. Once you have answered on your own, you can also practise with the [practice-questions skill](../docs/practice-questions.md): ask it for `practice questions for step 15` and it asks one question at a time, marks your answer from the key and explains it, gives you the `Practice:` lines for `NOTES.md`, offers the book's own quiz questions for this step, and can write new questions on its topics. In a class, practice questions are home work.

**1.** An expense worker accepts receipt photos from phones. Requests for some iPhone photos fail with a 400 saying the image doesn't match its media type. The code labels every upload `image/jpeg`. What is the fix? *Choose one.*

- **A.** Label every upload `application/octet-stream`, so the API works out the real type of each file from its bytes by itself.
- **B.** Retry the failed requests with backoff, since media-type errors often clear on a second attempt.
- **C.** Switch to a larger model tier, which can read more image formats than the current one supports.
- **D.** Check each file's real type, convert unsupported ones such as HEIC, and send the type that matches the bytes.

**2.** A worker in the staging workspace sends a file id copied from a production log, and gets a 404. A developer suggests retrying. What is the right response? *Choose one.*

- **A.** Make the production workspace's files public, so that staging and every other workspace can read any file id taken from production.
- **B.** Upload the file in the workspace that uses it, and never take ids from elsewhere.
- **C.** Copy the production API key into staging, so staging can read the production workspace's files.
- **D.** Retry with backoff, since a 404 on a file id usually means the file is still being processed.

**3.** A contract worker sends the same 40-page master agreement, encoded inline, in every request of a long review. What should change? *Choose one.*

- **A.** Upload the agreement once through the Files API, and send its file id in each request.
- **B.** Convert the PDF to plain text by hand before each session, so that each request carries less data.
- **C.** Send only the first ten pages in each request, since the key terms of an agreement usually come early.
- **D.** Send the agreement only in the first request, since the model keeps documents for the whole session.

**4.** An invoice worker uploads PDFs through the Files API and then sends each PDF's file id inside an image content block. Every request fails with a 400 that names the content block. What is wrong? *Choose one.*

- **A.** The file id has expired, so the PDF must be uploaded again before each request.
- **B.** The PDF is too large for one request, so it must be split into pages first.
- **C.** A PDF's id belongs in a document block; an image block takes only an image's id.
- **D.** The request needs a beta header for PDFs, which turns image blocks into document blocks.

**5.** A customs broker's worker sends every page of a 200-page shipping file to read one consignment number that is always on page 1. What should change? *Choose one.*

- **A.** Send only the pages the task needs, and check what comes back before code uses it.
- **B.** Send the whole file but ask the model to read only the first page of it.
- **C.** Compress the file before sending, so the 200 pages take up less space.
- **D.** Send the whole file in a batch at night, so its size costs half as much.

**6.** A worker reads totals from scanned invoices. On a blurred scan, it returns a total with no sign of doubt, and the total was wrong. What is the better design? *Choose one.*

- **A.** Retry each scan three times, and keep the total that comes back most often across the three tries.
- **B.** Ask the model to be more careful with blurred scans, and to double-check its reading of each total before it answers.
- **C.** Ask for a confidence per field, check values against the order, and route doubts to a person.
- **D.** Reject every scanned invoice, and ask suppliers to send only digital PDFs from now on.

**7.** A developer's prompt works well when tested in the claude.ai chat app, but in the product, through the API, the worker formats answers differently and misses a rule. Why, and what should the developer do? *Choose one.*

- **A.** The API uses a weaker model than the chat app does, so the product should switch to the app's model.
- **B.** The API ignores system prompts, so the rule must move into the user message of every single request the product sends.
- **C.** The chat app remembers the developer's earlier chats, so the product must replay those chats too.
- **D.** Each surface adds its own context; put all the model must know in the request, and treat the app's result as a first try.

**8.** A worker receives a 600-page scanned contract bundle and the request fails because it is over the size limit. What should the code do? *Choose one.*

- **A.** Send the bundle in a batch, since batches accept larger files than realtime.
- **B.** Split the PDF, or send fewer pages per request, within the documented limits.
- **C.** Retry with backoff, since size errors often clear when the service is less busy.
- **D.** Raise `max_tokens`, so the response has room for a document of this size.

**9.** An ingestion worker's logs show four kinds of failed request. Which TWO should the code fix rather than retry? *Choose two.*

- **A.** A 404 for a file id that this workspace can't see.
- **B.** A 529 `overloaded_error` during a busy hour.
- **C.** A 500 `api_error` from the service.
- **D.** A 400 saying the media type is not supported.

**10.** A clinic's worker uploads scanned referral letters through the Files API to reuse them. A privacy review finds the uploads are never deleted. What should the team have written down, and done? *Choose one.*

- **A.** Nothing, since files uploaded through the API are deleted automatically when the session ends.
- **B.** Each environment's retention, written down, and each upload deleted when it ends.
- **C.** Only that the files are encrypted, since encryption at rest makes keeping them for any length of time safe enough.
- **D.** Only the file ids, so that a patient can later ask which uploads hold their letter.

**11.** A supplier emails the same invoice PDF twice, and later posts a fresh scan of it. The worker created three invoices. What would catch all three as one? *Choose one.*

- **A.** A check on the file name, since a supplier usually keeps the same name when it sends a file again.
- **B.** A content hash only, since the hash changes whenever the file is different and stays the same otherwise.
- **C.** A content hash for exact copies, plus a check on supplier, invoice number and amount for the rescan.
- **D.** A rule that a supplier may send only one file a day, so any second file that day is rejected unread.

**12.** Clerks who check a worker's extracted invoices spend minutes hunting through each PDF for where a total was read. What should each extracted field carry? *Choose one.*

- **A.** The page and place it was read from, with a confidence, so a person can check it in seconds.
- **B.** A copy of the whole page as an image, attached to every field that was read from that page.
- **C.** A sentence from the model explaining how it found the field, written after the extraction is done.
- **D.** The field's value in bold, with the document's file name, so the clerk can search the PDF for it.

**13.** A worker stores each uploaded invoice file in object storage under its invoice number, such as `INV-1001.pdf`. Two client companies both sent an INV-1001, and one file replaced the other. What is the right key? *Choose one.*

- **A.** The supplier's name and the invoice number, so two suppliers' files never land on the same key.
- **B.** The invoice number plus the upload time, so every upload gets a new key even when the file is the same.
- **C.** A random id for each file, kept in a list the worker reads to find which file belongs to which invoice.
- **D.** A key that starts with the company, `org:<orgId>:...`, and ends with the file's own content hash.

### Answers

<details>
<summary>Open the answers only after you have answered them all</summary>

**1. D.** Check the media type before you send, and treat a file error as yours to fix. (A) the API needs a supported type that matches the bytes; (B) a mislabelled file fails the same way every time; (C) accepted formats belong to the API, not the model tier. *Domain 2, Integration Resilience. Read:* [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/)

**2. B.** Send a file once and reuse its id, stored with the workspace that can read it; a 404 on a file id is yours to fix. (A) breaks the separation between environments to save an upload; (C) spreads a production key into staging, which is the boundary to keep; (D) the id belongs to another workspace, so it will never be found here. *Domain 2, Integration Resilience. Read:* [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/)

**3. A.** Send a file once and reuse its id. (B) adds manual work and may lose tables and layout; (C) drops pages the review may need; (D) the API keeps nothing between requests. *Domain 2, Messages API Mechanics. Read:* [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/)

**4. C.** A PDF or a text file goes in a document block, and an image in an image block. (A) an expired or missing id gives a different error; (B) the error names the block, not the size; (D) no header changes which block a PDF belongs in. *Domain 2, Integration Resilience. Read:* [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/)

**5. A.** Send only what the task needs, and check what comes back before code uses it. (B) every page still crosses the boundary and is paid for; (C) the model still reads every page as input; (D) still sends 199 pages the task never needs. *Domain 2, Application Boundary and Surface Behavior. Read:* [30.2 What crosses the application boundary](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/what-crosses-the-boundary/)

**6. C.** Check each value against something the model didn't write, and send everything the invoice can't settle to a person. (A) repeating a misreading can make it more common, not more right; (B) the model checking itself can't see better; (D) stops the work for most suppliers instead of handling doubt. *Domain 6, Structured Output and Defensive Parsing. Read:* [25.9 Validate before downstream code uses it](https://agentfactory.panaversity.org/building-ai-workers/prompts-and-structured-output/validate-before-use/)

**7. D.** If the model should know it, put it in the request; a result on another surface is a try, not a test. (A) the difference is what each surface sends, not a hidden weaker model; (B) the API honours system prompts; the rule was never in the request; (C) copying chat history doesn't make the product's requests complete. *Domain 2, Application Boundary and Surface Behavior. Read:* [30.1 One model, many surfaces](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/one-model-many-surfaces/)

**8. B.** A file over a limit is yours to fix: split it, shrink it, or send fewer files per request. (A) the per-request limits still apply in a batch; (C) a request over a limit fails every time; (D) the output cap has nothing to do with input size. *Domain 2, Integration Resilience. Read:* [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/)

**9. A, D.** Never retry a bad request or a missing file; wait or fall back only on the service's own faults. (B) overload passes, so the SDK's retries suit it; (C) a server error is the service's, so a retry suits it. *Domain 2, Integration Resilience. Read:* [30.4 Errors by class: retry, fall back or fix](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/errors-by-class/)

**10. B.** Send only what the task needs, check what comes back, and write down for each environment what is kept and for how long. (A) uploaded files stay until they are deleted; (C) encryption doesn't change how long personal data is kept; (D) records the files without limiting how long they are kept. *Domain 2, Application Boundary and Surface Behavior. Read:* [30.2 What crosses the application boundary](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/what-crosses-the-boundary/)

**11. C.** A content hash catches an exact copy, but a new scan of the same paper has a different hash, so the invoice's own keys catch it. (A) file names change, and different invoices can share one; (B) misses the rescan, whose bytes differ; (D) rejects genuine second invoices, and still misses a rescan sent the next day. *Domain 2, Integration Resilience. Read:* [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/)

**12. A.** A page reference points to where each value was read, and a confidence says when a person should look. (B) a page image still leaves the clerk searching it, and multiplies storage; (C) an explanation written afterwards may not match where the value came from; (D) searching for a value finds every place that number appears. *Domain 6, Grounding and Source Citation. Read:* [30.3 Images, documents and the Files API](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/images-documents-and-files/)

**13. D.** Every stored name starts with the company, taken from the verified tenant, and the content hash makes duplicates visible. (A) two companies can buy from the same supplier, so keys still collide across tenants; (B) hides duplicates, and still mixes companies in one name space; (C) a list the worker reads is a second place for tenancy to go wrong. *Domain 7, Deterministic Guardrails and Least Privilege. Read:* [30.2 What crosses the application boundary](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/what-crosses-the-boundary/)

</details>

## Submission checklist

Submit through your **fork**, following [SUBMITTING.md](../SUBMITTING.md). ⛔ Do not open a pull request to the bootcamp repo.

- [ ] Your fork is synced with the bootcamp repo
- [ ] All code for this step is in `step-15-files-in/` and pushed to your fork
- [ ] No secrets are committed, and no sample file holds real data
- [ ] Files are stored in R2 under the company's key, and a duplicate file is caught by hash
- [ ] No extracted field is guessed: unsure fields go to the clerk, with a page reference
- [ ] `eval-report.md` reports field accuracy, how often the clerk was asked and cost per file
- [ ] Tenant isolation: one company's files can't be read, listed or extracted by another, and the cross-tenant suite passes
- [ ] `run.md`, `trace.png` and `portal.png` show a run from an uploaded PDF
- [ ] **Practice questions:** you answered this step's practice questions on your own, without AI, and `NOTES.md` records your score and, for each miss, its domain and the book section you re-read
- [ ] **[Decisions](../docs/design-calls.md):** the Decisions table in `NOTES.md` has this step's design call, marked Me, with the options you weighed and why, committed before the code that builds it, and every other choice that matters, with who decided it
- [ ] **[Reflection](../docs/take-charge-of-your-own-learning.md#after-each-step-reflect):** `NOTES.md` ends with three lines in your own words: what you learned, what was hard and how you got past it, and what you will learn next on your own
- [ ] Tagged `step-15-done` and pushed

## References

- [PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support)
- [Chapter 30. Shipping Claude Applications: Files, Surfaces and Resilience](https://agentfactory.panaversity.org/building-ai-workers/shipping-claude-applications/)

---

← [Step 14: Model Selection, Cost and Release Planning](../step-14-cost-and-release-planning/) · [Roadmap](../README.md#roadmap) · [Step 16: Resilience and the Production Release](../step-16-resilience-and-production/) →

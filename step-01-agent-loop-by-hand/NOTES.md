# Step 01 notes: The Agent Loop by Hand

Resources: none yet (no hosted resources in this step)
Portal: none (this step has no portal)
Model: claude-sonnet-5-6 (pinned in `worker/src/config.ts`)
Route: On my own
Hours: not recorded yet

## What I built and how to run it

Not finished. So far: the project setup in `worker/` (Task 1) and the seed data in `worker/data/` (Task 2). The loop, the tools and the triage command come later.

## Decisions

These are the business decisions for what counts as a match. Each is recorded as I decided it.

The options column lists realistic alternatives, drafted for me to confirm. Replace any option I did not actually weigh. The reasons and the conditions are left for me to write.

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| 1. Price tolerance: a fixed PKR 10 tolerance applies to the final invoice total only, never per line. If the absolute difference in the final total is PKR 10 or less, the price check passes, but the difference must be reported. If it is more than PKR 10, mark it Mismatch. (design call) | (a) No tolerance: any price difference is a Mismatch. (b) Fixed PKR 10 on the final invoice total only, as decided (chosen). (c) A percentage tolerance on the final total. (d) A tolerance on each line. | Me | I rejected percentage tolerance because 1% on a PKR 100,000 invoice means PKR 1,000 could pass without proper checking. Exact matching is also too strict because even a PKR 4 difference caused by rounding should not block the entire invoice. A fixed PKR 10 tolerance on the final invoice total is more practical. Show the difference in the report. Anything above PKR 10 must be blocked as a mismatch. | Not specified yet |
| 2. Line-level reporting: show each line's price difference for review. Do not apply a separate PKR 10 tolerance to each line. | (a) Show each line's price difference for review, with no tolerance on lines, as decided (chosen). (b) Show only the final-total difference and hide the lines. (c) Apply the PKR 10 tolerance to each line as well. | Me | I do not want PKR 10 tolerance on every line. If an invoice has 20 lines, that could allow PKR 200 in total differences. Show line-level differences for visibility, but make the pass or block decision using only the final invoice total. | Not specified yet |
| 3. Partial billing: if the PO and the goods receipt show 20 cartons and the invoice bills 19, classify it as Needs a person. Record that 1 carton remains outstanding for invoicing. Do not accept it automatically. | (a) Needs a person, with 1 carton recorded as outstanding, as decided (chosen). (b) Accept the 19 cartons and close the rest automatically. (c) Mismatch for the whole invoice, sent back to the supplier. | Me | If 20 cartons were ordered and received but the supplier invoices only 19, do not automatically accept or reject it. The supplier may have intentionally sent a partial invoice, or may have made a mistake, or may invoice the remaining carton later. A person should verify it, and the record must show that 1 carton is still outstanding for invoicing. | Not specified yet |
| 4. Partial invoice price comparison: the expected amount is the PO rate multiplied by the quantity actually invoiced. For example, if 19 cartons are invoiced, compare against the PO rate × 19, not the full 20-carton PO amount. Apply the PKR 10 final-total tolerance (from decision 1) to this comparison. | (a) PO rate × quantity actually invoiced, with the final-total tolerance, as decided (chosen). (b) Compare against the full PO amount, so a partial invoice always differs. (c) Compare against the receipt quantity × PO rate, ignoring the invoice quantity. | Me | If the supplier invoices 19 cartons, calculate the expected amount using the PO rate multiplied by 19. Comparing against the full 20-carton PO amount would make every partial invoice look like a price mismatch. We must check the price correctly while handling the quantity difference separately. | Not specified yet |
| 5. Duplicate invoice: if the same supplier, PO and goods appear to have been invoiced before under a different invoice number, classify it as Mismatch – Possible Duplicate, block processing, and request supplier evidence. A human must review any explanation. | (a) Mismatch – Possible Duplicate, block processing, ask the supplier for evidence, and a human reviews any explanation, as decided (chosen). (b) Reject silently without telling the supplier. (c) Pay, then flag the duplicate later for recovery. | Me | A supplier may submit the same PO and goods again under a different invoice number. If the system checks only invoice numbers, it may treat this as a new invoice and payment could happen twice. Block it as a possible duplicate, ask the supplier for evidence if they believe it is a separate invoice, and let a person review that evidence. | Not specified yet |
| 6. Credit notes: keep credit notes as separate records. Before any adjustment, a human must verify the original invoice reference, the credit amount, and that the credit note has not already been used. | (a) Separate records, and a human verifies the reference, the amount and single use before any adjustment, as decided (chosen). (b) Offset the credit against the invoice automatically. (c) Net the credit into the supplier's next invoice without a review. | Me | A credit note must remain a separate record until verified. A person must check that it refers to the correct original invoice, that the amount is correct, and that it has not already been used. Automatic adjustment could apply it to the wrong invoice or use it twice. PKR 500 is not a small amount, so verification is worthwhile. | Not specified yet |
| 7. Over-billing: if the invoice bills more than the goods receipt for an item, classify it as Mismatch and block processing. | (a) Mismatch, block processing, as decided (chosen). (b) Needs a person. | Me | [My reason, in my own words.] | Not specified yet |
| 8. Duplicate invoices: when duplicates are found, block both invoices until a human verifies them. | (a) Block both invoices until human verification, as decided (chosen). (b) Block only the later invoice. | Me | [My reason, in my own words.] | Not specified yet |
| 9. Outstanding quantity for partial billing: the outstanding quantity is the goods receipt quantity minus the invoiced quantity. | (a) Goods receipt quantity minus invoiced quantity, as decided (chosen). (b) PO quantity minus invoiced quantity. | Me | [My reason, in my own words.] | Not specified yet |
| 10. Same goods (for duplicate detection): same supplier, same PO, same item and same aggregate item quantity. Ignore line splitting and line order. | (a) Same supplier, same PO, same item and same aggregate item quantity, as decided (chosen). (b) Same item only. | Me | [My reason, in my own words.] | Not specified yet |
| 11. Same item on multiple PO lines with different unit rates: classify the invoice as Needs a person. Do not estimate the expected amount. | (a) Needs a person, with no estimate of the expected amount, as decided (chosen). | Me | Different rates for the same item can create an incorrect expected amount. Human verification is safer than guessing. | Not specified yet |

Defaults from the rails (not business decisions, confirmed by me): if an invoice's supplier differs from its PO's supplier, an invoice item is not on its PO, or an invoice has no goods receipt, the worker reports Needs a person and does not guess.

## Practice

Not yet. Practice questions come after the step is built.

## Reflection

- What I learned:
- What was hard, and how I got past it:
- What I will learn next on my own:

# Seed data: what is planted

This folder holds made-up data for two companies. Each company has its own folder, and the worker reads only the folder of the company it was asked about.

| Folder | Company | Suppliers | POs | Receipts | Invoices | Credit notes |
| --- | --- | --- | --- | --- | --- | --- |
| `karachi-foods/` | Karachi Foods | 3 | 14 | 14 | 14 | 1 |
| `lahore-traders/` | Lahore Traders | 3 | 14 | 14 | 14 | 1 |

Each company has the same four planted problems, with its own documents.

## Planted problems

Karachi Foods (`karachi-foods/`)

- **Price changed:** `INV-KF-3008` bills oil at 2,750 per 5-litre pack, but `PO-KF-008` says 2,600.
- **Short shipment:** `PO-KF-007` orders 25 bags of flour, `GRN-KF-007` receives 20, and `INV-KF-3007` bills all 25.
- **Invoice sent twice under a new number:** `INV-KF-3011` and `INV-KF-3012` both bill `PO-KF-010` for the same 50 bags.
- **Supplier writes credits on its own form:** Bolan Packaging (`S-103`) sends `CN-BP-77` on its own layout, for 4,500 against `INV-KF-3009`.

Lahore Traders (`lahore-traders/`)

- **Price changed:** `INV-LT-4008` bills sugar at 7,100, but `PO-LT-008` says 6,800.
- **Short shipment:** `PO-LT-007` orders 70 bags of rice, `GRN-LT-007` receives 60, and `INV-LT-4007` bills all 70.
- **Invoice sent twice under a new number:** `INV-LT-4010` and `INV-LT-4011` both bill `PO-LT-010` for the same 40 bags.
- **Supplier writes credits on its own form:** Shalimar Cartons (`S-203`) sends `CN-SC-12` on its own layout, for 1,500 against `INV-LT-4009`.

## Notes for the worker

- Every other PO has a receipt and an invoice that agree. That is on purpose, so the worker sees a clean case too.
- `PO-KF-014` and `PO-LT-014` have a receipt but no invoice yet.
- No file here says "match" or "mismatch". The worker decides, under the match rule in your design call.
- All companies, suppliers and people in this data are made up.

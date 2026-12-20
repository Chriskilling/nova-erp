# Nova ERP 2.0 · Inventory and order management

[Gallery](index.html) · [24 original screenshots](screenshots/)

This Vue 3 frontend demonstrates how purchasing, sales and warehouse teams work on shared orders. A buyer can submit a purchase, a supervisor can review it, and a warehouse operator can receive it in batches. Each receipt updates the remaining quantity, inventory ledger and reporting totals.

## Demo walkthrough

1. Switch to Buyer. Create a purchase for 100 units at CNY 50 each. Submit it for review.
2. Approve as Supervisor. Switch to Warehouse and receive 60 units, then 40. Open Receipts to reconcile CNY 5,000 in received value.
3. Open a product to inspect stock by location. Compare the paired ledger entries after a transfer.
4. Create a sale, ship from the selected warehouse, then complete it. Return part of the sale and compare net sales with the original price snapshot.
5. Demonstrate spreadsheet validation, Chinese PDF output, configurable tables and the dark theme.

## Engineering notes

Version checks reject duplicate receipts and stale stocktakes. Each command validates an isolated snapshot before storage. The app supports hash routing and relative assets. All identities, permissions and business data are simulated locally. A production implementation requires server-side authorization, database transactions and durable audit storage.

From the application directory run node portfolio/scripts/serve.mjs and open http://127.0.0.1:4290/v2/index.html. The parent folder retains the V1 video and posters.

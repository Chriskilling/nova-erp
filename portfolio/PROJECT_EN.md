# Nova ERP | Multi-warehouse inventory and order management

## Short profile

I built a bilingual Vue 3 workspace for purchasing, warehouse operations and sales. Try a split delivery, ship an order and trace the resulting stock movements. Six local roles let you review the handoffs from each team's perspective. This independent portfolio project uses fictional data and simulated access controls.

## Project overview

### Business problem

A supplier delivers 60 of 100 units. Purchasing needs the outstanding balance, warehouse staff need an accurate count, and sales needs to know what can ship. Those answers should agree even when two tabs have the same order open.

### Solution

I designed the workspace around each role’s next action. A buyer submits a request, a supervisor reviews it and warehouse staff post each receipt. The sales team can trace stock deductions to a shipment and reconcile completed sales with returns. A guided tour links directly to the relevant screens.

### Key features

Configurable data tables, SKU and supplier records, transfers, stock counts, approval history, returns, Excel validation, printable Chinese PDF orders and interactive reports. The interface supports English and Chinese, with local currency in CNY.

### Technical stack and challenges

Vue 3, TypeScript, Vite, Pinia, Vue Router, Element Plus, ECharts and Axios. I separated business commands from views and used browser locks and revision checks to reject stale edits. PDF tooling and the Chinese font load on demand. The demo keeps records in the browser. Production authentication, shared storage and server-side permissions require a backend.

### Customization services

I can extend an existing Vue admin application, map your APIs to forms and tables, adapt approval workflows and build role-specific dashboards. I scope the work against your API contract and sample records.

### Deliverables

Agreed front-end source, reproducible build, integration notes, browser test results and a deployment guide. See the [English dashboard](../docs/screenshots/v2.2/19-english-dashboard.png) or [watch the walkthrough](video/nova-v2.2.mp4). After deployment, append #/showcase?lang=en to the verified site URL.

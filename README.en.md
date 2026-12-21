# Nova ERP 2.2

[中文](README.md) · [Acceptance](docs/v2.2/ACCEPTANCE.md) · [Report](docs/v2.2/FINAL_REPORT.md) · [Changelog](CHANGELOG.md)

A browser-based inventory and sales application for a fictional trading company. Follow one transaction across purchasing, warehouse operations, fulfillment and reporting using six local identities.

![Nova ERP workspace](docs/screenshots/v2.2/19-english-dashboard.png)

[Local showcase](http://127.0.0.1:5291/#/showcase?lang=en) · [Walkthrough](portfolio/video/nova-v2.2.mp4) · [Deployment](docs/v2.2/DEPLOYMENT.md) · [Backend integration](docs/v2.2/BACKEND_INTEGRATION.md)

The local links require the server below. No public deployment is claimed. Open **Quick tour** on the workspace to explore the overview, purchasing or fulfillment. For a direct English sign-in, use [this link](http://127.0.0.1:5291/#/login?lang=en). Set VITE_PUBLIC_SITE_URL after deployment. See .env.example for public configuration. Use BROWSER_PATH for a custom Chrome executable.

## Workflows

- Products, variants, suppliers and customers with Excel validation, error correction and bulk import.
- Partial receipts, shipments, returns, warehouse transfers, stocktakes and approval history.
- Tasks and notifications link to filtered lists. Low stock uses total SKU balances unless a warehouse is selected.
- Personal column layouts, density, full-screen tables, multi-page PDFs, printing, two languages and light/dark themes. [Screenshots](docs/screenshots/v2.2/)

~~~mermaid
flowchart LR
  A[Purchase request] --> B[Approval] --> C[Partial receipts] --> D[Stock]
  D --> E[Shipment] --> F[Completion] --> G[Sales report]
  F --> H[Return approval] --> I[Return receipt] --> D
  I --> G
~~~

## Architecture

Vue 3, strict TypeScript, Vite, Pinia, Vue Router, Element Plus, ECharts and Axios. Dynamic routes and local projections shape the workspace. Writes validate a complete snapshot.

~~~mermaid
flowchart LR
  UI[Vue views] --> S[Pinia and typed queries]
  S --> A[Local Axios adapter] --> L[Web Locks and revision checks]
  L --> C[Commands and validation] --> DB[(localStorage)]
  DB --> P[Role projection] --> UI
~~~

## Quick start

Use Node 22.x from 22.23 onward, npm 10 and a recent Chrome. Run from the repository root.

~~~sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5291 --strictPort
~~~

Open the [local app](http://127.0.0.1:5291/). Sign in with **admin / nova2026**, use the admin shortcut or choose a role. Switch users from the avatar menu.

Create a purchase as Buyer, approve as Supervisor and post two receipts as Warehouse. Create a sale as Sales, ship as Warehouse and complete or request a return as Sales. Reconcile movements and reports as Admin. Observer has limited read access.

## Local data

**Fictional data only. Never enter real credentials or sensitive information.** Identities and permissions are simulated. There is no server authentication, server authorization, tenant isolation, multi-user concurrency guarantee or remote backup. Tabs in the same browser profile share storage by origin. Changing ports changes the visible data. Clearing site data removes records.

Only initialization and confirmed resets generate dated fixtures. V1 is backed up before migration. V2 loads directly. Admins can export a private JSON backup, compare counts, restore or reset in Settings. Standard backups omit employee phone numbers, last login and sessions. Writes require Web Locks. Browser quotas and synchronous snapshot processing limit scale.

## Testing and static hosting

Stop the dev server before starting preview on the same port.

~~~sh
npm run typecheck
npm test
npm run build
npm run benchmark
npm run preview -- --host 127.0.0.1 --port 5291 --strictPort
~~~

Leave preview running and use another PowerShell terminal. Browser tests use temporary contexts.

~~~powershell
$env:BASE = 'http://127.0.0.1:5291/'
npm run test:e2e
npm run test:phase8
npm run test:v2
npm run test:v21
npm run test:v22
npm run shots:v22
~~~

Serve the contents of dist over HTTPS at the root or /nova/. Keep relative assets, fonts and dynamic modules together. Hash routing supports direct links such as /nova/#/orders/SO-260918. Use loopback for local HTTP previews.

## Layout and roadmap

- src/views, src/components and src/table contain pages, forms and tables.
- src/domain, src/v2 and src/mock contain domain commands, workflows, validation and fixtures.
- tests contains Vitest and Playwright checks. See the [historical documentation](docs/history/README.en.md) and [portfolio](portfolio/v2/README.en.md).

Future work includes Spring Boot sessions, authorization, server pagination, transactional storage and backups. See [contributing](CONTRIBUTING.md).

## License

The repository owner has not selected a project license. Ask for permission before reuse or redistribution. Dependencies and fonts retain their respective licenses.

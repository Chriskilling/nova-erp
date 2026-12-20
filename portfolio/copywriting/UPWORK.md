# Project Title

Nova ERP | Vue 3 inventory and sales dashboard

## Project Description
I built this personal demo around a common operations problem. A sales rep enters an order, but stock can change before the warehouse ships it. The app checks every line again at dispatch. If one item is short, the entire shipment stays pending.

## My Role
I mapped the workflow, designed the interface, implemented the Vue front end and mock API, and wrote automated tests for business rules and browser interactions.

## Project Features
- Import products from Excel, download rejected rows with field-level feedback and retry corrected records.
- Trace receipts and shipments, review low stock and open orders from a customer record.
- Print sales orders or download searchable PDFs with Chinese text.
- Configure columns and density per user. Switch languages, themes and demo roles.

## Technical Challenges
I kept order-time prices in line snapshots so catalog changes would not alter old documents. A shared page layout handles wrapping and repeated headers in both print preview and PDF output. I also separated table preferences from authorized column definitions.

## Technologies
Vue 3, TypeScript, Pinia, Vue Router, Element Plus, ECharts, Axios, Vite, Vitest and Playwright.

## Skills
Front-end development, dashboard design, data visualization, spreadsheet validation, PDF generation and browser testing.

## Deliverables
The demo includes a runnable front end, reusable table documentation, test fixtures, automated checks and a recorded walkthrough. It uses fictional data and browser storage. Authentication and permissions are simulated. Production APIs, database transactions and server-side authorization are outside this demo.

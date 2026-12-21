# Nova ERP 2.0

[中文](README.md) · [Portfolio & walkthrough](../../portfolio/v2/README.en.md) · [Acceptance](../../docs/v2/V2_ACCEPTANCE.md)

A bilingual Vue 3 inventory and order management demo for teams operating across three warehouses. Follow a purchase from draft through approval and partial receipts, reconcile a transfer, or trace a sales return back to the original line price.

![Workspace](../../portfolio/v2/screenshots/23-english.png)

## Run locally

Use Node 22.13+ on the 22.x line, npm 10 and desktop Chrome for browser tests.

~~~sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5192
~~~

Open [Nova ERP](http://127.0.0.1:5192/), use the demo shortcut or admin / nova2026, then select EN in the header. Switch demo users from the avatar menu. Personal settings include theme and language. Only enter fictional data.

## Verify and serve

Run npm run typecheck, npm run test, npm run build and npm run preview -- --host 127.0.0.1 --port 4192. Set BASE to http://127.0.0.1:4192/ for npm run test:e2e, npm run test:phase8 and npm run test:v2. Set SCREENSHOT_DIR to a temporary directory to preserve historical artwork. Use npm run shots:v2 to regenerate the V2 gallery.

The dist directory supports relative assets and hash navigation under / or /nova/. This project uses a local Axios adapter, Pinia and browser storage. Permissions, identity and logs are simulated. No credentials, payments or server database are required. Each origin has its own data. V1 migrations validate and back up the previous snapshot before replacing it. Existing roles may need explicit authorization. Use a fresh browser profile for the complete sample dataset. A confirmed reset replaces the active dataset. Avoid concurrent writers.

V1 videos, screenshots and deployment notes remain available separately. See [implementation and limitations](../../docs/v2/V2_FINAL_REPORT.md).

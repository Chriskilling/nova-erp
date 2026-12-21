import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:5192/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(8000)
  const errors = []
  page
    .on('pageerror', (e) => errors.push(e.message))
    .on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
  await page.goto(base)
  await page.getByText('立即体验系统').click()
  await page.locator('canvas').first().waitFor()
  const db = await page.evaluate(() => JSON.parse(localStorage['nova.db.v1']))
  const { docs, receipts } = db.v2
  const sum = (rows, f) => rows.reduce((a, x) => a + f(x), 0)
  const fen = (d) => sum(d.lines, (l) => l.priceFen * l.qty)
  const stock = (p) => Object.values(p.bins).reduce((a, b) => a + b, 0)
  for (const p of db.products) {
    assert.equal(stock(p), p.stock)
    for (const site of db.v2.books.warehouses) {
      const ledger = db.logs.filter((l) => l.warehouse === site.id && l.productId === p.id)
      assert.equal(
        sum(ledger, (l) => l.delta),
        p.bins[site.id] || 0,
      )
    }
  }
  const go = async (path) => {
    await page.goto(base + '#/' + path)
    await page.waitForTimeout(400)
  }
  for (const report of ['salesReport', 'buyReport', 'stockReport', 'analysis']) {
    await go(report)
    const fields = page.locator('main .vbar input[type=date]')
    const from = Date.parse((await fields.nth(0).inputValue()) + 'T00:00:00+08:00')
    const until = Date.parse((await fields.nth(1).inputValue()) + 'T00:00:00+08:00') + 86400000
    const inside = (t) => t >= from && t < until
    const purchases = docs.filter((x) => x.kind === 'purchase' && inside(x.created))
    const refunds = (kind) =>
      sum(
        docs.filter((d) => d.kind === kind && d.state === 'closed' && inside(d.completed)),
        fen,
      )
    const gross = sum(
      db.orders.filter(
        (o) => o.status === 'done' && inside(o.events.find((e) => e.status === 'done').time),
      ),
      (o) => o.totalFen,
    )
    const changes = db.logs.filter((x) => inside(x.time))
    const expected =
      report === 'stockReport'
        ? [
            sum(db.products, stock),
            db.products.filter((p) => stock(p) <= p.threshold).length,
            sum(changes, (l) => Math.max(l.delta, 0)),
            sum(changes, (l) => Math.max(-l.delta, 0)),
          ]
        : report === 'buyReport'
          ? [
              purchases.length,
              sum(
                purchases.filter((x) => x.approval === 'approved' && x.state !== 'cancelled'),
                fen,
              ),
              refunds('back'),
              sum(
                receipts.filter((r) => inside(r.time)),
                fen,
              ),
            ]
          : [
              db.orders.filter((o) => inside(o.events[0].time)).length,
              gross,
              refunds('refund'),
              gross - refunds('refund'),
            ]
    const actual = (await page.locator('main .vstat strong').allTextContents()).map((v, i) =>
      Math.round(Number(v.replace(/[^0-9.-]/g, '')) * (i && report !== 'stockReport' ? 100 : 1)),
    )
    assert.deepEqual(actual, expected)
    console.log(report, actual)
  }
  await go('navigation')
  const group = page.locator('main details').filter({ hasText: 'purchase.create' }).first()
  await group.locator('summary').first().click()
  const node = group.locator('details').filter({ hasText: 'purchase.create' }).first()
  await node.locator('summary').first().click()
  await node.getByText(/purchase.create/).waitFor()
  await node.locator('button').click()
  await page.locator('.el-drawer').getByText('purchase.create', { exact: true }).waitFor()
  await page.locator('.el-drawer__close-btn').click()
  await go('system/users')
  await page.locator('.orgV .hit').filter({ hasText: '采购部' }).click()
  const users = db.users.filter((u) => u.dept === 'departments3')
  assert.equal(await page.locator('tbody tr').count(), users.length)
  assert.deepEqual(errors, [])
  console.log('Warehouse ledgers, report cards, menu permissions and team filter passed')
} finally {
  await browser.close()
}

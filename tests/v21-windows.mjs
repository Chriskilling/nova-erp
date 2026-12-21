import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://localhost:5291/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH }),
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const a = await ctx.newPage(),
  b = await ctx.newPage(),
  errors = []
const both = (fn) => Promise.all([a, b].map(fn))
const db = () => a.evaluate(() => JSON.parse(localStorage['nova.db.v1']))
const txt = (p, t) => p.getByText(t, { exact: true }).last()
const click = (p, t) => txt(p, t).click()
const go = async (p, path) => {
  await p.goto(base + '#/' + path)
  await p.waitForTimeout(450)
  await p.locator('main h1').first().waitFor()
}
const confirm = (p) => p.locator('.el-message-box .el-button--primary').click()
const pause = () => a.waitForTimeout(650)
const reopen = async () => {
  await both(async (p) => {
    await p.goto('about:blank')
    await go(p, 'home')
  })
}
async function race(path, button, prepare) {
  await both((p) => go(p, path))
  if (prepare) await both(prepare)
  await both((p) => click(p, button))
  await both(confirm)
  await pause()
  assert.equal(
    (await both((p) => p.getByText(/本次未写入/).count())).reduce((a, b) => a + b),
    1,
  )
  await reopen()
}
try {
  await both(async (p) => {
    p.setDefaultTimeout(8000)
    p.on('dialog', (d) => d.accept())
    p.on('pageerror', (e) => errors.push(e.message)).on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
  })
  await a.goto(base)
  await click(a, '立即体验系统')
  await a.locator('canvas').first().waitFor()
  await go(b, 'orders')
  await go(a, 'orders')
  await click(a, '创建订单')
  await a.locator('[name=customer]').selectOption('C1')
  await a.locator('[name=item]').selectOption('P24')
  await a.locator('[name=qty]').fill('3')
  await click(a, '确认保存')
  await a.locator('.fields').waitFor({ state: 'hidden' })
  const d = await db(),
    so = d.orders[0].id
  await b.locator('tbody').getByText(so).first().waitFor()
  assert.equal(d.orders.length, 321)
  console.log('order propagated', so)
  await race('orders/' + so, '发货')
  assert.equal((await db()).logs.filter((l) => l.source === so).length, 1)
  const po = d.v2.docs.find((x) => x.kind === 'purchase' && x.approval === 'review')
  await race('approval?id=' + po.id, '通过', (p) => p.locator('[name=comment]').fill('已核对'))
  assert.equal(
    (await db()).v2.docs.find((x) => x.id === po.id).history.filter((h) => h.op === 'approve')
      .length,
    1,
  )
  await race('purchase?id=' + po.id, '确认收货', (p) => p.locator('[name=received]').fill('5'))
  const receipts = (await db()).v2.receipts.filter((g) => g.doc === po.id)
  assert.equal(receipts.length, 1)
  assert.equal(receipts[0].lines[0].qty, 5)
  console.log('single shipment, decision and receipt')
  const stock = (await db()).products[1].stock
  await both(async (p) => {
    await go(p, 'inventory')
    await p.locator('tbody tr').filter({ hasText: 'NV-1002' }).getByText('出库').click()
    await p.locator('[name=qty]').fill('2')
    await p.locator('[name=reason]').fill('核销')
  })
  await both((p) => click(p, '确认保存'))
  await pause()
  assert.equal((await db()).products[1].stock, stock - 2)
  assert.equal(
    (await both((p) => p.locator('[name=reason]:visible').count())).reduce((a, b) => a + b),
    1,
  )
  await reopen()
  await both((p) => go(p, 'settings'))
  const field = b.locator('[name=nickname]')
  await field.fill('未提交昵称')
  await click(a, '重置体验数据')
  await a.locator('.el-message-box .el-button').first().click()
  await pause()
  assert.equal((await db()).orders.length, 321)
  await click(a, '重置体验数据')
  await confirm(a)
  await pause()
  assert.equal(await field.inputValue(), '未提交昵称')
  const fresh = await db()
  await click(b, '保存资料')
  await b.getByText(/本次未写入/).waitFor()
  assert.equal(await field.inputValue(), '未提交昵称')
  assert.equal((await db()).revision, fresh.revision)
  assert.equal(fresh.orders.length, 320)
  assert.deepEqual(errors, [])
  console.log('same SKU, reset cancellation, preservation and stale rejection passed')
} catch (e) {
  for (const p of [a, b]) console.log(p.url(), (await p.locator('body').innerText()).slice(-360))
  throw e
} finally {
  await browser.close()
}

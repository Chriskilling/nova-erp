import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('.temp/v2', { recursive: true })
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:5192/'
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH }),
  p = await b.newPage({ viewport: { width: 1440, height: 900 } }),
  errors = []
p.on('pageerror', (e) => errors.push(e.message)).on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
p.setDefaultTimeout(8000)
const at = (s) => p.locator(s),
  wait = (n) => p.waitForTimeout(n),
  db = () => p.evaluate(() => JSON.parse(localStorage['nova.db.v1'])),
  click = async (t) => {
    await p.getByText(t, { exact: true }).last().click()
    await wait(350)
  }
const go = async (path) => {
  await p.goto(base + '#/' + path)
  await wait(650)
}
async function role(name) {
  await at('.profile').click()
  await at('.el-dropdown-menu__item:visible').filter({ hasText: name }).click()
  await wait(550)
}
const close = async () => {
  await at('.el-drawer:visible .el-drawer__close-btn').click()
  await wait(400)
}
async function confirm(t) {
  await click(t)
  await at('.el-message-box .el-button--primary').click()
  await wait(500)
}
async function check(id, expected) {
  const data = await db()
  const d = data.v2.docs.find((x) => x.id === id)
  assert.equal(d.state, expected)
  return data.products.find((x) => x.id === 'P24').stock
}
try {
  await p.goto(base)
  await click('立即体验系统')
  await at('canvas').first().waitFor()
  assert(p.url().includes('/home'))
  async function salesFen(){
    await go('salesReport')
    const value=await at('main .vstat strong').nth(1).innerText()
    return Math.round(Number(value.replace(/[^0-9.]/g,''))*100)
  }
  const initialSales=await salesFen()
  await role('采购员')
  await go('purchase')
  await click('＋ 新建采购订单')
  await at('[name=vendor]').selectOption('suppliers0')
  await at('[name=sku]').selectOption('P24')
  await at('[name=units]').fill('100')
  await at('[name=cost]').fill('50')
  await click('保存草稿')
  const id = (await db()).v2.docs[0].id,
    baseline = await check(id, 'open')
  await p.pdf({ format: 'A4', path: '.temp/v2/purchase.pdf' })
  await click('提交审批')
  assert.equal((await db()).v2.docs[0].approval, 'review')
  assert.equal(await at('.el-drawer').getByText('通过', { exact: true }).count(), 0)
  await close()
  await go('approval')
  assert.equal(await at('main').getByText('待我审批', { exact: true }).count(), 0)
  await go('system/roles')
  assert(!p.url().includes('/system/roles'))
  await role('主管')
  await go('approval?id=' + id)
  await at('[name=comment]').fill('已核对采购数量')
  await confirm('通过')
  assert.equal((await db()).v2.docs[0].approval, 'approved')
  assert.equal(await check(id, 'open'), baseline)
  await close()
  await role('仓管员')
  await go('purchase?id=' + id)
  await at('[name=received]').fill('60')
  await confirm('确认收货')
  assert.equal(await check(id, 'partial'), baseline + 60)
  assert.equal(await at('[name=received]').inputValue(), '40')
  await confirm('确认收货')
  assert.equal(await check(id, 'closed'), baseline + 100)
  await close()
  await p.reload()
  await wait(850)
  assert.equal(await check(id, 'closed'), baseline + 100)
  if (await at('.el-drawer:visible').count()) await close()
  await role('销售员')
  await go('orders')
  await click('创建订单')
  await at('[name=customer]').selectOption('C1')
  await at('select[name=item]').selectOption('P24')
  await at('[name=qty]').fill('3')
  await click('确认保存')
  const so = (await db()).orders[0].id
  await role('仓管员')
  await go('orders/' + so)
  await confirm('发货')
  assert.equal(await check(id,'closed'),baseline+97)
  const shipment=(await db()).logs.find(x=>x.source===so&&x.delta===-3)
  assert(shipment&&shipment.after===shipment.before-3)
  await role('销售员')
  await go('orders/' + so)
  await confirm('完成')
  assert.equal((await db()).orders[0].status, 'done')
  await role('管理员')
  const final=await db()
  assert.equal(await salesFen(),initialSales+final.orders[0].totalFen)
  await go('audit')
  await at('tbody tr').first().waitFor()
  assert((await db()).v2.audit.some((x) => x.source === id && x.action === 'purchase.receive'))
  assert.deepEqual(errors, [])
  console.log('V2 buyer → supervisor → warehouse 60+40 → sales → warehouse → sales → admin passed')
} catch (e) {
  console.log(p.url(), errors, (await at('body').innerText()).slice(-700))
  throw e
} finally {
  await b.close()
}

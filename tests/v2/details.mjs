import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:5192/',
  b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH }),
  p = await b.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message)).on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
p.setDefaultTimeout(7000)
const at = (s) => p.locator(s),
  wait = (n) => p.waitForTimeout(n),
  db = () => p.evaluate(() => JSON.parse(localStorage['nova.db.v1'])),
  click = async (t) => {
    await p.getByText(t, { exact: true }).last().click()
    await wait(400)
  }
const go = async (path) => {
  await p.goto(base + '#/' + path)
  await wait(540)
}
const role = async (name) => {
  await at('.profile').click()
  await at('.el-dropdown-menu__item:visible').filter({ hasText: name }).click()
  await wait(550)
}
const close = async () => {
  await at('.el-drawer:visible .el-drawer__close-btn').click()
  await wait(450)
}
async function confirm(t) {
  await click(t)
  await at('.el-message-box .el-button--primary').click()
  await wait(500)
}
try {
  await p.goto(base)
  await click('立即体验系统')
  await at('canvas').first().waitFor()
  await go('products')
  await at('.filters input').first().fill('NV-1002')
  await click('查询')
  await go('inventory')
  await at('.vstrip').getByText('商品管理').click()
  await wait(400)
  assert.equal(await at('.filters input').first().inputValue(), 'NV-1002')
  await at('.vstrip .chosen button').first().click({ button: 'right' })
  await click('刷新页签')
  assert.equal(await at('.filters input').first().inputValue(), 'NV-1002')
  await at('.vstrip .chosen button').first().click({ button: 'right' })
  await click('关闭其他')
  assert.equal(await at('.vstrip>div').count(), 2)
  await click('新增商品')
  await at('[name=name]').fill('组合测试')
  await at('[name=sku]').fill('MULTI')
  await at('[name=price]').fill('90')
  await at('.fields summary').click()
  await at('.fields details input').first().check()
  await click('确认保存')
  assert.equal((await db()).products.filter((p) => p.sku.startsWith('MULTI-')).length, 3)
  console.log('Tab state, context menu and variants passed')
  const test = async (kind, n, source = '') => {
    await go(kind + '?new=1' + (source ? '&source=' + source : ''))
    if (kind === 'transfer') await at('[name=to]').selectOption('GZ')
    await at('[name=sku]').selectOption('P24')
    await at('[name=units]').fill(String(n))
    await at('[name=note]').fill('抽检')
    await click('保存草稿')
    const d = (await db()).v2.docs[0]
    assert.equal(d.kind, kind)
    await click('提交审批')
    await close()
    await role('主管')
    await go('approval?id=' + d.id)
    await confirm('通过')
    await close()
    await role('仓管员')
    await go(kind + '?id=' + d.id)
    await confirm('确认执行')
    await close()
    const result = await db()
    assert.equal(result.v2.docs[0].state, 'closed')
    await role('管理员')
    console.log(kind, d.id, result.products.find((x) => x.id === 'P24').bins)
    return result.products.find((x) => x.id === 'P24')
  }
  await go('salesReport')
  await at('.vbar select').nth(2).selectOption('P24')
  await wait(300)
  const money = (x) => Math.round(Number(x.replace(/[^\d.-]/g, '')) * 100)
  const prior = (await at('.vstat strong').allTextContents()).map(money)
  const initial = (await db()).products.find((x) => x.id === 'P24')
  const after = await test('transfer', 10)
  assert.equal(after.stock, initial.stock)
  assert.equal(after.bins.GZ, 10)
  const counted = await test('counting', 95)
  assert.equal(counted.bins.SZ, 95)
  await go('orders')
  await click('创建订单')
  await at('[name=customer]').selectOption('C1')
  await at('[name=item]').selectOption('P24')
  await at('[name=qty]').fill('10')
  await click('确认保存')
  const order = (await db()).orders[0]
  await go('orders/' + order.id)
  await confirm('发货')
  await confirm('完成')
  const ret = await test('refund', 3, order.id)
  assert.equal(ret.bins.SZ, 88)
  await go('salesReport')
  await at('.vbar select').nth(2).selectOption('P24')
  await wait(300)
  const cards = await at('.vstat strong').allTextContents()
  assert.equal(money(cards[3]) - prior[3], 7 * initial.priceFen)
  assert.equal(money(cards[1]) - prior[1], 10 * initial.priceFen)
  assert.equal(money(cards[2]) - prior[2], 3 * initial.priceFen)
  await go('inbox')
  await at('main .title').getByText('全部已读', { exact: true }).click()
  await wait(500)
  assert(!(await db()).v2.messages.some((m) => m.actor === 'admin' && !m.read))
  await go('customers/C1')
  await at('main details summary').click()
  await at('details select').first().selectOption({ index: 0 })
  await at('details input').first().fill('样品确认')
  await click('添加跟进')
  assert.equal((await db()).v2.follow[0].note, '样品确认')
  assert.deepEqual(errors, [])
  console.log('Sales returns, net sales, inbox and follow-up passed')
} catch (e) {
  console.log(p.url(), errors, (await at('body').innerText()).slice(-550))
  throw e
} finally {
  await b.close()
}

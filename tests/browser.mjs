import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const output = process.env.SCREENSHOT_DIR || '.temp/v21-browser'
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH,
})
const p = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
})
p.setDefaultTimeout(5000)
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text())
  }
})
const base = process.env.BASE || 'http://127.0.0.1:5173/'
const at = (s) => p.locator(s),
  tx = (t) => p.getByText(t, { exact: true }).last(),
  click = async (t) => tx(t).click(),
  wait = (ms) => p.waitForTimeout(ms),
  shot = async (name) => {
    await wait(950)
    await at('.el-message').first().waitFor({ state: 'hidden' })
    await p.screenshot({ path: output + '/' + name + '.png', fullPage: true })
  }
mkdirSync(output, { recursive: true })
try {
  await p.goto(base)
  await tx('立即体验系统').waitFor({ timeout: 30000 })
  await shot('01-login')
  await click('登录')
  await tx('用户名或密码错误，请重新输入').waitFor()
  await click('立即体验系统')
  await at('canvas').first().waitFor({ timeout: 15000 })
  await at('nav').getByText('数据概览',{exact:true}).click()
  await at('.dash').waitFor()
  await shot('02-dashboard')
  await click('近 7 天')
  await at('.is-active').getByText('近 7 天').waitFor()
  await p.reload()
  await at('canvas').first().waitFor()
  await click('EN')
  await p.getByText('Revenue trend').waitFor()
  await click('中文')
  await at('header [aria-label=切换主题]').click()
  await shot('07-dark')
  await at('header [aria-label=切换主题]').click()
  for (const width of [768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 1000 })
    await wait(400)
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await at('.profile').click()
  await click('退出登录')
  await tx('立即体验系统').waitFor()
  await click('立即体验系统')
  const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('nova.db.v1')))
  const nav = async (name) => {
    await at('nav').getByText(name, { exact: true }).click()
    await at('main h1').filter({ hasText: name }).waitFor()
  }
  const field = (n, v) =>
    at('[name="' + n + '"]:visible')
      .last()
      .fill(String(v))
  const save = async () => {
    await click('确认保存')
    await at('.fields:visible').waitFor({ state: 'hidden' })
    await wait(400)
  }
  const confirm = async () => {
    await at('.el-message-box .el-button--primary').click()
    await wait(550)
  }
  const search = async (q) => {
    await at('.filters input').first().fill(q)
    await click('查询')
    await wait(300)
  }
  const row = (txt) => at('tbody tr').filter({ hasText: txt }).first()
  const sale = async () => Number((await at('.metric b').first().innerText()).replace(/[^0-9.]/g, ''))
  await nav('数据概览')
  const before = await sale()
  await nav('商品管理')
  await shot('03-products')
  await at('.btn-next').click()
  await wait(300)
  assert.equal(await at('.number.is-active').innerText(), '2')
  await search('不存在zzz')
  await at('.el-empty').waitFor()
  await click('重置')
  await click('新增商品')
  await field('name', '商品 A')
  await field('sku', 'CASE-A')
  await field('price', 80)
  await field('stock', 12)
  await field('threshold', 5)
  await save()
  const a = (await db()).products[0]
  assert.equal(a.stock, 12)
  await search('CASE-A')
  assert.equal(await at('tbody tr').count(), 1)
  const exportCheck = async (count) => {
    const dl = p.waitForEvent('download', { timeout: 15000 })
    await click('导出 Excel')
    const { readSheet } = await import('read-excel-file/node')
    const data = await readSheet(await (await dl).path())
    assert.equal(data.length, count + 1)
    if (count === 1) {
      assert.equal(data[1][0], 'CASE-A')
      assert.equal(data[1][3], 80)
    } else {
      assert.equal(typeof data[1][2], 'number')
      const orders = (await db()).orders
      assert(orders.some((o) => o.lines.length > 1))
      for (const [i, o] of orders.entries())
        assert.equal(
          data[i + 1][6],
          o.lines.reduce((n, l) => n + l.qty, 0),
        )
    }
  }
  await exportCheck(1)
  await nav('库存管理')
  await shot('04-inventory')
  await row('CASE-A').getByText('入库').click()
  await field('qty', 3)
  await field('reason', '补货')
  await save()
  assert.equal((await db()).products[0].stock, 15)
  await nav('订单管理')
  await shot('05-orders')
  await exportCheck(320)
  await click('创建订单')
  await at('select[name=customer]').selectOption('C1')
  await at('select[name=item]').selectOption(a.id)
  await field('qty', 10)
  await save()
  const order = (await db()).orders[0]
  assert.equal(order.totalFen, 80000)
  assert.equal((await db()).products[0].stock, 15)
  await row(order.id).getByText('发货', { exact: true }).click()
  await confirm()
  assert.equal((await db()).products[0].stock, 5)
  await row(order.id).getByText('完成', { exact: true }).click()
  await confirm()
  await nav('数据概览')
  assert.equal(await sale(), before + 800)
  await p.reload()
  await at('canvas').first().waitFor()
  assert.equal((await db()).products[0].stock, 5)
  assert.equal((await db()).logs[0].after, 5)
  await nav('库存管理')
  await row('CASE-A').getByText('库存预警').waitFor()
  await row('CASE-A').getByText('变动记录').click()
  await at('tbody').getByText(order.id).waitFor()
  assert.equal(await at('tbody tr').count(), 3)
  await nav('客户管理')
  await click('星屿科技')
  await tx(order.id).waitFor()
  await click(order.id)
  await tx('¥800.00').waitFor()
  console.log('PRD A case +800, reload, linked orders, exports, filters and paging passed')
  const switchTo = async (label) => {
    await at('.profile').click()
    await at('.el-dropdown-menu__item:visible').filter({ hasText: label }).click()
    await wait(500)
  }
  const direct = async (path) => {
    await p.goto(base + '#' + path)
    await wait(450)
  }
  await nav('角色权限')
  await shot('06-roles')
  await click('+ 新增角色')
  await field('roleName', '只读产品')
  await at('.tree').filter({ hasText: '商品管理' }).locator('input').first().check()
  await click('保存权限')
  await wait(500)
  const role = (await db()).roles.at(-1)
  assert.deepEqual(role.permissions, ['products', 'settings'])
  await nav('用户管理')
  await p.getByText('新增用户').click()
  await field('name', '小齐')
  await at('select[name=role]').selectOption(role.id)
  await save()
  await switchTo('小齐')
  await tx('商品信息').waitFor()
  assert.equal(await tx('新增商品').count(), 0)
  await direct('/orders')
  assert(p.url().includes('/products'))
  await switchTo('销售员')
  await direct('/system/roles')
  assert(p.url().includes('/dashboard'))
  await nav('订单管理')
  assert(await tx('创建订单').isVisible())
  assert.equal(await tx('发货').count(), 0)
  await switchTo('仓管员')
  assert.equal(await tx('创建订单').count(), 0)
  assert((await tx('发货').count()) > 0)
  await direct('/customers/C1')
  assert(p.url().includes('/inventory'))
  await p.reload()
  await tx('库存查询').waitFor()
  assert((await tx('入库').count()) > 0)
  await switchTo('管理员')
  await nav('系统设置')
  await field('nickname', '测试员')
  await click('保存资料')
  await wait(400)
  await click('青绿')
  await p.reload()
  await at('.profile').filter({ hasText: '测试员' }).waitFor()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('nova.prefs.v1')).brand), 1)
  await click('重置体验数据')
  await confirm()
  await tx('立即体验系统').waitFor()
  assert.equal((await db()).products.length, 150)
  assert.equal((await db()).users.length, 21)
  assert.deepEqual((await db()).users.slice(0,3).map(u=>u.id),['admin','sales','warehouse'])
  console.log('Admin, sales, warehouse, custom user, denied direct links, preferences and reset passed')
  assert.deepEqual(errors, [])
  console.log('Dashboard, login, reload, locale, theme, widths, logout passed')
} catch (e) {
  console.error(p.url(), (await at('body').innerText()).slice(-350))
  throw e
} finally {
  await browser.close()
}

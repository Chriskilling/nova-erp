import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync(process.env.SCREENSHOT_DIR || '.temp', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
const p = await browser.newPage({ viewport: { width: 1440, height: 940 } })
p.setDefaultTimeout(6000)
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.stack)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.log(m.text())
  }
})
const base = process.env.BASE || 'http://127.0.0.1:5173/'
const at = (s) => p.locator(s),
  tx = (t) => p.getByText(t, { exact: true }).last(),
  click = async (t) => tx(t).click(),
  wait = (ms) => p.waitForTimeout(ms)
const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('nova.db.v1')))
const direct = async (path) => {
  await p.goto(base + '#/' + path)
  await wait(400)
}
const fill = (name, v) => at('[name=' + name + ']:visible').fill(String(v))
const confirm = async () => {
  await at('.el-message-box .el-button--primary').click()
  await wait(550)
}
const save = async () => {
  await click('确认保存')
  await at('.fields:visible').waitFor({ state: 'hidden' })
  await wait(400)
}
const row = (t) => at('tbody tr').filter({ hasText: t }).first()
const submit = async (q) => {
  await at('.filters input').first().fill(q)
  await click('查询')
  await wait(300)
}
try {
  await p.goto(base)
  await tx('立即体验系统').waitFor({ timeout: 25000 })
  await at('input').first().fill('admin')
  await at('input').last().fill('nova2026')
  await click('登录')
  await at('canvas').first().waitFor()
  await direct('customers')
  await click('新增客户')
  await fill('name', '蓝桥')
  await fill('email', 'bad')
  await click('确认保存')
  await tx('请检查必填项与输入格式').waitFor()
  await fill('email', 'sample@example.com')
  await p.evaluate(() => {
    const store = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'nova.db.v1') {
        Storage.prototype.setItem = store
        throw new DOMException('Full', 'QuotaExceededError')
      }
      return store.call(this, k, v)
    }
  })
  await click('确认保存')
  await tx('保存失败，请检查浏览器存储空间后重试').waitFor()
  assert.equal((await db()).customers.length, 80)
  assert.equal(await at('[name=name]').inputValue(), '蓝桥')
  await save()
  await submit('蓝桥')
  assert.equal(await at('tbody tr').count(), 1)
  await click('编辑')
  await fill('name', '蓝桥贸易')
  await save()
  await row('蓝桥贸易').waitFor()
  await click('删除')
  await confirm()
  assert.equal((await db()).customers.length, 80)
  await direct('products')
  for (const sku of ['TMP1', 'TMP2']) {
    await click('新增商品')
    await fill('name', sku)
    await fill('sku', sku)
    await fill('price', 10)
    await save()
  }
  await submit('TMP')
  await row('TMP1').getByText('编辑').click()
  await fill('price', 22)
  await save()
  assert.equal((await db()).products.find((p) => p.sku === 'TMP1').priceFen, 2200)
  await at('[aria-label=all]').check()
  await click('删除 (2)')
  await confirm()
  assert.equal((await db()).products.length, 150)
  await direct('inventory')
  await row('NV-1001').getByText('出库').click()
  await fill('qty', 1)
  await fill('reason', '损耗')
  await click('确认保存')
  await tx('库存不足或商品已下架').waitFor()
  const discard = p.waitForEvent('dialog')
  p.once('dialog', (dialog) => dialog.accept())
  await click('返回')
  assert.match((await discard).message(), /未保存/)
  await wait(400)
  await row('NV-1002').getByText('出库').click()
  await fill('qty', 1)
  await fill('reason', '损耗')
  await save()
  assert.equal((await db()).logs[0].delta, -1)
  await direct('orders')
  await at('[aria-label=status]').selectOption('pending')
  await click('查询')
  await wait(350)
  assert.equal(await at('tbody tr').count(), 14)
  await at('tbody tr').first().locator('.more-order').click()
  await at('.el-dropdown-menu__item:visible').filter({hasText:'取消订单'}).click()
  await confirm()
  assert.equal((await db()).orders[0].status, 'cancelled')
  assert.equal(await at('tbody tr').count(), 13)
  await p.keyboard.press('Control+k')
  await at('.el-dialog input:visible').fill('NV-1001')
  await at('.hit:visible').first().click()
  await row('NV-1001').waitFor()
  await at('[aria-label=通知]').click()
  await at('.hit:visible').filter({ hasText: '库存预警' }).click()
  await wait(350)
  assert.equal(await at('tbody tr').count(), 6)
  console.log(
    'Failure retry, products, customers, batch, stock, cancellation, search and notifications passed',
  )
  await p.reload()
  await tx('库存查询').waitFor()
  await click('EN')
  await at('[aria-label=Theme]').click()
  for (const width of [768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 940 })
    for (const path of [
      'dashboard',
      'products',
      'inventory',
      'inventory/logs',
      'orders',
      'customers',
      'system/roles',
      'system/users',
      'settings',
    ]) {
      await direct(path)
      await at('main h1').waitFor()
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
        path + ' page overflow at ' + width,
      )
      assert((await at('main .panel').count()) > 0, path)
      if (width !== 1440 && ['dashboard', 'system/roles', 'orders'].includes(path))
        await p.screenshot({
          path: (process.env.SCREENSHOT_DIR || '.temp') + '/' + width + path.replace('/', '') + '.png',
        })
      if (path === 'orders') {
        await click('New order')
        await at('.fields').waitFor()
        await wait(320)
        assert(await at('.el-drawer').evaluate((e) => e.scrollWidth <= e.clientWidth))
        await click('Back')
        await wait(300)
      }
    }
  }
  console.log('All 9 views and order form: 768/1024/1440, English + dark passed')
  await click('中文')
  await p.evaluate(() => localStorage.setItem('nova.db.v1', '{broken'))
  await p.reload()
  await click('重试')
  await wait(300)
  assert.equal(await p.evaluate(() => localStorage.getItem('nova.db.v1')), '{broken')
  await click('重置体验数据')
  await confirm()
  await tx('立即体验系统').waitFor()
  assert.equal((await db()).products.length, 150)
  assert.deepEqual(errors, [])
  console.log('Malformed storage and confirmed recovery passed')
} catch (e) {
  console.log(p.url(), (await at('body').innerText()).slice(-320))
  throw e
} finally {
  await browser.close()
}

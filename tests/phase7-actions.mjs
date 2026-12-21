import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:5177/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.setDefaultTimeout(6500)
const at = (s) => page.locator(s)
const text = (t) => page.getByText(t, { exact: true }).last()
const go = async (path) => {
  await page.goto(base + '#/' + path)
  await page.waitForTimeout(400)
}
const decide = async (accept, action) => {
  const dialog = page.waitForEvent('dialog')
  page.once('dialog', (d) => (accept ? d.accept() : d.dismiss()))
  await action()
  assert.match((await dialog).message(), /未保存/)
}
try {
  await page.goto(base)
  await text('立即体验系统').waitFor()
  await page.evaluate(() => {
    const old = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'nova.session.v1') {
        Storage.prototype.setItem = old
        throw Error('storage')
      }
      return old.call(this, k, v)
    }
  })
  await text('立即体验系统').click()
  await text('无法保存会话，请检查浏览器存储后重试').waitFor()
  assert(page.url().endsWith('/login'))
  await text('立即体验系统').click()
  await at('canvas').first().waitFor()
  await at('nav').getByText('数据概览',{exact:true}).click()
  await at('.dash').waitFor()
  assert.equal(await at('.stockrow').count(), 5)
  await page.getByText('显示 5 / 6').waitFor()
  const range = at('.dash h2 small').first()
  const prior = await range.innerText()
  await page.clock.setFixedTime(new Date(Date.now() + 86400000))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForFunction(
    (old) => document.querySelector('.dash h2 small')?.textContent !== old,
    prior,
  )
  assert.notEqual(await range.innerText(), prior)
  await at('a.rank').first().click()
  await at('.filters').waitFor()
  assert.equal(await at('tbody tr').count(), 1)
  await text('新增商品').click()
  await at('[name=name]').fill('not saved')
  await decide(false, () => text('返回').click())
  assert.equal(await at('[name=name]').inputValue(), 'not saved')
  await decide(true, () => page.keyboard.press('Escape'))
  await at('.fields').waitFor({ state: 'hidden' })
  await text('新增商品').click()
  assert.equal(await at('[name=name]').inputValue(), '')
  await text('返回').click()
  await go('system/roles')
  assert.match(await at('.roles .active').innerText(), /管理员/)
  await at('.roles .hit').filter({ hasText: '销售员' }).click()
  await at('.tree').first().locator('input').first().uncheck()
  await decide(false, () => at('nav').getByText('系统设置').click())
  assert(page.url().endsWith('/roles'))
  await decide(true, () => at('nav').getByText('系统设置').click())
  await at('[name=nickname]').fill('未保存')
  await decide(false, () => at('nav').getByText('用户管理').click())
  await decide(true, () => at('nav').getByText('用户管理').click())
  await at('.filters input').fill('周宁')
  assert.equal(await at('tbody tr').count(), 1)
  await at('tbody').getByText('禁用').click()
  await at('.el-message-box .el-button').first().click()
  assert.equal(await at('tbody .done').count(), 1)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('nova.db.v1'))
    d.roles.find((r) => r.id === 'sales').permissions = ['dashboard', 'settings']
    localStorage.setItem('nova.db.v1', JSON.stringify(d))
    localStorage.setItem('nova.session.v1', 'sales')
  })
  await page.reload()
  await page.getByText(/当前角色暂无/).waitFor()
  assert.equal(await at('.el-radio-group').count(), 0)
  await at('.profile').click()
  await text('退出登录').click()
  await page.reload()
  await text('立即体验系统').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Phase 7 session retry, KPI links, drafts, role selection, filters, disable cancellation, restricted home and logout passed',
  )
} catch (e) {
  console.error(page.url(), errors, (await at('body').innerText()).slice(-260))
  throw e
} finally {
  await browser.close()
}

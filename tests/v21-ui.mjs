import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://localhost:5291/',
  dir = 'docs/screenshots/v2.1/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH }),
  p = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
  errors = []
p.on('pageerror', (e) => errors.push(e.message))
  .on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  .on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
p.setDefaultTimeout(8000)
const at = (s) => p.locator(s),
  txt = (t) => p.getByText(t, { exact: true }).last(),
  click = (t) => txt(t).click(),
  wait = (ms = 450) => p.waitForTimeout(ms)
const db = () => p.evaluate(() => JSON.parse(localStorage['nova.db.v1']))
const go = async (path) => {
  await p.goto(base + '#/' + path)
  await wait()
  await at('main h1').first().waitFor()
}
const shot = async (name) => {
  await p.mouse.move(0, 0)
  await wait(710)
  await at('.el-message:visible').first().waitFor({ state: 'hidden' })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
  if (process.argv.includes('--shots')) {
    mkdirSync(dir, { recursive: true })
    await p.screenshot({ path: dir + name + '.png' })
  }
  console.log(name)
}
const profile = async (t) => {
  await at('.profile').click()
  await click(t)
  await wait()
}
const close = async () => {
  await p.keyboard.press('Escape')
  await wait()
}
try {
  await p.goto(base)
  await txt('选择体验角色').waitFor()
  await shot('01-login')
  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2048, 1016],
  ]) {
    await p.setViewportSize({ width, height })
    await click('选择体验角色')
    await wait(350)
    assert.equal(await at('.identities article').count(), 6)
    assert(await at('.identities').evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
    await close()
  }
  await p.setViewportSize({ width: 1440, height: 900 })
  await click('EN')
  await txt('Choose a role').waitFor()
  assert.match(await at('.notice').innerText(), /sandbox/)
  await click('中文')
  await click('选择体验角色')
  await shot('02-role-selection')
  await at('.identities article').filter({ hasText: '观察员' }).getByRole('button').click()
  await at('.profile').waitFor()
  assert.equal(await at('nav').getByText('销售订单').count(), 0)
  await p.reload()
  await at('.profile').filter({ hasText: '观察员' }).waitFor()
  await profile('退出登录')
  await at('.signin input').first().fill('admin')
  await at('.signin input').last().fill('invalid')
  await p.keyboard.press('Enter')
  await at('.signin [role=alert]').waitFor()
  await at('.signin input').last().fill('nova2026')
  await p.keyboard.press('Enter')
  await at('canvas').first().waitFor()
  await shot('03-workbench')
  const cards = await at('.vstat').evaluateAll((nodes) =>
    nodes.map((n) => [n.getAttribute('href'), Number(n.querySelector('strong').innerText)]),
  )
  assert.equal(cards.length, 7)
  for (const [href, count] of cards) {
    await at('.vstat[href="' + href + '"]').click()
    await wait(580)
    const n = href.includes('inbox')
      ? await at('main button.vline').count()
      : Number(await at('main h1 small').first().innerText())
    assert.equal(n, count, href)
    await go('home')
  }
  for (const [path, name] of [
    ['dashboard', '04-dashboard'],
    ['products', '05-products'],
    ['purchase', '07-purchase-order'],
    ['orders/SO-260918', '08-sales-order'],
    ['inventory', '09-inventory'],
    ['transfer', '10-transfer'],
    ['approval', '11-approval'],
    ['salesReport', '12-reports'],
    ['inbox', '13-notifications'],
    ['system/users', '14-users'],
    ['system/roles', '15-roles'],
    ['settings', '16-settings'],
  ]) {
    await go(path)
    assert.doesNotMatch(await at('main').innerText(), /演示用户|仅前端|Demo mode|Mock |模拟权限/)
    if (path === 'purchase') await at('tbody').getByText('查看详情').first().click()
    await shot(name)
    if (path === 'products') {
      await at('tbody .cell button').nth(2).click()
      await at('.el-drawer').waitFor()
      await shot('06-product-detail')
      await close()
    }
    if (path === 'purchase') await close()
  }
  const download = p.waitForEvent('download')
  await click('导出本地备份')
  const file = await (await download).path(),
    raw = readFileSync(file, 'utf8'),
    archive = JSON.parse(raw)
  assert(!/password|credential|token/i.test(raw))
  assert.equal(archive.payload.users[0].phone, undefined)
  const input = at('.data-tools input[type=file]')
  await input.setInputFiles(file)
  await txt('确认恢复').waitFor()
  await shot('17-data-backup')
  await close()
  await profile('关于系统')
  assert.match(await at('.about').innerText(), /无服务端认证/)
  await shot('18-about')
  await close()
  await go('home')
  await at('header [aria-label=切换主题]').click()
  await shot('19-dark-mode')
  await at('header [aria-label=切换主题]').click()
  await click('EN')
  await shot('20-english')
  for (const path of ['system/users', 'system/roles', 'products', 'orders', 'settings']) {
    await go(path)
    assert.doesNotMatch(
      await at('main').innerText(),
      /Demo users|Demo nickname|Simulated permissions|Demo phone|Mock data/i,
    )
  }
  await click('中文')
  await at('[name=nickname]').fill('叶岚')
  await click('保存资料')
  await wait()
  const updated = await db()
  assert.equal(updated.users[0].name, '叶岚')
  await input.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  })
  await p.getByText(/数据内容损坏/).waitFor()
  assert.equal((await db()).revision, updated.revision)
  await input.setInputFiles(file)
  await click('确认恢复')
  await at('.el-message-box .el-button--primary').click()
  await txt('选择体验角色').waitFor()
  const restored = await db()
  assert.equal(restored.users[0].name, archive.payload.users[0].name)
  assert.deepEqual(restored.orders, archive.payload.orders)
  assert.deepEqual(restored.logs, archive.payload.logs)
  await p.evaluate(() => {
    const d = JSON.parse(localStorage['nova.db.v1'])
    d.users[1].active = false
    localStorage['nova.db.v1'] = JSON.stringify(d)
    localStorage['nova.session.v1'] = 'sales'
  })
  await p.reload()
  await click('选择体验角色')
  assert.equal(await at('.identities article').count(), 5)
  assert.equal(await at('.identities article').filter({ hasText: '周宁' }).count(), 0)
  assert.deepEqual(errors, [])
  console.log('cards, locale, identities, backup, disabled session passed')
} catch (e) {
  console.log(p.url(), errors, (await at('body').innerText()).slice(-500))
  throw e
} finally {
  await browser.close()
}

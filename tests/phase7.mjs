import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:5177/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
const label = process.argv[2] || 'after'
const dir = process.env.SCREENSHOT_DIR || 'docs/screenshots/phase7/' + label
mkdirSync(dir, { recursive: true })
const errors = []
try {
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2048, 1016],
  ]) {
    const p = await browser.newPage({ viewport: { width, height } })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const shot = async (name) => p.screenshot({ path: dir + '/' + width + '-' + name + '.png' })
    await p.goto(base)
    await p.getByText('立即体验系统').waitFor()
    if (width === 1280) await shot('login')
    await p.getByText('立即体验系统').click()
    await p.locator('canvas').first().waitFor()
    for (const path of [
      'dashboard',
      'products',
      'inventory',
      'inventory/logs',
      'orders',
      'customers',
      'system/users',
      'system/roles',
      'settings',
      'customers/C1',
      'orders/SO-260918',
    ]) {
      await p.goto(base + '#/' + path)
      await p.mouse.move(2, 2)
      await p.waitForTimeout(path === 'dashboard' ? 1000 : 250)
      await p.locator('main h1').first().waitFor({ timeout: 5000 })
      const m = await p.evaluate(() => {
        const r = document.documentElement,
          t = document.querySelector('.business .scroll'),
          main = document.querySelector('main')
        return [
          r.scrollWidth - innerWidth,
          r.scrollHeight - innerHeight,
          main.clientWidth,
          t?.clientHeight,
          t?.scrollWidth - t?.clientWidth || 0,
        ]
      })
      if (m[0] || (m[1] && m[3]) || m[4] || path === 'products') console.log(width, path, m)
      if (label === 'after') {
        assert.equal(m[0], 0)
        if (m[3]) assert.equal(m[1], 0)
      }
      if (
        {
          1280: ['inventory', 'inventory/logs', 'orders'],
          1440: ['dashboard', 'system/roles', 'customers'],
          1920: ['settings', 'system/users'],
          2048: ['dashboard', 'products'],
        }[width].includes(path)
      )
        await shot(path.replace('/', '-'))
      if (path === 'orders' && width === 1280 && label === 'after') {
        await p.getByText('创建订单', { exact: true }).click()
        await p.waitForTimeout(450)
        await shot('drawer')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(350)
      }
      if (path === 'products' && width === 1440) {
        await p.getByText('新增商品', { exact: true }).click()
        await p.waitForTimeout(450)
        await shot('form')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(350)
      }
    }
    await p.locator('header .lang').click()
    await p.locator('header [aria-label=Theme]').click()
    for (const path of [
      'orders',
      'dashboard',
      'system/roles',
      'products',
      'customers',
      'inventory',
      'inventory/logs',
      'settings',
      'system/users',
    ]) {
      await p.goto(base + '#/' + path)
      await p.waitForTimeout(path === 'dashboard' ? 1000 : 220)
      await p.locator('main h1').waitFor({ timeout: 5000 })
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if ((width === 1280 && path === 'orders') || (width === 1920 && path === 'dashboard'))
        await shot(path + '-dark')
    }
    await p.close()
  }
  assert.deepEqual(errors, [])
  console.log('4 viewport checks passed')
} finally {
  await browser.close()
}

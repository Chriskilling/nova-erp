import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:5192/'
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH }),
  errors = []
const dir = process.env.SHOTS || 'portfolio/v2/screenshots'
mkdirSync(dir, { recursive: true })
mkdirSync('.temp/v2', { recursive: true })
const pages = [
  'home',
  'dashboard',
  'products',
  'product-info',
  'purchase',
  'purchase-detail',
  'receipts',
  'suppliers',
  'orders',
  'orders/SO-260918',
  'customers/C1',
  'inventory',
  'transfer',
  'counting',
  'approval',
  'timeline',
  'salesReport',
  'inbox',
  'system/users',
  'system/roles',
  'audit',
  'dark',
  'english',
  'english-purchase',
]
async function setup(w, h, scale) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale })
  p.on('pageerror', (e) => errors.push([p.url(), e.message])).on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push([p.url(), m.text().slice(0, 180)])
  })
  p.setDefaultTimeout(7500)
  const a = (s) => p.locator(s),
    wait = (n) => p.waitForTimeout(n),
    click = (t) => p.getByText(t, { exact: true }).last().click()
  await p.goto(base)
  await click('立即体验系统')
  await a('canvas').first().waitFor()
  async function go(path) {
    await p.goto(base + '#/' + path)
    await wait(320)
    await a('main h1').first().waitFor()
  }
  async function inspect() {
    const issues = await p.evaluate(() => {
      const list = [],
        vw = innerWidth
      const active = document.querySelector('.vstrip .chosen')?.getBoundingClientRect()
      const menu = document.querySelector('.vstrip .more')?.getBoundingClientRect()
      if (active && menu && active.right > menu.left + 1) list.push('active tab covered')
      if (document.documentElement.scrollWidth > vw + 1) list.push('horizontal overflow')
      if (!document.querySelector('main .panel,main .roles')) list.push('empty')
      for (const n of document.querySelectorAll(
        'main canvas,.el-drawer__footer,.el-dialog__footer,main .pager,main .title button,main .vbar button,main .tablebar8',
      )) {
        const r = n.getBoundingClientRect()
        if (!r.width) continue
        if (r.left < -1 || r.right > vw + 1) list.push(n.className + ' ' + r.right)
        if (n.tagName === 'CANVAS' && (r.height < 60 || r.width < 130)) list.push('chart')
        if (n.closest('.el-drawer__footer') && r.bottom > innerHeight + 2) list.push('footer')
      }
      for (const n of document.querySelectorAll('main .scroll'))
        if (
          n.scrollWidth > n.clientWidth + 2 &&
          !['auto', 'scroll'].includes(getComputedStyle(n).overflowX)
        )
          list.push('blocked scroll')
      return list
    })
    if (issues.length) errors.push([p.url(), w, issues])
  }
  return { p, a, wait, click, go, inspect }
}
try {
  if (process.argv.includes('--shots')) {
    const { p, a, go, click, wait, inspect } = await setup(1440, 900, 2)
    for (const [i, path] of pages.entries()) {
      if ([3, 5, 15].includes(i)) {
        if (i === 3) await a('tbody .cell button').nth(2).click()
        else await a('tbody').getByText('查看详情').first().click()
        await a('.el-drawer').waitFor()
      } else if (i === 21) {
        await go('home')
        await a('header [aria-label=切换主题]').click()
      } else if (i === 22) {
        await a('header [aria-label=切换主题]').click()
        await click('EN')
      } else {
        await go(i === 23 ? 'purchase' : i === 11 ? 'inventory?wh=GZ' : path)
        if (i === 17) await a('main .vline').first().click()
      }
      if ([6, 11, 16, 20].includes(i)) {
        await a('.vstrip .more').click()
        await a('.vcontext').getByText('关闭其他', { exact: true }).click()
      }
      await p.mouse.move(1, 1)
      await wait(900)
      await a('.el-message:visible').first().waitFor({ state: 'hidden' })
      await inspect()
      await p.screenshot({
        path: dir + '/' + String(i + 1).padStart(2, '0') + '-' + path.replace('/', '-') + '.png',
      })
      if ([3, 5, 15].includes(i)) {
        await a('.el-drawer__close-btn').click()
        await wait(340)
      }
      console.log(i + 1, path)
    }
    await p.close()
  } else {
    for (const [width, height] of [
      [768, 1024],
      [1024, 768],
      [1280, 720],
      [1440, 900],
      [1920, 1080],
      [2048, 1016],
    ]) {
      const { p, a, go, click, wait, inspect } = await setup(width, height, 1)
      for (const mode of ['zh-light', 'zh-dark', 'en-dark', 'en-light']) {
        if (mode === 'en-dark') await click('EN')
        else if (mode !== 'zh-light')
          await a('header [aria-label=切换主题],header [aria-label=Theme]').first().click()
        for (const path of [
          'home',
          'products',
          'orders',
          'purchase',
          'inventory',
          'approval',
          'salesReport',
          'system/users',
        ]) {
          await go(path)
          await inspect()
          if (path === 'purchase') {
            await a('tbody .vbtn').first().click()
            await wait(420)
            await inspect()
            if (mode === 'en-dark' || mode === 'zh-light')
              await p.screenshot({ path: '.temp/v2/view' + width + mode + '.png' })
            await a('.el-drawer__close-btn').click()
            await wait(310)
          }
        }
        console.log(width, mode, errors.length)
      }
      await p.close()
    }
  }
  assert.deepEqual(errors, [])
} finally {
  console.log(JSON.stringify(errors.slice(0, 10)))
  await b.close()
}

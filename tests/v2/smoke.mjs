import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.temp/v2', { recursive: true })
const errors = []
const base = process.env.BASE || 'http://127.0.0.1:5192/'
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
p.on('pageerror', (e) => errors.push(e.message)).on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 160))
})
p.setDefaultTimeout(7000)
try {
  await p.goto(base)
  await p.getByText('立即体验系统').click()
  for (const path of [
    ...'home dashboard products categories brands specs purchase receipts back suppliers orders dispatch refund customers inventory inventory/logs warehouses transfer counting approval inbox bulletins salesReport buyReport stockReport analysis system/users system/roles departments jobs navigation dictionary audit sessions settings'.split(
      ' ',
    ),
  ]) {
    await p.goto(base + '#/' + path)
    await p.waitForTimeout(750)
    assert.equal(new URL(p.url()).hash.split('?')[0], '#/' + path)
    console.log(path, await p.locator('main h1').first().innerText())
    await p.screenshot({ path: '.temp/v2/' + path.replace('/', '-') + '.png' })
  }
  await p.goto(base + '#/home')
  await p.waitForTimeout(650)
  const before = await p.evaluate(() => {
    window.scrollTo(0, 220)
    return scrollY
  })
  assert(before > 0)
  await p.goto(base + '#/products')
  await p.waitForTimeout(420)
  await p.goto(base + '#/home')
  await p.waitForTimeout(500)
  assert.equal(await p.evaluate(() => scrollY), before)
  console.log('Tab scroll restored', before)
  console.log(
    await p.evaluate(() => {
      const k = 'nova.db.v1',
        raw = localStorage[k],
        t = performance.now()
      for (let i = 0; i < 10; i++) JSON.parse(localStorage.getItem(k))
      const a = performance.now(),
        d = JSON.parse(raw)
      for (let i = 0; i < 10; i++) localStorage.setItem(k, JSON.stringify({ ...d, measurement: i }))
      localStorage.setItem(k, raw)
      return [raw.length, (a - t) / 10, (performance.now() - a) / 10]
    }),
  )
  await p.goto(base + '#/brands')
  await p.locator('main .title .el-button').click()
  await p.locator('.el-dialog .el-button--primary').click()
  await p.locator('.el-message--error').waitFor()
  await p.locator('.el-dialog__close').click()
  await p.goto(base + '#/audit')
  await p.getByText('失败 · 本次会话', { exact: true }).first().waitFor()
  console.log('Rejected command in activity log')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}

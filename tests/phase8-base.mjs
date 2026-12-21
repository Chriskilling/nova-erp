import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
export const base = process.env.BASE || 'http://127.0.0.1:5188/'
export const dir = (process.env.SCREENSHOT_DIR || '.temp/v2/phase8')+'/'
mkdirSync('.temp/phase8', { recursive: true })
mkdirSync(dir, { recursive: true })
export async function scenario(run, width = 1440, height = 900) {
  const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
  const p = await browser.newPage({ viewport: { width, height }, acceptDownloads: true })
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.log(m.text())
      errors.push(m.text())
    }
  })
  p.setDefaultTimeout(10000)
  const at = (x) => p.locator(x),
    txt = (x) => p.getByText(x, { exact: true }).last(),
    click = (x) => txt(x).click(),
    wait = (ms) => p.waitForTimeout(ms)
  const shot = async (n) => {
    await p.mouse.move(1, 1)
    await wait(450)
    await at('.el-message').first().waitFor({ state: 'hidden' })
    await p.screenshot({ path: dir + n + '.png' })
  }
  const go = async (path) => {
    await p.goto(base + '#/' + path)
    await wait(420)
    await at('main h1').waitFor()
  }
  const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('nova.db.v1')))
  try {
    await p.goto(base)
    await click('立即体验系统')
    await at('canvas').first().waitFor()
    await run({ p, at, txt, click, wait, shot, go, db })
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log(p.url(), (await at('body').innerText()).slice(-460))
    throw e
  } finally {
    await browser.close()
  }
}

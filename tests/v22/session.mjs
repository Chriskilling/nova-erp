import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
export const base = process.env.BASE || 'http://127.0.0.1:5323/'
export const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  executablePath: process.env.BROWSER_PATH,
})
export const errors = []
export async function page(width = 1440, height = 900) {
  const p = await browser.newPage({ viewport: { width, height } })
  p.setDefaultTimeout(10000)
  p.on('pageerror', (e) => errors.push(e.message))
    .on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    .on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    .on('requestfailed', (r) => {
      if (r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(r.url())
    })
  return p
}
export async function fit(p, label) {
  assert(
    await p.evaluate(
      () =>
        document.body.innerText.trim().length > 20 &&
        document.documentElement.scrollWidth <= innerWidth,
    ),
    label,
  )
}

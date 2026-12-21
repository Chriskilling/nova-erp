import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
try {
  const page = await browser.newPage()
  const errors = []
  page
    .on('pageerror', (e) => errors.push(e.message))
    .on('console', (m) => {
      if (m.type() === 'error') errors.push([m.location().url, m.text()])
    })
    .on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
  await page.goto('http://127.0.0.1:4290/v2/index.html')
  await page.getByText('English', { exact: true }).click({ timeout: 3000 })
  assert.equal(await page.locator('main button').count(), 24)
  await page.locator('main button').first().click()
  await page.keyboard.press('ArrowLeft')
  assert.match(await page.locator('strong').innerText(), /24 \/ 24/)
  await page.keyboard.press('Escape')
  await page.locator('main img').evaluateAll((ns) =>
    Promise.all(
      ns.map(async (n) => {
        n.loading = 'eager'
        await n.decode()
        if (n.naturalWidth !== 2880 || n.naturalHeight !== 1800) throw Error(n.src)
      }),
    ),
  )
  assert.deepEqual(errors, [])
  console.log('24 x 2880x1800, bilingual gallery verified')
} finally {
  await browser.close()
}

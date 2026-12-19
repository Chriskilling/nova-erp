import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const match = path.match(/^\/nova\/(assets\/[\w.-]+|nova\.svg|index\.html)?$/)
  if (!match) {
    res.writeHead(404).end()
    return
  }
  const file = match[1] || 'index.html'
  try {
    const data = await readFile('dist/' + file)
    res.setHeader(
      'Content-Type',
      {
        js: 'text/javascript',
        css: 'text/css',
        html: 'text/html',
        svg: 'image/svg+xml',
      }[file.split('.').pop()],
    )
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
})
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  for (const root of [
    'http://127.0.0.1:' + server.address().port + '/nova/',
    process.env.DEV || 'http://127.0.0.1:5173/',
  ]) {
    await page.goto(root)
    await page.getByText('一键体验演示账号').click()
    await page.locator('canvas').first().waitFor()
    await page.goto(root + '#/orders/SO-260918')
    await page.getByText('NV-1001').waitFor()
    await page.reload()
    await page.getByText('NV-1001').waitFor()
    console.log('Deep link reload passed', root)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}

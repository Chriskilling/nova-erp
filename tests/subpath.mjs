import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const match = path.match(
    /^\/nova(?:-erp)?\/(showcase\/[\w-]+\.webp|assets\/[\w.-]+|nova\.svg|index\.html)?$/,
  )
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
        webp: 'image/webp',
        ttf: 'font/ttf',
      }[file.split('.').pop()],
    )
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  executablePath: process.env.BROWSER_PATH,
})
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('requestfailed', (r) => errors.push([r.url(), r.failure()?.errorText]))
  for (const root of [
    'http://127.0.0.1:' + server.address().port + '/nova/',
    'http://127.0.0.1:' + server.address().port + '/nova-erp/',
    process.env.DEV || process.env.BASE || 'http://localhost:5291/',
  ]) {
    await page.goto(root + '#/showcase?lang=en')
    await page.waitForLoadState('networkidle')
    await page.reload()
    await page.locator('.intro22 img').evaluate((img) => img.decode())
    await page.locator('.intro22 .preview22').click()
    await page.locator('dialog img').evaluate((img) => img.decode())
    await page.keyboard.press('Escape')
    await page.waitForLoadState('networkidle')
    // Test a cold visit independently from hash transitions covered by test:v22.
    await page.goto('about:blank')
    await page.goto(root + '#/login?lang=zh')
    await page.locator('.signin').waitFor()
    await page.waitForLoadState('networkidle')
    await page.getByText('立即体验系统').click()
    await page.locator('canvas').first().waitFor()
    await page.goto(root + '#/orders/SO-260918')
    await page.getByText('NV-1001').waitFor()
    await page.waitForLoadState('networkidle')
    await page.reload()
    await page.getByText('NV-1001').waitFor()
    await page.getByText('打印预览', { exact: true }).click()
    await page.locator('.papers8 svg').first().waitFor()
    const download = async (text) => {
      const [item] = await Promise.all([
        page.waitForEvent('download'),
        page.getByText(text, { exact: true }).click(),
      ])
      assert.equal(await item.failure(), null)
      assert((await readFile(await item.path())).length > 1000)
    }
    await download('导出 PDF')
    await page.locator('.paper8 .el-dialog__headerbtn').click()
    await page.goto(root + '#/products')
    await download('导出 Excel')
    await page.getByText('批量导入', { exact: true }).click()
    await download('下载模板')
    assert(
      await page.evaluate(() =>
        Array.from(document.images).some((i) => i.src.endsWith('nova.svg') && i.naturalWidth > 0),
      ),
    )
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => localStorage.removeItem('nova.session.v1'))
    console.log('Deep link, PDF, font, Excel, image passed', root)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}

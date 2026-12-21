import { preview } from 'vite'
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { gzipSync } from 'node:zlib'
const b = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  executablePath: process.env.BROWSER_PATH,
})
const root = process.env.ROOT || '.'
const s = await preview({ root, configFile: false, preview: { host: '127.0.0.1', port: 0 } })
const url = s.httpServer.address()
const base = 'http://127.0.0.1:' + url.port + '/'
const dist = root + '/dist'
const files = fs
  .readdirSync(dist, { recursive: true })
  .map((x) => dist + '/' + x)
  .filter((x) => fs.statSync(x).isFile())
  .map((x) => fs.readFileSync(x))
console.log(
  'bytes/gzip',
  files.reduce((a, v) => a + v.length, 0),
  files.reduce((a, v) => a + gzipSync(v).length, 0),
)
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  let count = 0
  async function report(name) {
    await p.waitForTimeout(600)
    const all = await p.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((x) => [x.name.split('/').at(-1), x.decodedBodySize]),
    )
    const added = all.slice(count)
    count = all.length
    console.log(
      name,
      added.length,
      added.reduce((n, v) => n + v[1], 0),
      added.map((v) => v[0]).join(' '),
    )
  }
  await p.goto(base + '#/login')
  await p.locator('.signin form').waitFor()
  await report('login')
  await p.screenshot({ path: root + '/.temp/measure-login.png' })
  await p.locator('.direct').click()
  await p.locator('canvas').first().waitFor()
  await report('home')
  for (const path of ['home', 'products', 'inventory', 'orders', 'orders/SO-260918']) {
    await p.goto(base + '#/' + path)
    await p.waitForTimeout(650)
    await p.screenshot({ path: root + '/.temp/measure-' + path.replace('/', '-') + '.png' })
  }
  if (process.env.ROOT)
    fs.writeFileSync('.temp/old21.json', await p.evaluate(() => localStorage['nova.db.v1']))
  await p.locator('main').getByText('打印预览', { exact: true }).click()
  await p.locator('.papers8 svg').first().waitFor()
  await report('pages and preview')
  await Promise.all([p.waitForEvent('download'), p.getByText('导出 PDF', { exact: true }).click()])
  await report('pdf')
  if (!process.env.ROOT) {
    const page = await b.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(base + '#/showcase')
    await page.waitForTimeout(1200)
    console.log(
      'showcase',
      await page.evaluate(() => {
        const r = performance.getEntriesByType('resource')
        return [
          r.length,
          r.reduce((n, e) => n + e.decodedBodySize, 0),
          r.map((e) => e.name.split('/').at(-1)),
        ]
      }),
    )
  }
} finally {
  await b.close()
  await s.close()
}

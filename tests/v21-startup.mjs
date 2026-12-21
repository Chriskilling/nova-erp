import { expand } from './stress.mjs'
// Optional comparison with a locally built V2 checkout. Runs only in temporary Chrome contexts.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
const median = (values) => Math.round(values.sort((a, b) => a - b)[Math.floor(values.length / 2)])
let previous
try {
  for (const root of [process.env.BASELINE, '.'].filter(Boolean)) {
    const server = await preview({
      root,
      configFile: false,
      preview: { host: '127.0.0.1', port: 0 },
    })
    try {
      const address = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
      const cold = [],
        warm = [],
        large = []
      const old = root !== '.'
      for (let i = 0; i < 5; i++) {
        const p = await browser.newPage()
        const t = performance.now()
        await p.goto(address)
        await p.locator('.signin form').waitFor()
        cold.push(performance.now() - t)
        if (!old && previous) {
          await p.evaluate((raw) => localStorage.setItem('nova.db.v1', raw), previous)
          await p.reload()
          await p.locator('.signin form').waitFor()
          assert.equal(await p.evaluate(() => localStorage.getItem('nova.db.v1')), previous)
        }
        if (old) previous = await p.evaluate(() => localStorage.getItem('nova.db.v1'))
        await p
          .getByText(/^(一键体验演示账号|一键进入管理员工作台|立即体验系统)$/, { exact: true })
          .click()
        await p.locator('.vstat').first().waitFor()
        const reload = performance.now()
        await p.reload()
        await p.locator('.vstat').first().waitFor()
        warm.push(performance.now() - reload)
        if (!old && previous)
          assert.deepEqual(
            await p.evaluate(() => JSON.parse(localStorage.getItem('nova.db.v1')).logs),
            JSON.parse(previous).logs,
          )
        const stress = expand(
          await p.evaluate(() => JSON.parse(localStorage.getItem('nova.db.v1'))),
        )
        await p.evaluate((data) => localStorage.setItem('nova.db.v1', data), JSON.stringify(stress))
        const start = performance.now()
        await p.reload()
        await p.locator('.vstat').first().waitFor()
        large.push(performance.now() - start)
        await p.close()
      }
      console.log(
        root,
        '5-run ms, fresh to login',
        median(cold),
        'reload to workspace',
        median(warm),
        'stress reload',
        median(large),
      )
    } finally {
      await server.close()
    }
  }
} finally {
  await browser.close()
}

import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import './catalog.mjs'
const b = await chromium.launch({ channel: 'chrome' })
try {
  for (const width of [1440, 390, 768]) {
    const p = await b.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: 'reduce',
    })
    const errors = [],
      a = (s) => p.locator(s)
    p.on('pageerror', (e) => errors.push(e.message)).on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    p.setDefaultTimeout(6000)
    await p.goto('http://127.0.0.1:4290/')
    await a('#shots button').first().waitFor()
    await a('#hero img').evaluate((im) => im.decode())
    await p.screenshot({ path: '.temp/site' + width + '.png' })
    assert.equal(await a('#cards button').count(), 8)
    assert.equal(await a('#shots button').count(), 16)
    for (const lang of ['zh-CN', 'en-US']) {
      if (lang === 'en-US') await a('#lang').click()
      assert.equal(await a('html').getAttribute('lang'), lang)
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await a('#hero').click()
      await p.keyboard.press('ArrowRight')
      await a('dialog img').evaluate((im) => im.decode())
      assert((await a('dialog img').getAttribute('src')).includes('02-dashboard'))
      await p.keyboard.press('Escape')
      await a('[data-mode=dark]').click()
      assert.equal(await a('#shots button').count(), 3)
      await a('#shots button').first().click()
      await a('#prev').click()
      await a('dialog img').evaluate((im) => im.decode())
      await a('#close').click()
    }
    await a('video').evaluate(async (v) => {
      v.muted = true
      await v.play()
      v.currentTime = 71
    })
    await p.waitForFunction(() => document.querySelector('video').currentTime > 71.2)
    await a('video').evaluate((v) => v.pause())
    assert.deepEqual(errors, [])
    console.log(width, 'OK')
    await p.close()
  }
} finally {
  await b.close()
}

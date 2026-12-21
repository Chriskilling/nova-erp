import assert from 'node:assert/strict'
import { base, page, browser, errors, fit } from './session.mjs'
const sizes = [
  [375, 812],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
]
const p = await page(),
  at = (s) => p.locator(s)
async function visit(path, selector) {
  await p.goto(base + '#/' + path)
  await at(selector).first().waitFor()
}
async function observe(name) {
  await p.waitForTimeout(450)
  await fit(p, name + ' ' + p.viewportSize().width)
  const w = p.viewportSize().width
  if ([390, 768, 1366, 1440, 1920].includes(w))
    await p.screenshot({ path: '.temp/ui22/' + w + '-' + name + '.png' })
}
try {
  await visit('showcase?lang=en', '.intro22')
  await p.reload()
  await at('.intro22 img').evaluate((i) => i.decode())
  assert.equal(await p.evaluate(() => localStorage.getItem('nova.db.v1')), null)
  assert.equal(await at('html').getAttribute('lang'), 'en')
  assert.match(
    await at('.intro22 a').getAttribute('href'),
    /^https:\/\/github.com\/Chriskilling\/nova-erp\/?$/i,
  )
  assert.match(await at('.service22 a').first().getAttribute('href'), /^(https:\/\/|mailto:)/)
  for (const lang of ['en', 'zh']) {
    if (lang === 'zh') await at('.language22').click()
    for (let i = 0; i < 8; i++) {
      await at('.tabs22 button').nth(i).click()
      await at('.gallery22 img').evaluate((i) => i.decode())
      await at('.gallery22 .preview22').click()
      await at('dialog img').evaluate((img) => img.decode())
      assert.match(await at('dialog img').getAttribute('src'), new RegExp(lang + '-' + i + '-full'))
      if (i % 2) await p.keyboard.press('Escape')
      else await at('dialog button').click()
      await at('dialog').waitFor({ state: 'hidden' })
    }
  }
  await at('.logo22').click()
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await observe('showcase')
    if (width < 940) {
      await at('.mobile22').click()
      await at('.links22 button').last().click()
      await at('.links22').waitFor({ state: 'hidden' })
      await at('.logo22').click()
    }
  }
  await at('.top22 .icon22').first().click()
  await p.reload()
  await at('html.dark .intro22').waitFor()
  await at('.top22 .icon22').first().click()
  await at('.intro22 .action22').click()
  await at('canvas').first().waitFor()
  await p.reload()
  await at('main').getByText('体验指南').click()
  for (let i of [1, 2, 0]) {
    await at('.tour .vbar button').nth(i).click()
    assert((await at('.tour li').count()) >= 4)
  }
  await at('.tour li button').first().click()
  await p.waitForURL('**/#/dashboard')
  await visit('home', 'main .vstat')
  await at('main').getByText('体验指南').click()
  await at('.tour .vbar button').nth(1).click()
  await at('.tour li button').first().click()
  await at('[name=vendor]').waitFor()
  assert.equal(await p.evaluate(() => localStorage['nova.session.v1']), 'buyer')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  await at('.profile').click()
  await at('.el-dropdown-menu__item:visible').filter({ hasText: '体验指南' }).click()
  await at('.tour .vbar button').nth(1).click()
  await at('.tour li button').nth(1).click()
  await p.waitForURL('**/#/approval?tab=review')
  assert.equal(await p.evaluate(() => localStorage['nova.session.v1']), 'chief')
  await visit('showcase', '.intro22')
  await at('.top22 .action22').click()
  await at('.profile').click()
  await at('.el-dropdown-menu__item:visible').filter({ hasText: '退出登录' }).click()
  await at('.direct').waitFor()
  await visit('login?lang=en', '.direct')
  await p.getByText('Choose a role').waitFor()
  await p.getByText('中文', { exact: true }).click()
  await p.reload()
  await p.getByText('选择体验角色').waitFor()
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await observe('login')
    await p.getByText('选择体验角色').click()
    await at('.identities').waitFor()
    await observe('roles')
    assert(await at('.identities').evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
    await at('.identities button').last().click({ trial: true })
    await p.keyboard.press('Escape')
    await at('.identity').waitFor({ state: 'hidden' })
  }
  await at('.direct').click()
  await at('canvas').first().waitFor()
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    for (const path of ['home', 'dashboard', 'products', 'purchase', 'orders', 'inventory']) {
      await p.goto(base + '#/' + path)
      await p.waitForTimeout(350)
      const chart = ['home', 'dashboard'].includes(path)
      await at(chart ? 'canvas' : 'tbody tr')
        .first()
        .waitFor()
      await observe(path)
      if (chart)
        assert(
          await at('canvas').evaluateAll((nodes) =>
            nodes.every((n) => n.clientWidth > 100 && n.clientHeight > 60),
          ),
        )
      if (width < 500 && !chart)
        assert(
          await at('table')
            .first()
            .evaluate((t) => {
              for (let n = t.parentElement; n && n !== document.body; n = n.parentElement)
                if (
                  n.scrollWidth > n.clientWidth &&
                  ['auto', 'scroll'].includes(getComputedStyle(n).overflowX)
                )
                  return true
              return t.clientWidth <= innerWidth
            }),
          path,
        )
    }
    console.log('responsive', width)
  }
  for (const [i, id] of ['admin', 'buyer', 'sales', 'warehouse', 'chief', 'observer'].entries()) {
    const r = await page()
    await r.goto(base + '#/login')
    await r.getByText('选择体验角色').click()
    await r.locator('.identities button').nth(i).click()
    await r.locator('.profile').waitFor()
    assert.equal(await r.evaluate(() => localStorage['nova.session.v1']), id)
    if (i) {
      await r.goto(base + '#/system/roles')
      await r.waitForTimeout(600)
      assert(!r.url().includes('system/roles'), id)
    }
    await r.close()
  }
  assert.deepEqual(errors, [])
  console.log('showcase, languages, quick access, roles and responsive checks passed')
} catch (e) {
  console.log(p.url(), errors, (await at('body').innerText()).slice(-280))
  throw e
} finally {
  await browser.close()
}

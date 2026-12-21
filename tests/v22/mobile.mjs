import assert from 'node:assert/strict'
import { base, page, browser, errors, fit } from './session.mjs'
const p = await page(390, 844)
const at = selector => p.locator(selector).first()
try {
  await p.goto(base + '#/showcase?lang=en')
  await at('.top22 .icon22').click()
  await at('html.dark').waitFor()
  await at('.intro22 .preview22').click()
  await at('dialog img').evaluate(img => img.decode())
  await at('dialog button').click()
  for (const button of await p.locator('.flow22 div button').all()) {
    await button.click()
    await at('.flow22 img').evaluate(img => img.decode())
    await fit(p, 'workflow')
  }
  await at('.service22 button').click()
  await at('canvas').waitFor()
  await at('main').getByText('Quick tour').click()
  await at('.tour').waitFor()
  await fit(p, 'tour')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(450)
  for (const route of ['products','purchase','orders','inventory']) {
    await p.goto(base + '#/' + route)
    await p.waitForTimeout(650)
    const filters = at('main .mobile-filters:visible, main .ledger-toggle:visible')
    await filters.click()
    assert.equal(await filters.getAttribute('aria-expanded'), 'true')
    await fit(p, route)
    await filters.click()
    if (route === 'products') {
      await p.locator('tbody .cell button').nth(2).click()
      await at('.el-drawer:visible').waitFor()
      await p.waitForTimeout(400)
      await fit(p,'product details')
      await p.screenshot({path:'.temp/ui22/mobile-dark-product.png'})
      await p.keyboard.press('Escape')
      await p.waitForTimeout(450)
    }
  }
  assert.deepEqual(errors, [])
  console.log('English dark mobile gallery, service CTA, guide, filters and product details passed')
} finally {
  await browser.close()
}

import { page, base, browser, errors, fit } from './session.mjs'
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const assets = process.argv.includes('--assets'),
  dir = assets ? '.temp/assets22/' : 'docs/screenshots/v2.2/'
mkdirSync(dir, { recursive: true })
const p = await page(),
  at = (s) => p.locator(s)
async function shot(name) {
  await p.mouse.move(0, 0)
  await p.waitForTimeout(1150)
  await at('.el-message:visible').first().waitFor({ state: 'hidden' })
  await fit(p, name)
  const path = dir + name + '.png'
  await p.screenshot({ path })
  console.log(name)
  if (assets) {
    mkdirSync('public/showcase', { recursive: true })
    for (const [width, suffix] of [
      [1440, '-full'],
      [1120, ''],
      [640, '-small'],
    ])
      execFileSync(process.env.FFMPEG || 'ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-i',
        path,
        '-vf',
        'scale=' + width + ':-2',
        '-c:v',
        'libwebp',
        '-quality',
        '87',
        'public/showcase/' + name + suffix + '.webp',
      ])
  }
}
async function go(path) {
  await p.goto(base + '#/' + path)
  await p.waitForTimeout(400)
  await at('main h1').first().waitFor()
}
async function mobile() {
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(base + '#/showcase?lang=zh')
  await at('.intro22 img').waitFor()
  await shot('21-mobile-showcase')
  await p.goto(base + '#/login')
  await at('.direct').waitFor()
  await shot('22-mobile-login')
  await at('.direct').click()
  await at('canvas').first().waitFor()
  await shot('23-mobile-home')
  await p.setViewportSize({ width: 1440, height: 900 })
}
try {
  if (!assets) {
    await p.goto(base + '#/showcase')
    await at('.intro22 img').waitFor()
    await shot('01-showcase')
  }
  await p.goto(base + '#/login')
  await at('.direct').waitFor()
  if (!assets) {
    await shot('02-login')
    await p.getByText('选择体验角色').click()
    await shot('03-role-selection')
    await p.keyboard.press('Escape')
    await p.waitForTimeout(400)
    await mobile()
  } else await at('.direct').click()
  await at('canvas').first().waitFor()
  const paths = [
    'dashboard',
    'home',
    'products',
    'purchase',
    'orders',
    'inventory',
    'approval',
    'salesReport',
  ]
  if (assets) {
    for (const lang of ['zh', 'en']) {
      if (lang === 'en') await p.getByText('EN', { exact: true }).click()
      for (const [i, path] of paths.entries()) {
        await go(path)
        await shot(lang + '-' + i)
      }
    }
  } else {
    await shot('04-workbench')
    await at('main').getByText('体验指南').click()
    await shot('24-experience-guide')
    await p.keyboard.press('Escape')
    await p.waitForTimeout(400)
    for (const [path, name] of Object.entries({
      dashboard: '05-dashboard',
      products: '06-products',
      purchase: '08-purchase-order',
      orders: '10-sales-order',
      inventory: '11-inventory',
      transfer: '12-stock-transfer',
      approval: '13-approval',
      salesReport: '14-reports',
      inbox: '15-notifications',
      'system/users': '16-users',
      'system/roles': '17-roles',
    })) {
      await go(path)
      await shot(name)
      if (path === 'products' || path === 'purchase') {
        await (
          path === 'products'
            ? at('tbody .cell button').nth(2)
            : at('tbody').getByText('查看详情').first()
        ).click()
        await at('.el-drawer:visible').waitFor()
        await shot(path === 'products' ? '07-product-detail' : '09-purchase-detail')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(450)
      }
    }
    await go('dashboard')
    await at('header [aria-label=切换主题]').click()
    await shot('18-dark-mode')
    await at('header [aria-label=切换主题]').click()
    await p.getByText('EN', { exact: true }).click()
    await shot('19-english-dashboard')
    await go('products')
    await shot('20-english-products')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
execFileSync(process.execPath, ['tests/excel-fixtures.mjs'])
const browser = await chromium.launch({ channel: 'chrome' })
const base = process.env.BASE || 'http://127.0.0.1:4190/'
const names =
  'login dashboard product-management product-edit excel-import excel-validation inventory inventory-history order-management order-create order-detail order-print customer-management role-permission table-settings system-settings'.split(
    ' ',
  )
for (const lang of ['zh-CN', 'en-US', 'dark']) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
  p.setDefaultTimeout(5000)
  const a = (s) => p.locator(s),
    wait = (n) => p.waitForTimeout(n),
    click = (t) => p.getByText(t, { exact: true }).last().click()
  const go = async (path) => {
    await p.goto(base + '#/' + path)
    await wait(380)
    await a('main h1').waitFor()
  }
  const shot = async (n) => {
    await p.mouse.move(1, 1)
    await wait(n === 2 ? 1300 : 550)
    await a('.el-message:visible').first().waitFor({ state: 'hidden' })
    await p.evaluate(() => document.fonts.ready)
    const path =
      'portfolio/screenshots/' +
      lang +
      '/' +
      String(n).padStart(2, '0') +
      '-' +
      names[n - 1] +
      '.png'
    await p.screenshot({ path })
    console.log(path)
  }
  try {
    await p.goto(base)
    await p.getByText('一键体验演示账号').waitFor()
    if (lang === 'zh-CN') await shot(1)
    await click('一键体验演示账号')
    await a('canvas').first().waitFor()
    if (lang === 'en-US') await click('EN')
    if (lang === 'dark') await a('header [aria-label=切换主题]').click()
    if (process.argv.includes('--stock')) {
      await go('inventory?status=low')
      await shot(7)
      continue
    }
    await shot(2)
    if (lang !== 'dark') {
      await go('products')
      await shot(3)
      if (lang === 'zh-CN') {
        await a('tbody').getByText('编辑').first().click()
        await shot(4)
        await a('.el-dialog__headerbtn:visible').last().click()
        await wait(400)
        await click('批量导入')
        await shot(5)
        await a('.import-ui input[type=file]').setInputFiles('.temp/phase8/mixed.xlsx')
        await a('.review8 tbody tr').first().waitFor()
        await shot(6)
        await a('.el-dialog__headerbtn:visible').last().click()
        await wait(400)
      }
    }
    if (lang !== 'en-US') {
      await go('inventory?status=low')
      await shot(7)
      if (lang === 'zh-CN') {
        await go('inventory/logs')
        await shot(8)
      }
    }
    await go('orders')
    await shot(9)
    if (lang === 'zh-CN') {
      await click('创建订单')
      await a('[name=customer]').selectOption('C1')
      for (let i = 1; i <= 4; i++) {
        if (i > 1) await click('+ 添加商品')
        await a('select[name=item]')
          .last()
          .selectOption('P' + i)
        await a('[name=qty]')
          .last()
          .fill(String(i + 1))
      }
      await a('[name=note]').fill('请分箱包装，随货附销售订单。')
      await shot(10)
      await click('确认保存')
      await a('.fields:visible').waitFor({ state: 'hidden' })
    }
    if (lang !== 'dark') {
      const id = await p.evaluate(() => JSON.parse(localStorage['nova.db.v1']).orders[0].id)
      await go('orders/' + id)
      await shot(11)
      await click(lang === 'zh-CN' ? '打印预览' : 'Print preview')
      await a('.papers8 svg').first().waitFor()
      for (let j = 0; j < 3; j++) await a('.tools8 [aria-label=−]').click()
      await shot(12)
      await a('.paper8 .el-dialog__headerbtn').click()
      await wait(380)
      if (lang === 'zh-CN') {
        await go('customers')
        await shot(13)
      }
      await go('system/roles')
      await click(lang === 'zh-CN' ? '销售员' : 'Sales')
      await shot(14)
      await go('products')
      await a('.tools-table [aria-label]').nth(2).click()
      await a('[data-choice=stock]').waitFor()
      await shot(15)
      if (lang === 'zh-CN') {
        await go('settings')
        await shot(16)
      } else {
        await go('inventory?status=low')
        await shot(7)
        await go('products')
        await click('Import')
        await shot(5)
      }
    }
  } catch (e) {
    console.log((await a('body').innerText()).slice(-420))
    throw e
  } finally {
    await p.close()
  }
}
await browser.close()

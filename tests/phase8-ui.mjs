import { scenario } from './phase8-base.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import './excel-fixtures.mjs'
for (const [width, height] of [
  [1280, 720],
  [1440, 900],
  [1920, 1080],
])
  await scenario(
    async ({ p, at, wait, click, go, db }) => {
      const initial = await p.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name))
      assert(!initial.some((url) => /ImportDialog-|OrderPreview-|\.ttf|\/pdf-/.test(url)))
      const inside = async (sel) => {
        const rect = await at(sel).first().boundingBox()
        assert(
          rect &&
            rect.x >= -1 &&
            rect.y >= -1 &&
            rect.x + rect.width <= width + 1 &&
            rect.y + rect.height <= height + 1,
          sel + JSON.stringify(rect),
        )
      }
      const close = async () => {
        await p.keyboard.press('Escape')
        await wait(350)
      }
      await go('products')
      await click('批量导入')
      await at('.drop8').waitFor()
      await wait(360)
      await inside('.import-ui')
      const bytes = await readFile('.temp/phase8/mixed.xlsx')
      await at('.drop8').evaluate((el, b) => {
        const dt = new DataTransfer()
        dt.items.add(new File([new Uint8Array(b)], 'drag.xlsx'))
        el.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt }))
      }, Array.from(bytes))
      await at('.review8 tr.invalid8').first().waitFor()
      await inside('.import-ui .el-dialog__footer')
      await close()
      await at('[aria-label=列设置]').click()
      await wait(300)
      await inside('.column-panel')
      await at('.tablebar8>span').click()
      await at('[aria-label=表格密度]').click()
      await click('宽松')
      assert(await at('.grid8.roomy').isVisible())
      await click('EN')
      await at('[aria-label=Theme]').click()
      await click('Import')
      await at('.import-ui input[type=file]').setInputFiles('.temp/phase8/mixed.xlsx')
      await at('.review8 tr.invalid8').first().waitFor()
      await wait(350)
      await inside('.import-ui .el-dialog__footer')
      if (width === 1280) {
        const initial = await db()
        await p.evaluate(() => {
          const k = 'nova.db.v1',
            d = JSON.parse(localStorage.getItem(k))
          d.products[1].sku = '000781'
          localStorage.setItem(k, JSON.stringify(d))
        })
        await click('Import valid rows (4)')
        await click('Import now')
        await p.getByText('Import failed. Nothing was written.').waitFor()
        const after = await db()
        assert.equal(after.products.length, initial.products.length)
        assert.deepEqual(after.logs, initial.logs)
      }
      await close()
      for (const view of ['inventory', 'customers', 'products', 'orders']) {
        await go(view)
        await inside('.tablebar8')
        await inside('.pager')
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      await click('New order')
      await wait(400)
      await inside('.el-drawer__footer')
      await close()
      await at('tbody .more-order').first().click()
      await at('.el-dropdown-menu__item:visible').filter({hasText:'Preview'}).click()
      await at('.papers8 svg').first().waitFor()
      await wait(450)
      await inside('.tools8')
      await inside('.paper8')
      await close()
      console.log(width, height, 'English dark / Chinese light import, toolbar, drawer, preview passed')
    },
    width,
    height,
  )

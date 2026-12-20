import { scenario } from './phase8-base.mjs'
import { readSheet } from 'read-excel-file/node'
import assert from 'node:assert/strict'
import write from 'write-excel-file/node'
import './excel-fixtures.mjs'
await scenario(async ({ at, txt, click, shot, go, p, db, wait }) => {
  await go('products')
  await click('批量导入')
  const file = (name) =>
    at('.import-ui input[type=file]').setInputFiles('.temp/phase8/' + name + '.xlsx')
  const download = async (t) => {
    const dl = p.waitForEvent('download')
    await click(t)
    return (await dl).path()
  }
  await shot('01-excel-upload')
  const template = await download('下载模板')
  assert.equal((await readSheet(await template))[1][1], '000781')
  for (const name of ['header', 'broken', 'formula']) {
    await file(name)
    await at('.import-ui [role=alert]').waitFor()
    await click('移除')
  }
  await file('mixed')
  await txt('导入有效数据 (4)').waitFor()
  await shot('02-excel-preview')
  await click('仅看错误')
  assert.equal(await at('.review8 tbody tr').count(), 5)
  await shot('03-excel-validation')
  const errorSheet = await readSheet(await download('导出错误数据'))
  assert.equal(errorSheet.length, 6)
  assert.equal(errorSheet[1][7], 3)
  await click('导入有效数据 (4)')
  await click('确认写入')
  await txt('商品导入完成').waitFor()
  await shot('04-excel-result')
  assert.equal((await db()).products.length, 154)
  await click('继续导入')
  await p.evaluate(() => {
    window.delays = []
    let t = performance.now()
    window.ticker = setInterval(() => {
      const n = performance.now()
      window.delays.push(n - t)
      t = n
    }, 16)
  })
  const start = Date.now()
  await file('large')
  await txt('导入有效数据 (1000)').waitFor()
  await wait(50)
  console.log(
    '1000 rows, preview ms',
    Date.now() - start,
    'max interval ms',
    await p.evaluate(() => {
      clearInterval(window.ticker)
      return Math.max(...window.delays)
    }),
  )
  assert.equal(await at('.review8 tbody tr').count(), 10)
  await click('导入有效数据 (1000)')
  await click('确认写入')
  await txt('商品导入完成').waitFor()
  await click('查看商品列表')
  await p.reload()
  await at('tbody tr').first().waitFor()
  assert.equal((await db()).products.length, 1154)
  assert.equal((await db()).logs.filter((m) => m.type === 'initial').length, 1153)
  await write([errorSheet[0], ...errorSheet.slice(1).map((row, i) => [
    row[0] || '办公笔筒', 'FIX-' + i, '办公外设', 88, 6, 2, '上架', ...row.slice(7),
  ])]).toFile('.temp/phase8/corrected.xlsx')
  await click('批量导入')
  await file('corrected')
  await click('导入有效数据 (5)')
  await click('确认写入')
  await txt('商品导入完成').waitFor()
  assert.equal((await db()).products.length, 1159)
  console.log('Excel template, errors, mixed, 1000-row batch and persistence passed')
})

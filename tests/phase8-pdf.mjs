import { scenario } from './phase8-base.mjs'
import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { readFile } from 'node:fs/promises'
const folder = '.temp/phase8/'
async function check(file, pages, n, total) {
  const doc = await getDocument({ data: new Uint8Array(await readFile(file)), useSystemFonts: true })
    .promise
  const parts = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    parts.push(
      content.items
        .map((x) => x.str || '')
        .join('')
        .replace(/\s/g, ''),
    )
  }
  const text = parts.join('')
  if (n === 30) assert.match(text, /已取消/)
  assert.equal(parts.length, pages)
  for (const page of parts) {
    assert.match(page, /商品编码|SKU/)
    assert.match(page, /SO-/)
    assert.doesNotMatch(page, /退出登录|Global search|打印预览/)
  }
  if (n)
    for (let i = 1; i <= n; i++)
      assert.equal(text.split('LINE-' + String(i).padStart(3, '0')).length - 1, 1)
  assert.match(text, /客户签收|Receivedby/)
  assert(text.replace(/\s/g, '').includes(total), total)
}
await scenario(async ({ p, at, db, go, shot, click, wait }) => {
  const data = await db()
  await p.evaluate((d) => {
    for (const n of [1, 10, 30, 100]) {
      const o = structuredClone(d.orders[0])
      o.id = 'SO-TEST-' + n
      if (n === 30) {
        o.status = 'cancelled'
        o.events.push({ status: 'cancelled', time: o.events[0].time, actor: 'sales' })
      }
      o.lines = Array.from({ length: n }, (_, i) => {
        const key = 'LINE-' + String(i + 1).padStart(3, '0')
        const product = { ...d.products[1], id: key, sku: key, stock: 0, bins: {} }
        if (!d.products.some((x) => x.id === key)) d.products.push(product)
        return {
          productId: key,
          sku: key,
          name:
            i === 1
              ? '超长商品名称精密工业设备与配件'.repeat(4).slice(0, 60)
              : '星轨无线耳机 ' + (i + 1),
          qty: i + 1,
          priceFen: n === 100 ? 123456789 : 8901,
          category: 0,
        }
      })
      o.totalFen = o.lines.reduce((a, l) => a + l.priceFen * l.qty, 0)
      o.note = '客户要求逐箱检查商品型号和数量。'.repeat(10)
      d.orders.push(o)
    }
    localStorage.setItem('nova.db.v1', JSON.stringify(d))
  }, data)
  await p.reload()
  await go('orders')
  await at('tbody .more-order').first().click()
  await at('.el-dropdown-menu__item:visible').filter({hasText:'打印预览'}).click()
  await at('.papers8 svg').waitFor()
  await at('.paper8 .el-dialog__headerbtn').click()
  await wait(400)
  await click('创建订单')
  await at('select[name=customer]').selectOption('C1')
  for (let i = 1; i <= 6; i++) {
    if (i > 1) await click('+ 添加商品')
    await at('select[name=item]')
      .last()
      .selectOption('P' + i)
    await at('[name=qty]')
      .last()
      .fill(String(i + 1))
  }
  await at('[name=note]').fill('请按商品编码分箱，随货附销售订单。')
  await click('确认保存')
  await at('.fields:visible').waitFor({ state: 'hidden' })
  const all = await db()
  const sample = all.orders[0]
  assert.equal(sample.lines.length, 6)
  await go('orders/' + sample.id)
  await shot('05-order-detail')
  await at('main').getByText('打印预览',{exact:true}).click()
  await at('.papers8 svg').waitFor()
  for (let i = 0; i < 3; i++) await at('.tools8 [aria-label="−"]').click()
  await shot('06-print-preview')
  await at('.paper8 .el-dialog__headerbtn').click()
  await wait(400)
  for (const n of [0, 1, 10, 30, 100]) {
    const order = n
      ? all.orders.find((o) => o.id === 'SO-TEST-' + n)
      : all.orders.find((o) => o.id === 'SO-260918')
    await go('orders/' + order.id)

    if (n === 100) {
      await click('EN')
      await at('[aria-label=Theme]').click()
    }
    await at('main').getByText(n === 100 ? 'Print preview' : '打印预览',{exact:true}).click()
    await at('.papers8 svg').first().waitFor()
    const count = await at('.papers8 svg').count()
    assert(n < 30 ? count === 1 : count >= 2)
    if (n === 10) {
      await at('.tools8 [aria-label="−"]').click()
      assert.equal(await at('.tools8 strong').innerText(), '75%')
    }
    if (n === 30) assert((await at('.papers8').innerText()) !== undefined)
    const total = (order.totalFen / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    const start = Date.now()
    const mem = () => p.evaluate(() => performance.memory?.usedJSHeapSize || 0)
    const before = await mem()
    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 40000 }),
      click(n === 100 ? 'Export PDF' : '导出 PDF'),
    ])
    const path = folder + n + '.pdf'
    await dl.saveAs(path)
    const pdf = await PDFDocument.load(await (await import('node:fs/promises')).readFile(path))
    assert.equal(pdf.getPageCount(), count)
    await check(path, count, n, total)
    console.log(
      n || 'seed',
      dl.suggestedFilename(),
      count,
      'pages',
      Date.now() - start,
      'ms',
      'JS heap before/after MiB',
      Math.round(before / 1048576),
      Math.round((await mem()) / 1048576),
    )
    if (n === 10 || n === 100) {
      await p.evaluate(() => {
        window.print = () => {
          window.printClass = document.body.classList.contains('printing8')
        }
      })
      await click(n === 100 ? 'Print order' : '打印订单')
      assert(await p.evaluate(() => window.printClass))
      await p.evaluate(() => document.body.classList.add('printing8'))
      const native = folder + 'native-' + n + '.pdf'
      await p.pdf({ path: native, preferCSSPageSize: true, printBackground: true })
      await p.evaluate(() => document.body.classList.remove('printing8'))
      await check(native, count, n, total)
    }
    await at('.paper8 .el-dialog__headerbtn').click()
    await wait(350)
  }
})

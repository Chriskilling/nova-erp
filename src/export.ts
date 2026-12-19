import type { Product, Order } from './domain/model'
import { T, L, cats } from './locales'
import { date } from './domain/model'
export async function download(rows: (Product | Order)[], page: string) {
  const { default: Excel } = await import('exceljs')
  const book = new Excel.Workbook(),
    sheet = book.addWorksheet(T(page))
  sheet.addRow(
    page === 'products'
      ? [
          'SKU',
          L('名称', 'Name'),
          L('分类', 'Category'),
          L('单价', 'Price'),
          L('库存', 'Stock'),
          L('预警值', 'Threshold'),
          L('状态', 'Status'),
        ]
      : [
          L('单号', 'Order'),
          L('客户', 'Customer'),
          L('金额', 'Total'),
          L('状态', 'Status'),
          L('时间', 'Created'),
          L('明细', 'Lines'),
        ],
  )
  for (const p of rows)
    sheet.addRow(
      'sku' in p
        ? [
            p.sku,
            p.name,
            T(cats[p.category]),
            p.priceFen / 100,
            p.stock,
            p.threshold,
            p.active ? L('上架', 'Active') : L('下架', 'Offline'),
          ]
        : [
            p.id,
            p.customerName,
            p.totalFen / 100,
            T(p.status),
            date(p.events[0].time),
            p.lines.map((l) => l.sku + ' × ' + l.qty).join(', '),
          ],
    )
  sheet.columns.forEach((c) => (c.width = 24))
  sheet.getRow(1).font = { bold: true }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([await book.xlsx.writeBuffer()], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  )
  a.download = page + '.xlsx'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

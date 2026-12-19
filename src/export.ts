import type { Product, Order } from './domain/model'
import { T, L, cats } from './locales'
import { date } from './domain/model'
export async function download(rows: (Product | Order)[], page: string) {
  const { default: write } = await import('write-excel-file/browser')
  const sheet: (string | number)[][] = []
  sheet.push(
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
          L('商品件数', 'Units'),
        ],
  )
  for (const p of rows)
    sheet.push(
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
            p.lines.reduce((sum, l) => sum + l.qty, 0),
          ],
    )
  await write(sheet, { columns: sheet[0].map(() => ({ width: 24 })) }).toFile(page + '.xlsx')
}

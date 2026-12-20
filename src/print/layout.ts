import { date, money, type Order, type DB } from '../domain/model'
import { L, T } from '../locales'
export const width = 595.28,
  height = 841.89
export type Mark =
  | { kind: 'box'; x: number; y: number; w: number; h: number; color: string }
  | {
      kind: 'text'
      x: number
      y: number
      text: string
      size: number
      color: string
      right: boolean
      limit: number
    }
export type Sheet = { marks: Mark[]; rows: number }
const blue = '#2457d6',
  ink = '#121d30',
  muted = '#465973',
  border = '#cad5e4'
function wrap(value: string, max: number) {
  const lines: string[] = []
  let line = '',
    used = 0
  for (const c of value.replace(/\s+/g, ' ')) {
    const n = /[a-z0-9 .,]/.test(c) ? 0.62 : /[A-Z]/.test(c) ? 0.84 : 1
    if (used + n > max) {
      lines.push(line)
      line = ''
      used = 0
    }
    line += c
    used += n
  }
  return [...lines, line]
}
export function layout(o: Order, db: DB, showContact: boolean) {
  const contact = showContact
    ? o.contact ||
      db.customers.find((c) => c.id === o.customerId)?.phone ||
      db.customers.find((c) => c.id === o.customerId)?.email ||
      '—'
    : '—'
  const author = o.creator || db.users.find((u) => u.id === o.events[0].actor)?.name || '—'
  const pages: Sheet[] = []
  let page: Sheet
  function box(x: number, y: number, w: number, h: number, color: string) {
    page.marks.push({ kind: 'box', x, y, w, h, color })
  }
  function text(
    value: string,
    x: number,
    y: number,
    size = 10,
    color = ink,
    right = false,
    limit = 520,
  ) {
    page.marks.push({ kind: 'text', text: value, x, y, size, color, right, limit })
  }
  const heads = L(
    '序号,商品编码,商品名称,数量,单价,小计',
    'No.,SKU,Product,Qty,Unit price,Subtotal',
  ).split(',')
  const x = [39, 68, 164, 355, 446, 555]
  const limits = [26, 90, 157, 45, 86, 105]
  let y = 0
  function start() {
    page = { marks: [], rows: 0 }
    pages.push(page)
    box(34, 32, 24, 24, blue)
    text('N', 39, 50, 17, '#ffffff')
    text('Nova ERP', 66, 50, 16)
    text(L('销售订单', 'Sales order'), 561, 52, 21, ink, true)
    box(34, 67, 527, 1.6, blue)
    const fields = [
      [L('订单编号', 'Order no.'), o.id],
      [L('创建时间', 'Created'), date(o.events[0].time)],
      [L('订单状态', 'Status'), T(o.status)],
      [L('客户名称', 'Customer'), o.customerName],
      [L('联系方式', 'Contact'), contact],
      [L('制单人', 'Prepared by'), author],
    ]
    fields.forEach(([k, v], i) => {
      const col = i % 3,
        left = [34, 244, 438][col],
        top = 85 + Math.floor(i / 3) * 39
      text(k, left, top, 8, muted)
      const lines = wrap(v, [23, 21, 13][col])
      const lineCount = lines.length > 2 ? 3 : lines.length
      const size = lineCount === 1 ? 10 : lineCount === 2 ? 9 : 8
      const segments = lines.length > 3 ? [lines[0], lines[1], lines.slice(2).join('')] : lines
      segments.forEach((part, j) =>
        text(part, left, top + 12 + j * (size + 1), size, ink, false, [199, 181, 120][col]),
      )
    })
    box(34, 162, 527, 25, '#e9eff9')
    heads.forEach((h, i) => text(h, x[i], 178, 9, ink, i > 2, limits[i]))
    y = 187
  }
  start()
  for (const [index, line] of o.lines.entries()) {
    const code = wrap(line.sku, 10),
      name = wrap(line.name, 16)
    const rows = Math.max(code.length, name.length)
    const h = 15 + rows * 12
    if (y + h > 644) start()
    const cells = [
      [String(index + 1)],
      code,
      name,
      [String(line.qty)],
      [money(line.priceFen)],
      [money(line.priceFen * line.qty)],
    ]
    cells.forEach((lines, i) =>
      lines.forEach((v, j) => text(v, x[i], y + 17 + j * 12, 9, ink, i > 2, limits[i])),
    )
    y += h
    box(34, y, 527, 0.5, border)
    page!.rows++
  }
  box(34, y + 6, 527, 31, '#edf3ff')
  text(
    L('合计', 'Total') + '    ' + o.lines.reduce((sum, l) => sum + l.qty, 0) + ' ' + L('件', 'units'),
    41,
    y + 26,
    11,
  )
  text(money(o.totalFen), 554, y + 27, 14, blue, true, 305)
  text(L('订单备注', 'Notes'), 34, y + 54, 9, muted)
  wrap(o.note || '—', 48).forEach((v, i) => text(v, 98, y + 54 + i * 11, 9, ink, false, 460))
  text(L('客户签收', 'Received by'), 34, y + 127, 10)
  box(105, y + 130, 182, 0.7, muted)
  text(L('签收日期', 'Date'), 338, y + 127, 10)
  box(405, y + 130, 156, 0.7, muted)
  pages.forEach((p, i) => {
    page = p
    box(34, 790, 527, 0.6, border)
    text('Nova ERP   /   ' + o.id, 34, 807, 8, muted)
    text(i + 1 + ' / ' + pages.length, 561, 807, 9, muted, true)
  })
  return pages
}

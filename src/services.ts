import {lowStock} from './domain/model'
import { balance } from './domain/commands'
import { date, stats, type DB, type Product, type Customer, type User } from './domain/model'
import { cats } from './locales'
import type { Request } from './v2/flow'
import type { Kind } from './v2/schema'
export type ListQuery<T, F> = {
  page: number
  pageSize: number
  filters: F
  sort?: { value: (row: T) => unknown; direction: number; locale: string }
}
export function queryRows<T, F>(
  rows: T[],
  query: ListQuery<T, F>,
  matches?: (row: T, filter: F) => boolean,
) {
  const { page, pageSize, sort, filters } = query
  let result = matches ? rows.filter((row) => matches(row, filters)) : rows
  if (sort && sort.direction) {
    const collator = new Intl.Collator(sort.locale, { numeric: true })
    result = [...result].sort((a, b) => {
      const x = sort.value(a),
        y = sort.value(b)
      return (
        sort.direction *
        (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : collator.compare(String(x), String(y)))
      )
    })
  }
  return { total: result.length, items: result.slice((page - 1) * pageSize, page * pageSize) }
}
export const initial = () => ({
  wh: '',
  brand: '',
  group: '',
  q: '',
  status: '',
  category: '',
  from: '',
  to: '',
})
export type Filters = ReturnType<typeof initial>
export function businessRows(db: DB, scope: string, f: Filters) {
  const { q, status, category, from, to, wh, brand, group } = f
  const keyword = q.trim().toLowerCase()
  const match = (...values: string[]) =>
    !keyword || values.join(' ').toLowerCase().includes(keyword)
  const range = (time: number) =>
    (!from || date(time).slice(0, 10) >= from) && (!to || date(time).slice(0, 10) <= to)
  if (scope === 'orders')
    return db.orders.filter(
      (o) =>
        (!wh || o.warehouse === wh) &&
        match(o.id, o.customerName) &&
        (!status || status === o.status) &&
        range(o.events[0].time),
    )
  if (scope === 'logs') {
    const products = new Map(db.products.map((p) => [p.id, p]))
    return db.logs.filter((m) => {
      const p = products.get(m.productId)
      return (
        (!wh || m.warehouse === wh) &&
        match(m.id, p?.name || '', p?.sku || '', m.source) &&
        (!status || status === m.type) &&
        range(m.time)
      )
    })
  }
  if (scope === 'customers') return db.customers.filter((c) => match(c.name, c.phone, c.email))
  const products =
    scope === 'inventory' && wh
      ? db.products.map((p) => ({ ...p, stock: balance(p, wh) }))
      : db.products
  return products.filter(
    (p) =>
      (!brand || p.brand === brand) &&
      (!group || p.group === group) &&
      match(p.name, p.sku, p.code || '', p.spec || '') &&
      (!category || category === cats[p.category]) &&
      (!status ||
        (scope === 'products'
          ? (status === 'on') === p.active
          : status === 'low'
            ? lowStock(p)
            : status === 'empty'
              ? !p.stock
              : p.stock > p.threshold)),
  )
}
type MovementInput = {
  warehouse: string
  productId: string
  qty: number
  reason: string
  source: string
}
type SaleInput = {
  customerId: string
  warehouse: string
  lines: { productId: string; qty: number }[]
}
type Run = (action: string, payload: unknown) => Promise<boolean>
export function workflows(run: Run) {
  return {
    sale: (order: SaleInput) => run('orders.create', order),
    stock: (op: string, input: MovementInput) => run('inventory.' + op, input),
    product: (op: string, item: Product) => run('products.' + op, item),
    customer: (op: string, item: Customer) => run('customers.' + op, item),
    document: (kind: Kind, request: Request) => {
      const action = ['approve', 'reject'].includes(request.op)
        ? 'approval.decide'
        : kind + (['execute', 'receive'].includes(request.op) ? '.execute' : '.create')
      return run(action, request)
    },
    profile: (user: User) => run('settings', { name: user.name, avatar: user.avatar }),
    read: (id: string) => run('inbox.read', id),
  }
}
export const queries = {
  order: (db: DB, id: unknown) => db.orders.find((o) => o.id === id),
  customer: (db: DB, id: unknown) => db.customers.find((c) => c.id === id),
  suppliers: (db: DB) => db.v2!.books.suppliers,
  document: (db: DB, id: string) => db.v2!.docs.find((d) => d.id === id),
  pending: (db: DB, actor: string) =>
    db.v2!.docs.filter((d) => d.approval === 'review' && d.owner !== actor),
  unread: (db: DB) => db.v2!.messages.filter((m) => !m.read),
  overview: stats,
}

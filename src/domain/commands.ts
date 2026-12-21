import {businessError} from '../errors'
import { batchLimit, validProduct, codeValid } from './product'
import { adminCommand } from './admin'
import type { DB, Product, Movement, Order, Status } from './model'
export function check(ok: unknown, code = 'invalid'): asserts ok {
  if (!ok) throw businessError(code)
}
// Unique local demo record identifiers also work on non-HTTPS LAN previews.
import { localId as id, maxQty, skuKey, deletionReasons } from './model'
function qty(n: number) {
  check(Number.isSafeInteger(n) && n > 0 && n <= maxQty)
  return n
}
function item(db: DB, key: string) {
  const p = db.products.find((x) => x.id === key)
  check(p, 'conflict')
  return p
}
export function move(
  db: DB,
  p: Product,
  type: Movement['type'],
  delta: number,
  actor: string,
  source = '',
  reason = '',
  warehouse = 'SZ',
  time = Date.now(),
) {
  const before = balance(p, warehouse)
  if (db.v2)
    check(
      db.v2.books.warehouses.some((w) => w.id === warehouse && w.active),
      'blocked',
    )
  const after = before + delta
  check(Number.isSafeInteger(after) && after >= 0, 'stockError')
  db.logs.unshift({
    id: id(),
    type,
    delta,
    productId: p.id,
    before,
    warehouse,
    sku: p.sku,
    name: p.name,
    after,
    actor,
    time,
    source,
    reason,
  })
  if (db.v2) {
    p.bins ??= { SZ: p.stock }
    p.bins[warehouse] = after
    p.stock = Object.values(p.bins).reduce((a, b) => a + b, 0)
  } else p.stock = after
}
export const balance = (p: Product, w = 'SZ') =>
  p.bins?.[w] ?? (!p.bins && w === 'SZ' ? p.stock : 0)
export interface Draft {
  warehouse?: string
  address?: string
  carrier?: string
  tracking?: string
  note?: string
  customerId: string
  lines: { productId: string; qty: number }[]
}
export function prepare(db: DB, d: Draft) {
  const sums = new Map<string, number>()
  check(d.lines.length > 0)
  for (const l of d.lines) sums.set(l.productId, (sums.get(l.productId) || 0) + qty(l.qty))
  return [...sums].map(([productId, n]) => {
    qty(n)
    const p = item(db, productId)
    check(p.active && balance(p, d.warehouse) >= n, 'stockError')
    return {
      productId,
      name: p.name,
      sku: p.sku,
      priceFen: p.priceFen,
      category: p.category,
      qty: n,
    }
  })
}
const transitions: Record<string, Status> = {
  ship: 'shipped',
  complete: 'done',
  cancel: 'cancelled',
}
function transition(db: DB, key: string, op: string, actor: string) {
  const o = db.orders.find((o) => o.id === key)
  check(
    o && Object.hasOwn(transitions, op) && o.status === (op === 'complete' ? 'shipped' : 'pending'),
    'conflict',
  )
  if (op === 'ship') {
    const rows = o.lines.map((l) => ({ p: item(db, l.productId), n: qty(l.qty) }))
    check(
      rows.every(({ p, n }) => balance(p, o.warehouse) >= n),
      'stockError',
    )
    for (const { p, n } of rows) move(db, p, 'ship', -n, actor, o.id, '', o.warehouse)
  }
  o.status = transitions[op]
  o.events.push({ time: Date.now(), status: o.status, actor })
}
export function mutate(db: DB, action: string, payload: unknown, actor: string) {
  const [scope, op] = action.split('.')
  if (action === 'products.import') {
    check(Array.isArray(payload) && payload.length > 0 && payload.length <= batchLimit)
    const seen = new Set(db.products.map((p) => skuKey(p.sku)))
    const prepared = (payload as Product[]).map((row) => {
      check(validProduct(row))
      const sku = skuKey(row.sku)
      check(!seen.has(sku), 'duplicate')
      seen.add(sku)
      return { ...row, name: row.name.trim(), image: row.category, sku, id: id() }
    })
    for (const p of prepared) {
      const opening = p.stock
      p.stock = 0
      if (db.v2)
        Object.assign(p, {
          bins: {},
          created: Date.now(),
          code: p.code || 'SP-' + p.sku,
          group: p.group || 'categories' + p.category,
        })
      const site = (p as Product & { openingSite?: string }).openingSite || 'SZ'
      Reflect.deleteProperty(p, 'openingSite')
      if (opening) move(db, p, 'initial', opening, actor, '', '', site)
    }
    db.products.unshift(...prepared)
  } else if (action === 'products.delete') {
    const ids = payload as string[]
    check(ids.length)
    const blocked = ids.map((k) => item(db, k)).filter((p) => deletionReasons(db, p).length)
    check(!blocked.length, 'blocked')
    db.products = db.products.filter((p) => !ids.includes(p.id))
  } else if (scope === 'products') {
    const p = payload as Product
    p.sku = skuKey(p.sku)
    p.name = p.name.trim()
    check(codeValid(p.sku), 'invalidSku')
    check(validProduct(p, op === 'create'))
    check(!db.products.some((x) => x.id !== p.id && skuKey(x.sku) === p.sku), 'duplicate')
    if (op === 'create') {
      const initial = p.stock
      p.id = id()
      p.stock = 0
      if (db.v2)
        Object.assign(p, {
          bins: {},
          created: Date.now(),
          code: p.code || 'SP-' + p.sku,
          group: p.group || 'categories' + p.category,
        })
      if (initial) move(db, p, 'initial', qty(initial), actor)
      db.products.unshift(p)
    } else {
      const current = item(db, p.id)
      Object.assign(current, p, { stock: current.stock, bins: current.bins, updated: Date.now() })
    }
  } else if (scope === 'inventory') {
    const m = payload as {
      warehouse?: string
      productId: string
      qty: number
      source: string
      reason: string
    }
    check(m.reason.trim() && (op === 'in' || op === 'out'))
    move(
      db,
      item(db, m.productId),
      op,
      qty(m.qty) * (op === 'in' ? 1 : -1),
      actor,
      m.source,
      m.reason,
      m.warehouse,
    )
  } else if (scope === 'customers') {
    if (op === 'delete') {
      check(!db.orders.some((o) => o.customerId === payload), 'blocked')
      db.customers = db.customers.filter((c) => c.id !== payload)
    } else {
      const c = payload as DB['customers'][number]
      c.name = c.name.trim()
      c.phone = c.phone.trim()
      c.email = c.email.trim()
      check(
        c.name &&
          (c.phone || c.email) &&
          (!c.phone ||
            (/^\+?[\d -]{6,20}$/.test(c.phone) && c.phone.replace(/\D/g, '').length >= 6)) &&
          (!c.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)),
      )
      if (op === 'create')
        db.customers.unshift({ ...c, owner: c.owner || actor, id: id(), createdAt: Date.now() })
      else {
        const current = db.customers.find((x) => x.id === c.id)
        check(current, 'conflict')
        Object.assign(current, c)
      }
    }
  } else if (action === 'orders.create') {
    const d = payload as Draft,
      c = db.customers.find((c) => c.id === d.customerId)
    check(c)
    check(!db.v2 || db.v2.books.warehouses.some((w) => w.active && w.id === (d.warehouse || 'SZ')))
    const lines = prepare(db, d)
    const order: Order = {
      id: 'SO-' + id().replaceAll('-', '').slice(0, 16).toUpperCase(),
      warehouse: d.warehouse || 'SZ',
      address: d.address,
      carrier: d.carrier,
      tracking: d.tracking,
      customerId: c.id,
      customerName: c.name,
      contact: c.phone || c.email,
      note: d.note?.trim().slice(0, 180),
      creator: db.users.find((u) => u.id === actor)?.name,
      lines,
      status: 'pending',
      totalFen: lines.reduce((a, l) => a + l.qty * l.priceFen, 0),
      events: [{ status: 'pending', actor, time: Date.now() }],
    }
    check(Number.isSafeInteger(order.totalFen))
    db.orders.unshift(order)
  } else if (scope === 'orders') transition(db, String(payload), op, actor)
  else adminCommand(db, action, payload, actor)
}

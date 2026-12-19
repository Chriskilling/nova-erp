import { adminCommand } from './admin'
import type { DB, Product, Movement, Order, Status } from './model'
export function check(ok: unknown, code = 'invalid'): asserts ok {
  if (!ok) throw Error(code)
}
// Unique local demo record identifiers also work on non-HTTPS LAN previews.
import { localId as id } from './model'
function qty(n: number) {
  check(Number.isSafeInteger(n) && n > 0 && n <= 9999999)
  return n
}
function item(db: DB, key: string) {
  const p = db.products.find((x) => x.id === key)
  check(p, 'conflict')
  return p
}
function move(
  db: DB,
  p: Product,
  type: Movement['type'],
  delta: number,
  actor: string,
  source = '',
  reason = '',
) {
  const after = p.stock + delta
  check(Number.isSafeInteger(after) && after >= 0, 'stockError')
  db.logs.unshift({
    id: id(),
    type,
    delta,
    productId: p.id,
    before: p.stock,
    after,
    actor,
    time: Date.now(),
    source,
    reason,
  })
  p.stock = after
}
export interface Draft {
  customerId: string
  lines: { productId: string; qty: number }[]
}
export function prepare(db: DB, d: Draft) {
  const sums = new Map<string, number>()
  check(d.lines.length > 0)
  for (const l of d.lines) sums.set(l.productId, (sums.get(l.productId) || 0) + qty(l.qty))
  return [...sums].map(([productId, n]) => {
    const p = item(db, productId)
    check(p.active && p.stock >= n, 'stockError')
    return { productId, name: p.name, sku: p.sku, priceFen: p.priceFen, category: p.category, qty: n }
  })
}
const transitions: Record<string, Status> = { ship: 'shipped', complete: 'done', cancel: 'cancelled' }
function transition(db: DB, key: string, op: string, actor: string) {
  const o = db.orders.find((o) => o.id === key)
  check(
    o && Object.hasOwn(transitions, op) && o.status === (op === 'complete' ? 'shipped' : 'pending'),
    'conflict',
  )
  if (op === 'ship') {
    const rows = o.lines.map((l) => ({ p: item(db, l.productId), n: qty(l.qty) }))
    check(
      rows.every(({ p, n }) => p.stock >= n),
      'stockError',
    )
    for (const { p, n } of rows) move(db, p, 'ship', -n, actor, o.id)
  }
  o.status = transitions[op]
  o.events.push({ time: Date.now(), status: o.status, actor })
}
export function mutate(db: DB, action: string, payload: unknown, actor: string) {
  const [scope, op] = action.split('.')
  if (action === 'products.delete') {
    const ids = payload as string[]
    check(ids.length)
    const blocked = ids
      .map((k) => item(db, k))
      .filter(
        (p) =>
          p.stock ||
          db.logs.some((m) => m.productId === p.id) ||
          db.orders.some((o) => o.lines.some((l) => l.productId === p.id)),
      )
    check(!blocked.length, 'blocked')
    db.products = db.products.filter((p) => !ids.includes(p.id))
  } else if (scope === 'products') {
    const p = payload as Product
    p.sku = p.sku.trim().toUpperCase()
    p.name = p.name.trim()
    check(
      p.name &&
        p.sku &&
        Number.isSafeInteger(p.priceFen) &&
        p.priceFen > 0 &&
        Number.isSafeInteger(p.threshold) &&
        p.threshold >= 0 &&
        Number.isSafeInteger(p.stock) &&
        p.stock >= 0,
    )
    check(!db.products.some((x) => x.id !== p.id && x.sku === p.sku), 'duplicate')
    if (op === 'create') {
      const initial = p.stock
      p.id = id()
      p.stock = 0
      if (initial) move(db, p, 'initial', qty(initial), actor)
      db.products.unshift(p)
    } else {
      const current = item(db, p.id)
      Object.assign(current, p, { stock: current.stock })
    }
  } else if (scope === 'inventory') {
    const m = payload as { productId: string; qty: number; source: string; reason: string }
    check(m.reason.trim() && (op === 'in' || op === 'out'))
    move(db, item(db, m.productId), op, qty(m.qty) * (op === 'in' ? 1 : -1), actor, m.source, m.reason)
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
          (!c.phone || (/^\+?[\d -]{6,20}$/.test(c.phone) && c.phone.replace(/\D/g, '').length >= 6)) &&
          (!c.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)),
      )
      if (op === 'create') db.customers.unshift({ ...c, id: id(), createdAt: Date.now() })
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
    const lines = prepare(db, d)
    const order: Order = {
      id: 'SO-' + id().slice(0, 8).toUpperCase() + '-' + db.orders.length,
      customerId: c.id,
      customerName: c.name,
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

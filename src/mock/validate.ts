import { validateExtension } from '../v2/validate'
import { type DB, maxQty, skuKey } from '../domain/model'
function strings(...args: unknown[]) {
  return args.every((x) => typeof x === 'string')
}
function validTime(t: number) {
  return Number.isSafeInteger(t) && t > 0 && t < 8640000000000000
}
function index<T extends { id: string }>(rows: T[]) {
  if (!Array.isArray(rows) || !rows.every((x) => x && strings(x.id) && !!x.id))
    throw Error('invalid')
  const ids = new Set(rows.map((x) => x.id))
  if (ids.size !== rows.length) throw Error('duplicate')
  return ids
}
// Reject malformed snapshots before they reach charts, edit forms or route guards.
export function valid(db: DB) {
  if (!validateExtension(db)) return false
  const products = index(db.products),
    customers = index(db.customers),
    roles = index(db.roles),
    users = index(db.users)
  const orders = index(db.orders)
  const skuSet = new Set<string>()
  for (const p of db.products) {
    if (typeof p.sku !== 'string' || !skuKey(p.sku) || skuSet.has(skuKey(p.sku))) return false
    skuSet.add(skuKey(p.sku))
  }
  const shipments = new Map<string, Map<string, number>>()
  const paths = {
    pending: 'pending',
    shipped: 'pending,shipped',
    done: 'pending,shipped,done',
    cancelled: 'pending,cancelled',
  } as const
  index(db.logs)
  const balances = new Map<string, number>()
  for (const m of [...db.logs].reverse()) {
    const k = JSON.stringify([m.productId, m.warehouse || 'SZ'])
    if (
      !products.has(m.productId) ||
      !validTime(m.time) ||
      !users.has(m.actor) ||
      !Number.isSafeInteger(m.delta) ||
      m.before !== (balances.get(k) ?? 0) ||
      m.after !== m.before + m.delta ||
      m.after < 0
    )
      return false
    if (
      ![
        'in',
        'out',
        'initial',
        'ship',
        'receive',
        'back',
        'refund',
        'transferIn',
        'transferOut',
        'gain',
        'loss',
      ].includes(m.type) ||
      !m.delta ||
      ['out', 'ship', 'back', 'loss', 'transferOut'].includes(m.type) !== m.delta < 0
    )
      return false
    if (m.type === 'ship') {
      if (!orders.has(m.source)) return false
      const rows = shipments.get(m.source) ?? new Map<string, number>()
      if (rows.has(m.productId)) return false
      rows.set(m.productId, -m.delta)
      shipments.set(m.source, rows)
    }
    balances.set(k, m.after)
  }
  return (
    db.users.some((u) => u.id === 'admin' && u.active && u.roleId === 'admin') &&
    db.roles.every(
      (r) => strings(r.name) && Array.isArray(r.permissions) && strings(...r.permissions),
    ) &&
    db.users.every(
      (u) =>
        typeof u.active === 'boolean' &&
        Number.isInteger(u.avatar) &&
        strings(u.name) &&
        roles.has(u.roleId),
    ) &&
    db.products.every(
      (p) =>
        typeof p.active === 'boolean' &&
        strings(p.name, p.sku) &&
        [0, 1, 2, 3, 4].includes(p.category) &&
        Number.isSafeInteger(p.priceFen) &&
        p.priceFen > 0 &&
        Number.isSafeInteger(p.threshold) &&
        p.threshold >= 0 &&
        p.stock === Object.values(p.bins ?? { SZ: p.stock }).reduce((a, b) => a + b, 0) &&
        (db.v2?.books.warehouses ?? [{ id: 'SZ' }]).every(
          (w) =>
            (p.bins?.[w.id] ?? (!p.bins && w.id === 'SZ' ? p.stock : 0)) ===
            (balances.get(JSON.stringify([p.id, w.id])) ?? 0),
        ),
    ) &&
    db.customers.every((c) => strings(c.name, c.phone, c.email) && validTime(c.createdAt)) &&
    db.orders.every(
      (o) =>
        customers.has(o.customerId) &&
        strings(o.customerName) &&
        Array.isArray(o.events) &&
        Object.hasOwn(paths, o.status) &&
        o.events.map((e) => e.status).join(',') === paths[o.status] &&
        o.events.every((e) => validTime(e.time) && users.has(e.actor)) &&
        o.events.at(-1)?.status === o.status &&
        Array.isArray(o.lines) &&
        o.lines.length &&
        new Set(o.lines.map((l) => l.productId)).size === o.lines.length &&
        (o.status === 'shipped' || o.status === 'done'
          ? shipments.get(o.id)?.size === o.lines.length &&
            o.lines.every((l) => shipments.get(o.id)?.get(l.productId) === l.qty)
          : !shipments.has(o.id)) &&
        Number.isSafeInteger(o.totalFen) &&
        o.lines.every(
          (l) =>
            strings(l.name, l.sku) &&
            products.has(l.productId) &&
            Number.isSafeInteger(l.qty) &&
            l.qty > 0 &&
            l.qty <= maxQty &&
            l.priceFen > 0 &&
            Number.isSafeInteger(l.priceFen) &&
            [0, 1, 2, 3, 4].includes(l.category),
        ) &&
        o.totalFen === o.lines.reduce((v, l) => v + l.qty * l.priceFen, 0),
    )
  )
}

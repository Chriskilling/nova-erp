import type { DB } from '../domain/model'
function strings(...args: unknown[]) {
  return args.every((x) => typeof x === 'string')
}
function validTime(t: number) {
  return Number.isSafeInteger(t) && t > 0 && t < 8640000000000000
}
function index<T extends { id: string }>(rows: T[]) {
  if (!Array.isArray(rows) || !rows.every((x) => x && strings(x.id))) throw Error('invalid')
  const ids = new Set(rows.map((x) => x.id))
  if (ids.size !== rows.length) throw Error('duplicate')
  return ids
}
// Reject malformed snapshots before they reach charts, edit forms or route guards.
export function valid(db: DB) {
  const products = index(db.products),
    customers = index(db.customers),
    roles = index(db.roles),
    users = index(db.users)
  index(db.orders)
  index(db.logs)
  const balances = new Map<string, number>()
  for (const m of [...db.logs].reverse()) {
    if (
      !products.has(m.productId) ||
      !validTime(m.time) ||
      !users.has(m.actor) ||
      !Number.isSafeInteger(m.delta) ||
      m.before !== (balances.get(m.productId) ?? 0) ||
      m.after !== m.before + m.delta ||
      m.after < 0
    )
      return false
    balances.set(m.productId, m.after)
  }
  return (
    db.users.some((u) => u.id === 'admin' && u.active && u.roleId === 'admin') &&
    db.roles.every(
      (r) => strings(r.name) && Array.isArray(r.permissions) && strings(...r.permissions),
    ) &&
    db.users.every((u) => strings(u.name) && roles.has(u.roleId)) &&
    db.products.every(
      (p) =>
        strings(p.name, p.sku) &&
        [0, 1, 2, 3, 4].includes(p.category) &&
        Number.isSafeInteger(p.priceFen) &&
        p.priceFen > 0 &&
        Number.isSafeInteger(p.threshold) &&
        p.threshold >= 0 &&
        p.stock === (balances.get(p.id) ?? 0),
    ) &&
    db.customers.every((c) => strings(c.name, c.phone, c.email) && validTime(c.createdAt)) &&
    db.orders.every(
      (o) =>
        customers.has(o.customerId) &&
        strings(o.customerName) &&
        Array.isArray(o.events) &&
        o.events.length &&
        o.events.every((e) => validTime(e.time) && users.has(e.actor)) &&
        o.events.at(-1)?.status === o.status &&
        Array.isArray(o.lines) &&
        o.lines.length &&
        o.lines.every(
          (l) =>
            products.has(l.productId) &&
            Number.isSafeInteger(l.qty) &&
            l.qty > 0 &&
            Number.isSafeInteger(l.priceFen) &&
            [0, 1, 2, 3, 4].includes(l.category),
        ) &&
        o.totalFen === o.lines.reduce((v, l) => v + l.qty * l.priceFen, 0),
    )
  )
}

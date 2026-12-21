import type { DB } from '../domain/model'
export function allowed(db: DB, id: string, key: string) {
  const u = db.users.find((x) => x.id === id && x.active),
    r = db.roles.find((x) => x.id === u?.roleId)
  return (
    !!r && (r.id === 'admin' || key === 'settings' || key === 'home' || r.permissions.includes(key))
  )
}
export function visible(db: DB, id: string, owner = 'admin') {
  const u = db.users.find((x) => x.id === id),
    r = db.roles.find((x) => x.id === u?.roleId)
  return (
    !!u?.active &&
    !!r &&
    (r.id === 'admin' ||
      !r.scope ||
      r.scope === 'all' ||
      id === owner ||
      (r.scope === 'dept' && !!u.dept && db.users.some((x) => x.id === owner && u.dept === x.dept)))
  )
}
export function project(db: DB, id: string): DB {
  if (!id || !db.v2) return db
  const v = db.v2,
    can = (k: string) => allowed(db, id, k)
  const orders = can('orders') ? db.orders.filter((o) => visible(db, id, o.events[0].actor)) : []
  const customers = can('customers') ? db.customers.filter((c) => visible(db, id, c.owner)) : []
  const orderIds = new Set(orders.map((o) => o.id)),
    customerIds = new Set(customers.map((c) => c.id))
  const docs = v.docs.filter(
    (d) =>
      (can(d.kind) || can('approval.decide') || (can('approval') && d.owner === id)) &&
      visible(db, id, d.owner) &&
      (d.kind !== 'refund' || orderIds.has(d.source)) &&
      (d.kind !== 'back' || v.docs.some((p) => p.id === d.source && visible(db, id, p.owner))),
  )
  const known = new Set([...docs, ...orders].map((x) => x.id))
  const receipts = v.receipts.filter((r) => known.has(r.doc)),
    receiptIds = new Set(receipts.map((r) => r.id))
  const scopedLogs = db.logs.filter((l) =>
    l.type === 'ship'
      ? known.has(l.source)
      : l.type === 'receive'
        ? receiptIds.has(l.source)
        : ['initial', 'in', 'out'].includes(l.type) || known.has(l.source),
  )
  return {
    ...db,
    logs: scopedLogs,
    orders,
    customers,
    v2: {
      ...v,
      docs,
      receipts,
      messages: v.messages.filter(
        (m) =>
          m.actor === id &&
          can(m.page) &&
          (m.page === 'bulletins' || m.page === 'inventory' || known.has(m.source)),
      ),
      audit: v.audit.filter(
        (a) =>
          (a.actor === id || can('audit') || can('sessions')) &&
          (!a.source.match(/^(SO|PO|RT|TR|CT|PR)-/) || known.has(a.source)),
      ),
      follow: v.follow.filter((f) => customerIds.has(f.customer)),
    },
  }
}

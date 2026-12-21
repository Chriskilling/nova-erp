import { hierarchy } from './hierarchy'
import type { DB } from '../domain/model'
import { books, kinds, type Doc, type Approval } from './schema'

// Replay every round so a damaged snapshot cannot silently authorize a receipt.
function validHistory(d: Doc) {
  if (!Array.isArray(d.history) || d.history[0]?.op !== 'draft') return false
  let approval: Approval = 'draft'
  let round = 0
  let terminal = false
  let receipts = 0
  for (const h of d.history) {
    if (terminal || !Number.isSafeInteger(h.time) || !h.actor) return false
    switch (h.op) {
      case 'draft':
      case 'submit':
        if (h.actor !== d.owner || !['draft', 'withdrawn', 'rejected'].includes(approval))
          return false
        if (h.op === 'submit') round++
        approval = h.op === 'draft' ? 'draft' : 'review'
        break
      case 'withdraw':
        if (approval !== 'review' || h.actor !== d.owner) return false
        approval = 'withdrawn'
        break
      case 'approve':
      case 'reject':
        if (approval !== 'review' || h.actor === d.owner) return false
        approval = h.op === 'approve' ? 'approved' : 'rejected'
        break
      case 'cancel':
        if (approval === 'review' || receipts || d.state !== 'cancelled') return false
        terminal = true
        break
      case 'execute':
        if (approval !== 'approved' || d.kind === 'purchase' || d.state !== 'closed') return false
        terminal = true
        break
      case 'receive':
        if (approval !== 'approved' || d.kind !== 'purchase') return false
        receipts++
        break
      default:
        return false
    }
    if (h.round !== round) return false
  }
  return (
    approval === d.approval &&
    round === d.round &&
    (terminal || (receipts ? ['partial', 'closed'].includes(d.state) : d.state === 'open'))
  )
}
export function validateExtension(db: DB) {
  const v = db.v2
  if (!v) return true
  if (
    (db.revision !== undefined && typeof db.revision !== 'string') ||
    (db.updatedAt !== undefined && !Number.isSafeInteger(db.updatedAt))
  )
    return false
  if (
    db.users.some(
      (u) =>
        (u.dept && !v.books.departments.some((d) => d.id === u.dept)) ||
        (u.job && !v.books.jobs.some((j) => j.id === u.job)),
    )
  )
    return false
  const unique = (rows: { id: string }[]) =>
    Array.isArray(rows) &&
    rows.every((x) => x && typeof x.id === 'string' && !!x.id) &&
    new Set(rows.map((x) => x.id)).size === rows.length
  if (
    v.version !== 2 ||
    ![v.docs, v.messages, v.follow, v.audit, v.receipts, ...books.map((b) => v.books[b])].every(
      unique,
    )
  )
    return false
  for (const rows of [v.books.departments, v.books.categories]) {
    if (hierarchy(rows).length !== rows.length) return false
  }
  const sites = new Set(v.books.warehouses.map((w) => w.id)),
    products = new Set(db.products.map((p) => p.id))
  if (
    !sites.has('SZ') ||
    !db.products.every(
      (p) =>
        p.bins &&
        Object.entries(p.bins).every(([w, n]) => sites.has(w) && Number.isSafeInteger(n) && n >= 0),
    )
  )
    return false
  const users = new Set(db.users.map((u) => u.id)),
    customers = new Set(db.customers.map((c) => c.id))
  const strings = (...args: unknown[]) => args.every((a) => typeof a === 'string')
  const timed = (x: { actor: string; time: number }) =>
    users.has(x.actor) && Number.isSafeInteger(x.time)
  if (
    v.messages.some(
      (m) => !timed(m) || typeof m.read !== 'boolean' || !strings(m.page, m.body, m.source, m.type),
    ) ||
    v.audit.some((a) => !timed(a) || !strings(a.action, a.source, a.summary)) ||
    v.follow.some(
      (f) => !timed(f) || !customers.has(f.customer) || !strings(f.note, f.via, f.next),
    ) ||
    books.some((b) =>
      v.books[b].some((x) => typeof x.active !== 'boolean' || !strings(x.name, x.code)),
    )
  )
    return false
  const optional = (...args: unknown[]) =>
    args.every((a) => a === undefined || typeof a === 'string')
  if (
    db.roles.some((r) => r.scope !== undefined && !['self', 'dept', 'all'].includes(r.scope)) ||
    db.users.some((u) => !optional(u.username, u.phone) || ![0, 1, 2].includes(u.avatar)) ||
    db.customers.some(
      (c) =>
        (c.owner && !users.has(c.owner)) ||
        !optional(c.code, c.note, c.contact, c.kind, c.origin, c.level),
    ) ||
    db.orders.some(
      (o) => !optional(o.contact, o.address, o.tracking, o.carrier, o.creator, o.note),
    ) ||
    db.logs.some((l) => !strings(l.reason, l.source) || !optional(l.sku, l.name)) ||
    db.products.some(
      (p) =>
        !optional(p.brand, p.group, p.code, p.spec, p.unit) ||
        (p.buy !== undefined && (!Number.isSafeInteger(p.buy) || p.buy < 0)),
    ) ||
    books.some((b) =>
      v.books[b].some(
        (x) =>
          !optional(
            x.parent,
            x.phone,
            x.address,
            x.email,
            x.note,
            x.en,
            x.icon,
            x.contact,
            x.level,
          ),
      ),
    )
  )
    return false
  const receiptCounts = new Map<string, number>()
  const warehouse = new Map(db.orders.map((o) => [o.id, o.warehouse]))
  if (db.orders.some((o) => !sites.has(o.warehouse!))) return false
  const moves = new Map<string, number>()
  for (const l of db.logs) {
    if (!sites.has(l.warehouse!) || (l.type === 'ship' && warehouse.get(l.source) !== l.warehouse))
      return false
    if (!['initial', 'ship', 'in', 'out'].includes(l.type)) {
      const key = [l.source, l.warehouse, l.productId].join('|')
      if (moves.has(key)) return false
      moves.set(key, l.delta)
    }
  }
  const match = (doc: string, wh: string, id: string, n: number) => {
    if (!n) return true
    const key = [doc, wh, id].join('|')
    return moves.get(key) === n && moves.delete(key)
  }
  const docs = new Map(v.docs.map((d) => [d.id, d]))
  const received = new Map<string, number>(),
    returns = new Map<string, number>()
  const sales = new Map(db.orders.map((o) => [o.id, o]))
  for (const g of [...v.receipts].reverse()) {
    if (!timed(g)) return false
    receiptCounts.set(g.doc, (receiptCounts.get(g.doc) ?? 0) + 1)
    const d = docs.get(g.doc)
    if (
      !d ||
      d.kind !== 'purchase' ||
      !g.lines.some((l) => l.qty > 0) ||
      !Number.isSafeInteger(g.time)
    )
      return false
    for (const l of g.lines) {
      const key = g.doc + '|' + l.productId
      if (
        !Number.isSafeInteger(l.qty) ||
        l.qty < 0 ||
        !d.lines.some((x) => x.productId === l.productId && x.priceFen === l.priceFen) ||
        !match(g.id, d.warehouse, l.productId, l.qty)
      )
        return false
      const cumulative = (received.get(key) || 0) + l.qty
      if (l.received !== cumulative || !strings(l.name, l.sku)) return false
      received.set(key, cumulative)
    }
  }
  for (const d of v.docs) {
    if (
      !users.has(d.owner) ||
      !d.history.every(timed) ||
      !Number.isSafeInteger(d.created) ||
      !strings(d.note, d.source, d.partner, d.eta) ||
      (d.kind === 'refund' && !warehouse.has(d.source)) ||
      (d.kind === 'back' && docs.get(d.source)?.kind !== 'purchase') ||
      !kinds.includes(d.kind) ||
      !sites.has(d.warehouse) ||
      !d.lines.length ||
      new Set(d.lines.map((l) => l.productId)).size !== d.lines.length ||
      !['open', 'partial', 'closed', 'cancelled'].includes(d.state) ||
      !['review', 'draft', 'rejected', 'withdrawn', 'approved'].includes(d.approval)
    )
      return false
    const done = d.state === 'closed'
    if (
      !validHistory(d) ||
      done !== !!d.completed ||
      (done && d.completed !== d.history.at(-1)?.time) ||
      (d.kind === 'purchase' &&
        d.history.filter((h) => h.op === 'receive').length !== (receiptCounts.get(d.id) ?? 0))
    )
      return false
    if (d.kind === 'transfer' && (d.to === d.warehouse || !sites.has(d.to))) return false
    if (
      d.kind === 'purchase' &&
      (!v.books.suppliers.some((s) => s.id === d.vendor) ||
        done !== d.lines.every((l) => l.received === l.qty) ||
        (d.state !== 'partial' && !done && d.lines.some((l) => l.received)))
    )
      return false
    for (const l of d.lines) {
      const id = l.productId
      if (
        !strings(l.sku, l.name) ||
        !Number.isSafeInteger(l.book) ||
        !Number.isSafeInteger(l.received) ||
        !products.has(id) ||
        !Number.isSafeInteger(l.qty) ||
        l.qty < (d.kind === 'counting' ? 0 : 1) ||
        !Number.isSafeInteger(l.priceFen) ||
        l.priceFen < 0
      )
        return false
      if (
        d.kind === 'purchase' &&
        (l.received !== (received.get(d.id + '|' + id) || 0) || l.received > l.qty)
      )
        return false
      if (d.kind === 'back' || d.kind === 'refund') {
        const source = d.kind === 'back' ? docs.get(d.source) : sales.get(d.source)
        const original = source?.lines.find((x) => x.productId === id)
        if (
          !original ||
          source?.warehouse !== d.warehouse ||
          original.priceFen !== l.priceFen ||
          l.qty > ('received' in original ? original.received : original.qty) ||
          ('status' in source && source.status !== 'done')
        )
          return false
      }
      if (!done) continue
      if (
        d.kind === 'transfer' &&
        (!match(d.id, d.warehouse, id, -l.qty) || !match(d.id, d.to, id, l.qty))
      )
        return false
      if (d.kind === 'counting' && !match(d.id, d.warehouse, id, l.qty - l.book)) return false
      if (d.kind === 'back' || d.kind === 'refund') {
        const sale = d.kind === 'refund',
          key = d.source + '|' + id,
          n = (returns.get(key) || 0) + l.qty
        const source = sale ? sales.get(d.source) : docs.get(d.source)
        const x = source?.lines.find((i) => i.productId === id)
        if (
          !x ||
          source?.warehouse !== d.warehouse ||
          x.priceFen !== l.priceFen ||
          n > ('received' in x ? x.received : x.qty) ||
          !match(d.id, d.warehouse, id, sale ? l.qty : -l.qty)
        )
          return false
        returns.set(key, n)
      }
    }
  }
  return !moves.size
}

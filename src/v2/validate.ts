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
  for (const g of v.receipts) {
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
      received.set(key, (received.get(key) || 0) + l.qty)
    }
  }
  for (const d of v.docs) {
    if (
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
        d.history.filter((h) => h.op === 'receive').length !==
          v.receipts.filter((g) => g.doc === d.id).length)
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
        const source = sale
          ? db.orders.find((o) => o.id === d.source && o.status === 'done')
          : docs.get(d.source)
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

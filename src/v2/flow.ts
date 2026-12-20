import { localId, maxQty, type DB } from '../domain/model'
import { check, balance, move } from '../domain/commands'
import { allowed, visible } from './access'
import { kinds, type Doc, type Kind, type Part } from './schema'
export const number = (prefix: string) =>
  prefix + '-' + localId().replaceAll('-', '').slice(0, 16).toUpperCase()
export const total = (lines: Part[]) => lines.reduce((a, l) => a + l.priceFen * l.qty, 0)
export const stockVersion = (db: DB, id: string, w: string) =>
  db.logs.find((m) => m.productId === id && m.warehouse === w)?.id || ''
export function original(db: DB, k: Kind, source: string) {
  if (k === 'refund') {
    const o = db.orders.find((o) => o.id === source && o.status === 'done')
    return (
      o && {
        warehouse: o.warehouse || 'SZ',
        partner: o.customerName,
        owner: o.events[0].actor,
        lines: o.lines,
      }
    )
  }
  const o = db.v2!.docs.find(
    (d) => d.kind === 'purchase' && d.id === source && d.lines.some((l) => l.received),
  )
  return (
    o && {
      warehouse: o.warehouse,
      partner: o.partner,
      owner: o.owner,
      lines: o.lines.map((l) => ({ ...l, qty: l.received })),
    }
  )
}
export const returned = (db: DB, source: string, id: string) =>
  db
    .v2!.docs.filter((d) => d.source === source && d.state === 'closed')
    .reduce((n, d) => n + (d.lines.find((l) => l.productId === id)?.qty ?? 0), 0)
export interface Request {
  op: string
  id?: string
  draft?: Doc
  note?: string
  amounts?: number[]
  round?: number
  token?: string
}
const editable = (d: Doc) =>
  d.state === 'open' && ['draft', 'withdrawn', 'rejected'].includes(d.approval)
export function flow(db: DB, action: string, r: Request, actor: string, time = Date.now()) {
  const v = db.v2!,
    [module, permission] = action.split('.'),
    { op } = r
  const d = v.docs.find((x) => x.id === r.id)
  const k = (d?.kind || module) as Kind
  const review = op === 'approve' || op === 'reject'
  check(
    kinds.includes(k) &&
      action ===
        (review
          ? 'approval.decide'
          : k + (['execute', 'receive'].includes(op) ? '.execute' : '.create')) &&
      allowed(db, actor, action),
    'forbidden',
  )
  const warehouse = (id: string) =>
    check(
      v.books.warehouses.some((w) => w.id === id && w.active),
      'blocked',
    )
  const product = (id: string) => {
    const p = db.products.find((p) => p.id === id)
    check(p)
    return p
  }
  function log(x: Doc) {
    x.history.push({
      actor,
      time,
      op,
      note: r.note?.trim() || '',
      round: x.round,
    })
    return x
  }
  function source(x: Doc) {
    const origin = original(db, k, x.source)
    check(
      origin &&
        allowed(db, actor, k === 'refund' ? 'orders' : 'purchase') &&
        visible(db, actor, origin.owner),
      'forbidden',
    )
    for (const l of x.lines) {
      const old = origin.lines.find((i) => i.productId === l.productId)
      check(old && old.qty >= l.qty + returned(db, x.source, l.productId), 'over')
      l.priceFen = old.priceFen
      l.sku = old.sku
      l.name = old.name
    }
    x.partner = origin.partner
    x.warehouse = origin.warehouse
  }
  if (op === 'draft') {
    const a = r.draft
    check(a && (!r.id || (d && d.owner === actor && editable(d))), 'conflict')
    const x: Doc = {
      id:
        d?.id ||
        number(
          {
            purchase: 'PO',
            back: 'PR',
            refund: 'RT',
            transfer: 'TR',
            counting: 'CT',
          }[k],
        ),
      owner: actor,
      kind: k,
      created: d?.created || time,
      warehouse: a.warehouse,
      to: k === 'transfer' ? a.to : '',
      vendor: k === 'purchase' ? a.vendor : '',
      source: k === 'refund' || k === 'back' ? a.source : '',
      eta: k === 'purchase' ? a.eta : '',
      note: a.note?.trim() || '',
      partner: '',
      approval: 'draft',
      state: 'open',
      round: d?.round || 0,
      history: d?.history || [],
      lines: [],
    }
    if (k === 'purchase') {
      const partner = v.books.suppliers.find((s) => s.id === x.vendor && s.active)
      check(partner && x.eta)
      x.partner = partner.name
    }
    if (k === 'transfer') {
      warehouse(x.to)
      check(x.to !== x.warehouse)
    }
    check(
      a.lines.length && new Set(a.lines.map((l) => l.productId)).size === a.lines.length,
      'duplicate',
    )
    x.lines = a.lines.map((l) => {
      const p = product(l.productId)
      check(Number.isSafeInteger(l.qty) && l.qty <= maxQty && l.qty >= (k === 'counting' ? 0 : 1))
      if (k === 'purchase') check(p.active && Number.isSafeInteger(l.priceFen) && l.priceFen > 0)
      const book = balance(p, x.warehouse),
        version = stockVersion(db, p.id, x.warehouse)
      if (k === 'counting') check(l.book === book && l.version === version, 'stale')
      if (k === 'transfer') check(l.qty <= book, 'stockError')
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        priceFen: k === 'purchase' ? l.priceFen : 0,
        qty: l.qty,
        book,
        version,
        received: 0,
      }
    })
    if (k === 'back' || k === 'refund') {
      check(x.note)
      source(x)
    }
    warehouse(x.warehouse)
    check(Number.isSafeInteger(total(x.lines)))
    if (d) Object.assign(d, x)
    else v.docs.unshift(x)
    return log(x)
  }
  check(d && visible(db, actor, d.owner) && !['closed', 'cancelled'].includes(d.state), 'conflict')
  if (k === 'refund' || k === 'back') {
    const o = original(db, k, d.source)
    check(o && visible(db, actor, o.owner), 'forbidden')
  }
  if (permission === 'create')
    check(actor === d.owner || (actor === 'admin' && op === 'cancel'), 'forbidden')
  if (op === 'submit') {
    warehouse(d.warehouse)
    if (k === 'transfer') warehouse(d.to)
    if (k === 'purchase')
      check(
        v.books.suppliers.some((x) => x.id === d.vendor && x.active),
        'blocked',
      )
    check(editable(d), 'conflict')
    check(
      db.users.some((u) => {
        if (
          u.id === actor ||
          !allowed(db, u.id, 'approval') ||
          !allowed(db, u.id, 'approval.decide') ||
          !visible(db, u.id, d.owner)
        )
          return false
        if (k !== 'back' && k !== 'refund') return true
        const origin = original(db, k, d.source)
        return (
          !!origin &&
          visible(db, u.id, origin.owner) &&
          (k !== 'refund' || allowed(db, u.id, 'orders'))
        )
      }),
      'noReviewer',
    )
    d.round++
    d.approval = 'review'
  } else if (op === 'withdraw') {
    check(d.approval === 'review')
    d.approval = 'withdrawn'
  } else if (review) {
    check(actor !== d.owner, 'noSelf')
    check(d.approval === 'review' && r.round === d.round, 'conflict')
    check(op === 'approve' || r.note?.trim())
    d.approval = op === 'approve' ? 'approved' : 'rejected'
  } else if (op === 'cancel') {
    check(d.state === 'open' && d.approval !== 'review')
    d.state = 'cancelled'
  } else {
    check(
      d.approval === 'approved' && op === (k === 'purchase' ? 'receive' : 'execute'),
      'conflict',
    )
    warehouse(d.warehouse)
    if (k === 'transfer') warehouse(d.to)
    if (k === 'refund' || k === 'back') source(d)
    const receipt = number('GR')
    if (k === 'purchase') {
      check(r.token === d.history.length.toString(), 'conflict')
      check(r.amounts?.length === d.lines.length && r.amounts.some((n) => n > 0))
    }
    const plan = d.lines.map((l, i) => {
      const p = product(l.productId),
        n = balance(p, d.warehouse),
        qty = k === 'purchase' ? r.amounts![i] : l.qty
      check(Number.isSafeInteger(qty) && qty >= 0)
      if (k === 'purchase') check(qty + l.received <= l.qty, 'over')
      if (k === 'transfer' || k === 'back') check(n >= qty, 'stockError')
      if (k === 'counting')
        check(l.book === n && l.version === stockVersion(db, p.id, d.warehouse), 'stale')
      return { p, l, n, qty }
    })
    for (const { p, n, l, qty } of plan) {
      const delta = k === 'counting' ? qty - n : k === 'transfer' || k === 'back' ? -qty : qty
      if (delta)
        move(
          db,
          p,
          k === 'counting'
            ? delta < 0
              ? 'loss'
              : 'gain'
            : k === 'purchase'
              ? 'receive'
              : k === 'transfer'
                ? 'transferOut'
                : k,
          delta,
          actor,
          k === 'purchase' ? receipt : d.id,
          d.note,
          d.warehouse,
          time,
        )
      if (k === 'transfer') move(db, p, 'transferIn', qty, actor, d.id, d.note, d.to, time)
      if (k === 'purchase') l.received += qty
    }
    if (k === 'purchase')
      v.receipts.unshift({
        id: receipt,
        doc: d.id,
        time,
        actor,
        lines: plan.map(({ l, qty }) => ({ ...l, qty })),
      })
    d.state = k === 'purchase' && d.lines.some((l) => l.received < l.qty) ? 'partial' : 'closed'
    if (d.state === 'closed') d.completed = time
  }
  return log(d)
}

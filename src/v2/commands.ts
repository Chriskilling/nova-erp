import {lowStock} from '../domain/model'
import { businessError } from '../errors'
import { check, mutate } from '../domain/commands'
import { type DB, type User, localId } from '../domain/model'
import { flow, number, type Request } from './flow'
import { books, kinds, type Book, type RecordRow } from './schema'
import { allowed, visible, project } from './access'
export function audit(
  db: DB,
  actor: string,
  action: string,
  source = '',
  summary = '',
  time = Date.now(),
) {
  db.v2!.audit.unshift({ id: localId(), actor, action, source, summary, time })
}
export function notify(
  db: DB,
  page: string,
  type: string,
  source: string,
  body: string,
  target: (id: string) => boolean,
  time = Date.now(),
) {
  for (const u of db.users)
    if (allowed(db, u.id, page) && allowed(db, u.id, 'inbox') && target(u.id))
      db.v2!.messages.unshift({
        id: localId(),
        actor: u.id,
        page,
        type,
        source,
        body,
        read: false,
        time,
      })
}
function master(db: DB, b: Book, op: string, r: RecordRow,time:number) {
  const v = db.v2!,
    rows = v.books[b],
    old = rows.find((i) => i.id === r.id)
  check(op === 'create' || old, 'conflict')
  check(b !== 'navigation' || (op === 'edit' && old && r.code === old.code), 'blocked')
  if (b === 'navigation')
    check(
      !r.parent &&
        (!r.icon ||
          ['Grid', 'Box', 'Goods', 'Document', 'Setting', 'User', 'Lock'].includes(r.icon)),
    )
  if (op !== 'create' && (op === 'delete' || !r.active)) {
    const id = r.id
    if (b === 'warehouses')
      check(
        id !== 'SZ' &&
          !db.products.some((p) => p.bins?.[id]) &&
          !db.orders.some((o) => o.warehouse === id && o.status === 'pending') &&
          !v.docs.some(
            (d) => [d.to, d.warehouse].includes(id) && ['open', 'partial'].includes(d.state),
          ),
        'blocked',
      )
    if (b === 'departments' || b === 'jobs')
      check(!db.users.some((u) => (b === 'jobs' ? u.job : u.dept) === id), 'blocked')
    if (b === 'dictionary' && rows.some((x) => x.id === r.parent && x.id === id))
      throw businessError('blocked')
    if (b === 'categories' || b === 'departments' || b === 'dictionary')
      check(!rows.some((i) => i.parent === id), 'blocked')
    if (op === 'delete') {
      if (b === 'warehouses')
        check(
          !db.logs.some((l) => l.warehouse === id) &&
            !v.docs.some((d) => [d.to, d.warehouse].includes(id)) &&
            !db.orders.some((o) => o.warehouse === id),
          'blocked',
        )
      if (b === 'suppliers')
        check(!v.docs.some((d) => d.kind === 'purchase' && d.vendor === id), 'blocked')
      if (b === 'categories' || b === 'brands')
        check(!db.products.some((p) => (b === 'brands' ? p.brand : p.group) === id), 'blocked')
      rows.splice(rows.indexOf(old!), 1)
      return
    }
  }
  check(r.code.trim() && (b === 'navigation' || r.name.trim()))
  if (b === 'navigation') check(!['home', 'navigation'].includes(r.id) || r.active, 'blocked')
  check(!rows.some((x) => x !== old && x.code.toUpperCase() === r.code.toUpperCase()), 'duplicate')
  if (b === 'dictionary') {
    check(
      ['origin', 'level', 'via', 'carrier', 'kind', 'type'].includes(r.parent || '') ||
        rows.some((x) => x.active && x.parent === 'type' && x.id === r.parent && x.id !== r.id),
    )
    if (rows.some((x) => x.parent === r.id)) check(r.parent === 'type', 'blocked')
  }
  if (['categories', 'departments'].includes(b)) {
    let id = r.parent
    const seen = new Set([r.id])
    while (id) {
      check(!seen.has(id), 'blocked')
      seen.add(id)
      const p = rows.find((x) => x.id === id)
      check(p?.active)
      id = p.parent
    }
  }
  if (b === 'bulletins' && r.active && !old?.active) r.created = time
  if (old) Object.assign(old, r)
  else rows.unshift({ ...r, id: number(b.slice(0, 2).toUpperCase()), created: time })
  if (b === 'bulletins') {
    v.messages = v.messages.filter((m) => m.source !== r.id || m.page !== 'bulletins')
    const x = old || rows[0]
    if (x.active) notify(db, b, b, x.id, x.name, () => true,time)
  }
}
export function perform(
  db: DB,
  action: string,
  payload: unknown,
  actor: string,
  time = Date.now(),
) {
  const v = db.v2!,
    [scope, op] = action.split('.')
  check(allowed(db, actor, action), 'forbidden')
  let source = '',
    summary = '',
    record = action
  const head = db.logs[0]?.id
  if (op === 'export') {
    summary = String(Number(payload) || 0)
  } else if (kinds.some((k) => k === scope) || action === 'approval.decide') {
    const r = payload as Request,
      d = flow(db, action, r, actor, time)
    source = d.id
    summary = d.state + ' · ' + d.lines.reduce((n, l) => l.qty + n, 0)
    record = d.kind + '.' + r.op
    if (r.op === 'submit')
      notify(
        db,
        'approval',
        d.kind,
        d.id,
        'review',
        (id) => id !== actor && allowed(db, id, 'approval.decide') && visible(db, id, d.owner),
        time,
      )
    if (r.op === 'approve' || r.op === 'reject')
      notify(
        db,
        d.kind,
        d.approval,
        d.id,
        d.kind,
        (id) => id === d.owner || (r.op === 'approve' && allowed(db, id, d.kind + '.execute')),
        time,
      )
  } else if (books.some((b) => b === scope)) {
    const row = payload as RecordRow
    master(db, scope as Book, op, row,time)
    source = row.code
  } else if (action === 'inbox.read') {
    const ids = new Set(
      project(db, actor)
        .v2!.messages.filter((x) => !payload || x.id === payload)
        .map((x) => x.id),
    )
    for (const m of v.messages) if (ids.has(m.id)) m.read = true
    return
  } else if (
    action === 'customers.edit' &&
    payload &&
    typeof payload === 'object' &&
    'customer' in payload
  ) {
    const f = payload as (typeof v.follow)[number]
    check(
      f.note.trim() && db.customers.some((c) => c.id === f.customer && visible(db, actor, c.owner)),
      'forbidden',
    )
    v.follow.unshift({ ...f, id: localId(), actor, time })
    source = f.customer
  } else if (['products.create', 'products.import'].includes(action) && Array.isArray(payload)) {
    const combos = new Set(db.products.filter((p) => p.spec).map((p) => p.code + '|' + p.spec))
    for (const p of payload) {
      if (p.spec) {
        const key = (p.code || 'SP-' + p.sku) + '|' + p.spec
        check(!combos.has(key), 'duplicate')
        combos.add(key)
      }
      if (p.openingSite)
        check(
          v.books.warehouses.some((w) => w.active && w.id === p.openingSite),
          'blocked',
        )
      if (p.brand)
        check(
          v.books.brands.some((w) => w.active && w.id === p.brand),
          'blocked',
        )
    }
    mutate(db, 'products.import', payload, actor)
    summary = String(payload.length)
  } else if (action === 'products.edit' && Array.isArray(payload)) {
    for (const r of payload) {
      const p = db.products.find((i) => i.id === r.id)
      check(p)
      p.active = !!r.active
      p.updated = time
    }
    summary = String(payload.length)
  } else if (action === 'users.edit' && Array.isArray(payload)) {
    for (const id of payload as string[]) {
      const u = db.users.find((u) => u.id === id)
      check(u && id !== actor && id !== 'admin', 'blocked')
      u.active = !u.active
    }
  } else {
    const r = payload as {
      id?: string
      customerId?: string
      owner?: string
      productId?: string
      sku?: string
    }
    source = typeof payload === 'string' ? payload : r.id || r.sku || r.productId || ''
    if (scope === 'orders' && op !== 'create')
      check(
        db.orders.some((o) => o.id === source && visible(db, actor, o.events[0].actor)),
        'forbidden',
      )
    if (action === 'orders.create')
      check(
        db.customers.some((c) => c.id === r.customerId && visible(db, actor, c.owner)),
        'forbidden',
      )
    if (scope === 'customers') {
      if (op !== 'create')
        check(
          db.customers.some((c) => c.id === source && visible(db, actor, c.owner)),
          'forbidden',
        )
      if (r.owner)
        check(visible(db, actor, r.owner) && db.users.some((u) => u.id === r.owner), 'forbidden')
      if (op === 'delete') check(!v.follow.some((f) => f.customer === source), 'blocked')
    }
    if (action === 'products.delete')
      check(
        !v.docs.some((d) => d.lines.some((l) => (payload as string[]).includes(l.productId))),
        'blocked',
      )
    if (scope === 'users') {
      const u = payload as User
      if (op === 'create') u.created = time
      if (u.username)
        check(!db.users.some((x) => x.id !== u.id && x.username === u.username), 'duplicate')
      if (u.dept) check(v.books.departments.some((x) => x.active && x.id === u.dept))
      if (u.job) check(v.books.jobs.some((x) => x.active && x.id === u.job))
    }
    if (action === 'products.create' || action === 'products.edit') {
      const p = payload as DB['products'][number]
      check(
        !p.spec ||
          !p.code ||
          !db.products.some((x) => x.id !== p.id && x.code === p.code && x.spec === p.spec),
        'duplicate',
      )
      check(p.buy === undefined || (Number.isSafeInteger(p.buy) && p.buy >= 0))
    }
    mutate(db, action, payload, actor)
    if (action === 'products.create') source = db.products[0].sku
    if (action === 'customers.create') source = db.customers[0].id
    if (scope === 'inventory' && db.logs[0]?.id !== head) {
      source = db.logs[0].id
      summary = [db.logs[0].warehouse, db.logs[0].sku, db.logs[0].delta].join(' · ')
    }
    if (action === 'orders.create') {
      source = db.orders[0].id
      notify(
        db,
        'orders',
        'pending',
        source,
        'orders',
        (id) => allowed(db, id, 'orders.ship') && visible(db, id, actor),
      )
    }
    if (Array.isArray(payload)) summary = String(payload.length)
  }
  for (const l of db.logs) {
    if (l.id === head) break
    const p = db.products.find((x) => x.id === l.productId)!
    if (
      !['transferIn', 'transferOut'].includes(l.type) &&
      p.stock - l.delta > p.threshold &&
      lowStock(p)
    )
      notify(db, 'inventory', 'low', p.sku, l.warehouse!, () => true, time)
  }
  audit(db, actor, record, source, summary, time)
}

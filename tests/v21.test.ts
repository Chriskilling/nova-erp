import { it, expect } from 'vitest'
import { auth } from '../src/auth'
import { pack, unpack } from '../src/backup'
import { fresh, dbKey, read, save } from '../src/v2/storage'
import { project } from '../src/v2/access'
import { seed } from '../src/mock/seed'
import { perform } from '../src/v2/commands'
import { valid } from '../src/mock/validate'
import { day, stats } from '../src/domain/model'
import { businessRows, initial, queryRows, queries } from '../src/services'
import { total } from '../src/v2/flow'
it('filters disabled identities, including restored sessions', () => {
  const d = fresh()
  expect(auth.choices(d)).toHaveLength(6)
  d.users[1].active = false
  expect(auth.choices(d)).toHaveLength(5)
  expect(() => auth.require(d, 'sales')).toThrow('forbidden')
  expect(auth.match('admin', 'nova2026')).toBeUndefined()
  expect(auth.match('admin', 'wrong')).toBe('password')
})
it('reconciles balances, rolling dates, receipts, notifications and list totals', () => {
  const db = fresh(),
    v = db.v2!
  expect(valid(db)).toBe(true)
  expect(db.orders.at(-1)!.events[0].time).toBeLessThan(Date.now() - 90 * day)
  expect(v.docs.some((d) => d.state === 'partial')).toBe(true)
  expect(v.docs.some((d) => d.kind === 'purchase' && d.approval === 'review')).toBe(true)
  for (const p of db.products) {
    expect(p.stock).toBe(Object.values(p.bins!).reduce((a, b) => a + b, 0))
    expect(p.stock).toBe(
      db.logs.filter((m) => m.productId === p.id).reduce((a, m) => a + m.delta, 0),
    )
  }
  for (const u of auth.choices(db)) {
    const d = project(db, u.id)
    expect(queries.unread(d).every((m) => m.actor === u.id)).toBe(true)
    expect(businessRows(d, 'inventory', { ...initial(), status: 'low' })).toHaveLength(
      stats(d, 30).low.length,
    )
    expect(businessRows(d, 'orders', { ...initial(), status: 'pending' })).toHaveLength(
      d.orders.filter((o) => o.status === 'pending').length,
    )
  }
  const result = queryRows(
    db.products,
    {
      filters: true,
      page: 2,
      pageSize: 5,
      sort: { value: (p) => p.priceFen, locale: 'en', direction: 1 },
    },
    (p, v) => p.active === v,
  )
  expect(result.items).toHaveLength(5)
  expect(result.total).toBe(db.products.filter((p) => p.active).length)
})
it('rejects malformed, oversized, newer, duplicate, orphan and unbalanced archives', () => {
  const d = fresh(),
    raw = pack(d),
    archive = JSON.parse(raw)
  expect(unpack(raw).db.orders).toEqual(d.orders)
  expect(unpack(raw).db.users[0].phone).toBeUndefined()
  for (const text of [
    '{',
    ' '.repeat(8 * 1024 * 1024 + 1),
    JSON.stringify({ ...archive, schemaVersion: 3 }),
  ])
    expect(() => unpack(text)).toThrow()
  for (const change of [
    (x: typeof d) => x.customers.splice(0, 1),
    (x: typeof d) => x.orders.push(x.orders[0]),
    (x: typeof d) => x.products[0].stock++,
    (x: typeof d) => (x.v2!.messages[0].actor = 'missing'),
    (x: typeof d) => (x.users[0].active = 1 as unknown as boolean),
    (x: typeof d) => (x.v2!.docs[0].history[0].actor = 'missing'),
  ]) {
    const copy = structuredClone(d)
    change(copy)
    expect(() => unpack(JSON.stringify({ ...archive, payload: copy }))).toThrow()
  }
})
it('preserves failed migration and quota writes, never regenerates corrupt snapshots', () => {
  let raw = JSON.stringify(seed())
  const storage = {
    getItem: (k: string) => (k === dbKey ? raw : null),
    setItem: () => {
      throw new DOMException('full', 'QuotaExceededError')
    },
  } as unknown as Storage
  const old = raw
  expect(() => read(storage)).toThrow(expect.objectContaining({ code: 'MIGRATION_FAILED' }))
  expect(raw).toBe(old)
  expect(() => save(fresh(), storage)).toThrow(expect.objectContaining({ code: 'STORAGE_QUOTA' }))
  raw = '{'
  expect(() => read(storage)).toThrow(expect.objectContaining({ code: 'DATA_CORRUPTED' }))
  expect(raw).toBe('{')
})
it('one SKU and customer: purchase 5000, gross 800, refund 240, net 560', () => {
  const db = fresh(),
    p = db.products[24],
    v = db.v2!,
    base = p.stock,
    prior = stats(db, 30).total,
    logs = db.logs.length
  const customer = () =>
    db.orders
      .filter((o) => o.customerId === 'C1' && o.status === 'done')
      .reduce((s, o) => s + o.totalFen, 0)
  const previous = customer()
  function make(kind: 'purchase' | 'refund', owner: string, source = '', qty = 100) {
    perform(
      db,
      kind + '.create',
      {
        op: 'draft',
        draft: {
          warehouse: 'SZ',
          vendor: 'suppliers0',
          source,
          note: '包装破损',
          eta: '2030-01-01',
          lines: [{ productId: p.id, qty, priceFen: 5000 }],
        },
      },
      owner,
    )
    const { id } = v.docs[0]
    perform(db, kind + '.create', { op: 'submit', id }, owner)
    perform(db, 'approval.decide', { op: 'approve', id, round: 1 }, 'chief')
    return id
  }
  const po = make('purchase', 'buyer')
  for (const [amount, token] of [
    [60, '3'],
    [40, '4'],
  ])
    perform(
      db,
      'purchase.execute',
      { id: po, op: 'receive', token, amounts: [amount] },
      'warehouse',
    )
  expect(v.receipts.filter((g) => g.doc === po).reduce((a, g) => a + total(g.lines), 0)).toBe(
    500000,
  )
  expect(v.docs[0].state).toBe('closed')
  p.priceFen = 8000
  perform(db, 'orders.create', { customerId: 'C1', lines: [{ productId: p.id, qty: 10 }] }, 'sales')
  const order = db.orders[0]
  perform(db, 'orders.ship', order.id, 'warehouse')
  perform(db, 'orders.complete', order.id, 'sales')
  const id = make('refund', 'sales', order.id, 3)
  perform(db, 'refund.execute', { id, op: 'execute' }, 'warehouse')
  expect(customer() - previous).toBe(80000)
  const refund = total(v.docs[0].lines)
  expect(refund).toBe(24000)
  expect(stats(db, 30).total - prior - refund).toBe(56000)
  expect(p.stock).toBe(base + 93)
  expect(db.logs.slice(0, db.logs.length - logs).map((m) => m.delta)).toEqual([3, -10, 40, 60])
  expect(valid(db)).toBe(true)
})

it('migrates custom V1 customer IDs without synthesizing a numeric contact', () => {
  const db = seed()
  db.customers.push({ ...db.customers[0], id: 'custom-ab93', name: '松桥商行', contact: '叶岚' })
  const map = new Map([[dbKey, JSON.stringify(db)]])
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => map.set(k, v),
  } as unknown as Storage
  const migrated = read(storage)
  expect(migrated.customers.at(-1)?.contact).toBe('叶岚')
  expect(map.get(dbKey + '.backup')).toBe(JSON.stringify(db))
  expect(read(storage).revision).toBe(migrated.revision)
})

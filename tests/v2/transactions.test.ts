import { hierarchy } from '../../src/v2/hierarchy'
import { it, expect } from 'vitest'
import { seed } from '../../src/mock/seed'
import { fresh, save, read, dbKey } from '../../src/v2/storage'
import { perform } from '../../src/v2/commands'
import { valid } from '../../src/mock/validate'
import { total, stockVersion } from '../../src/v2/flow'
import { project } from '../../src/v2/access'
import type { Kind } from '../../src/v2/schema'
const setup = () => {
  const db = fresh(),
    v = db.v2!,
    p = db.products[24],
    run = (key: string, r: unknown, actor = 'admin') => perform(db, key, r, actor)
  function make(kind: Kind, qty: number, owner: string, source = '', w = 'SZ') {
    run(
      kind + '.create',
      {
        op: 'draft',
        draft: {
          warehouse: w,
          to: 'GZ',
          vendor: 'suppliers0',
          source,
          eta: '2030-01-01',
          note: 'test',
          lines: [
            {
              productId: p.id,
              qty,
              priceFen: 5000,
              book: p.bins![w],
              version: stockVersion(db, p.id, w),
            },
          ],
        },
      },
      owner,
    )
    const d = v.docs[0]
    run(kind + '.create', { op: 'submit', id: d.id }, owner)
    return d
  }
  const approve = (id: string, u = 'chief') =>
    run('approval.decide', { op: 'approve', id, round: 1 }, u)
  return { db, p, v, run, make, approve }
}
it('validates generated snapshot and V1 migration before replacing storage', () => {
  const map = new Map<string, string>(),
    s = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, val: string) => map.set(k, val),
    } as unknown as Storage
  const d = fresh()
  expect(valid(d)).toBe(true)
  console.log('bytes', new TextEncoder().encode(JSON.stringify(d)).length)
  save(d, s)
  expect(read(s)).toEqual(d)
  const old = JSON.stringify(seed())
  map.set(dbKey, old)
  const fail = {
    ...s,
    setItem: (k: string, v: string) => {
      if (k === dbKey) throw Error()
      map.set(k, v)
    },
  }
  expect(() => read(fail)).toThrow()
  expect(map.get(dbKey)).toBe(old)
  expect(read(s).v2?.version).toBe(2)
  expect(map.get(dbKey + '.backup')).toBe(old)
  expect(read(s).orders).toEqual(read(s).orders)
  expect(map.size).toBe(2)
})
it('B F procurement authorizations, amounts, retries and returns', () => {
  const { db, p, v, make, approve, run } = setup(),
    stock = p.stock,
    d = make('purchase', 100, 'buyer'),
    id = d.id
  expect(() => approve(id, 'buyer')).toThrow()
  approve(id)
  expect(() => approve(id)).toThrow()
  expect(p.stock).toBe(stock)
  const receive = (n: number, token: string) =>
    run('purchase.execute', { op: 'receive', id, amounts: [n], token }, 'warehouse')
  receive(60, '3')
  expect(p.stock).toBe(stock + 60)
  expect(d.state).toBe('partial')
  expect(() => receive(40, '3')).toThrow()
  expect(() => receive(41, '4')).toThrow()
  receive(40, '4')
  expect(d.state).toBe('closed')
  expect(p.stock).toBe(stock + 100)
  expect(() => receive(1, '5')).toThrow()
  expect(v.receipts.filter((r) => r.doc === id).reduce((n, r) => n + total(r.lines), 0)).toBe(
    500000,
  )
  const back = make('back', 99, 'buyer', id)
  approve(back.id)
  run('back.execute', { op: 'execute', id: back.id }, 'warehouse')
  expect(() => make('back', 2, 'buyer', id)).toThrow()
  expect(valid(db)).toBe(true)
})
it('C D conserve units, block self, replay and stale counts', () => {
  const { db, p, run, make, approve } = setup()
  const adjust = (w: string, target: number) => {
    const q = target - (p.bins?.[w] || 0)
    if (q)
      run(q > 0 ? 'inventory.in' : 'inventory.out', {
        productId: p.id,
        qty: Math.abs(q),
        warehouse: w,
        reason: 'test',
      })
  }
  adjust('SZ', 500)
  adjust('GZ', 200)
  const d = make('transfer', 100, 'admin')
  expect(() => approve(d.id, 'admin')).toThrow('noSelf')
  approve(d.id)
  const exec = (id: string, k = 'transfer') =>
    run(k + '.execute', { op: 'execute', id }, 'warehouse')
  exec(d.id)
  expect(p.bins).toMatchObject({ SZ: 400, GZ: 300 })
  expect(p.stock).toBe(700)
  expect(db.logs.filter((m) => m.source === d.id)).toHaveLength(2)
  expect(() => exec(d.id)).toThrow()
  adjust('SZ', 100)
  const c = make('counting', 95, 'warehouse')
  approve(c.id)
  exec(c.id, 'counting')
  expect(db.logs[0].delta).toBe(-5)
  expect(p.bins!.SZ).toBe(95)
  const stale = make('counting', 93, 'warehouse')
  approve(stale.id)
  adjust('SZ', 94)
  adjust('SZ', 95)
  expect(() => exec(stale.id, 'counting')).toThrow('stale')
  expect(valid(db)).toBe(true)
})
it('A E sales, scope, snapshotted returns', () => {
  const { db, p, run, make, approve } = setup()
  p.priceFen = 8000
  const stock = p.stock
  run('orders.create', { customerId: 'C1', lines: [{ productId: p.id, qty: 10 }] }, 'sales')
  const o = db.orders[0]
  expect(p.stock).toBe(stock)
  run('orders.ship', o.id, 'warehouse')
  expect(() => run('orders.ship', o.id, 'warehouse')).toThrow()
  run('orders.complete', o.id, 'sales')
  p.priceFen = 42
  const r = make('refund', 3, 'sales', o.id)
  approve(r.id)
  run('refund.execute', { op: 'execute', id: r.id }, 'warehouse')
  expect(p.stock).toBe(stock - 7)
  expect(o.totalFen - total(r.lines)).toBe(56000)
  expect(() => make('refund', 8, 'sales', o.id)).toThrow('over')
  db.roles.find((r) => r.id === 'sales')!.scope = 'self'
  expect(project(db, 'staff0').orders).toHaveLength(0)
  expect(valid(db)).toBe(true)
})

it('withdraw, reject, revise and retain approval rounds, no available reviewer', () => {
  const { make, run, db, approve } = setup(),
    d = make('purchase', 5, 'buyer'),
    id = d.id
  const submit = () => run('purchase.create', { op: 'submit', id }, 'buyer')
  expect(submit).toThrow()
  run('purchase.create', { op: 'withdraw', id }, 'buyer')
  expect(() => approve(id)).toThrow()
  submit()
  expect(() => approve(id)).toThrow()
  run('approval.decide', { op: 'reject', id, round: 2, note: 'revise' }, 'chief')
  const draft = structuredClone(d)
  draft.lines[0].qty = 8
  run('purchase.create', { op: 'draft', id, draft }, 'buyer')
  for (const u of db.users) if (u.id === 'chief' || u.id === 'admin') u.active = false
  expect(submit).toThrow('noReviewer')
  db.users.find((u) => u.id === 'admin')!.active = true
  submit()
  run('approval.decide', { op: 'approve', id, round: 3 }, 'admin')
  expect(d.history.map((h) => h.op)).toEqual([
    'draft',
    'submit',
    'withdraw',
    'submit',
    'reject',
    'draft',
    'submit',
    'approve',
  ])
  expect(d.history[4].note).toBe('revise')
  expect(d.lines[0].qty).toBe(8)
})
it('transaction guards against shortages and out-of-scope references', () => {
  const { make, run, db, p, approve } = setup()
  const d = make('transfer', p.stock, 'warehouse')
  approve(d.id)
  run('inventory.out', { productId: p.id, qty: 1, reason: 'out' })
  const before = JSON.stringify(db)
  expect(() => run('transfer.execute', { op: 'execute', id: d.id }, 'warehouse')).toThrow(
    'stockError',
  )
  expect(JSON.stringify(db)).toBe(before)
  const u = db.users.find((u) => u.id === 'staff0')!
  db.roles.find((x) => x.id === u.roleId)!.scope = 'self'
  expect(project(db, u.id).customers).toHaveLength(0)
  expect(() =>
    run('orders.create', { customerId: 'C1', lines: [{ productId: p.id, qty: 1 }] }, u.id),
  ).toThrow('forbidden')
  expect(() => run('orders.cancel', db.orders[0].id, u.id)).toThrow('forbidden')
  expect(() => run('warehouses.delete', db.v2!.books.warehouses[0])).toThrow('blocked')
})
it('protects hierarchy, role scopes, receipts and ledger corruption', () => {
  const { db, v, run } = setup()
  expect(() =>
    run('departments.edit', {
      ...v.books.departments[0],
      parent: 'departments1',
    }),
  ).toThrow('blocked')
  expect(() => run('departments.delete', v.books.departments[0])).toThrow('blocked')
  const sales = db.roles.find((x) => x.id === 'sales')!
  sales.scope = 'dept'
  expect(project(db, 'staff0').orders.length).toBeGreaterThan(0)
  db.users.find((x) => x.id === 'staff0')!.dept = 'departments3'
  expect(project(db, 'staff0').orders).toHaveLength(0)
  const warehouse = structuredClone(db)
  warehouse.logs[0].warehouse = 'invalid'
  expect(valid(warehouse)).toBe(false)
  v.receipts[0].lines[0].qty++
  expect(valid(db)).toBe(false)
})
it('read flags are isolated and stable across reads', () => {
  const { run, db, v } = setup()
  const before = v.messages.length
  run('inbox.read', '', 'chief')
  expect(project(db, 'chief').v2!.messages.every((m) => m.read)).toBe(true)
  expect(project(db, 'admin').v2!.messages.some((m) => !m.read)).toBe(true)
  expect(v.messages.length).toBe(before)
})

import { headers, validateRows } from '../../src/import/sheet'
it('imports the extended template into the selected warehouse and reconciles opening balances', () => {
  const { db, run, v } = setup()
  const [row] = validateRows(
    [
      headers(true),
      ['A', '000003', '音频设备', 80, 12, 5, '上架', 'GZ', 50, '件', 'SP-A', '银色', 'BR-100'],
    ],
    db.products,
    v.books,
  )
  expect(row.errors.filter(Boolean)).toEqual([])
  run('products.import', [row.product])
  const item = db.products.find((p) => p.sku === '000003')!
  expect(item.bins?.GZ).toBe(12)
  expect(item.buy).toBe(5000)
  expect(db.logs.find((l) => l.productId === item.id)?.warehouse).toBe('GZ')
  expect(valid(db)).toBe(true)
})

it('keeps destination and vendor specific to each kind and rejects tampered approval rounds', () => {
  const { db, v } = setup()
  expect(v.docs.every((d) => d.kind === 'transfer' || !d.to)).toBe(true)
  expect(v.docs.every((d) => d.kind === 'purchase' || !d.vendor)).toBe(true)
  const doc = v.docs.find((d) => d.state === 'closed')!
  doc.history.find((h) => h.op === 'submit')!.round++
  expect(valid(db)).toBe(false)
})

it('traverses nested departments, respects sibling order and rejects cyclic stored data', () => {
  const { db, v } = setup()
  const rows = v.books.departments
  rows[2].parent = rows[1].id
  rows[3].parent = rows[2].id
  rows[4].sort = -1
  expect(hierarchy(rows)[1].x.id).toBe(rows[4].id)
  expect(hierarchy(rows, rows[1].id).map(({ x }) => x.id)).toEqual([rows[2].id, rows[3].id])
  expect(valid(db)).toBe(true)
  rows[1].parent = rows[3].id
  expect(valid(db)).toBe(false)
})

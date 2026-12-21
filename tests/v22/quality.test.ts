import { describe, it, expect } from 'vitest'
import { fresh, upgrade } from '../../src/v2/storage'
import { stockState, lowStock } from '../../src/domain/model'
import { auth } from '../../src/auth'
import { workItems } from '../../src/v2/tasks'
describe('sandbox', () => {
  const now = Date.parse('2026-11-04T16:00:01+08:00'),
    db = fresh(now)
  it('orders events and ties receipts and shipments to stock movements', () => {
    const extension = db.v2!
    for (const doc of extension.docs) {
      const history = doc.history.map((event) => event.time)
      expect(history).toEqual([...history].sort((a, b) => a - b))
      expect(doc.created).toBeLessThanOrEqual(history[0])
      expect(history.at(-1)).toBeLessThanOrEqual(now)
    }
    for (const receipt of extension.receipts) {
      const order = extension.docs.find((d) => d.id === receipt.doc)!
      expect(receipt.time).toBeGreaterThanOrEqual(order.created)
      for (const line of receipt.lines) {
        expect(
          db.logs.some(
            (log) =>
              log.source === receipt.id &&
              log.type === 'receive' &&
              log.productId === line.productId &&
              log.delta === line.qty &&
              log.time === receipt.time,
          ),
        ).toBe(true)
      }
    }
    for (const sale of db.orders) {
      const times = sale.events.map((event) => event.time)
      expect(times).toEqual([...times].sort((a, b) => a - b))
      expect(times.at(-1)).toBeLessThanOrEqual(now)
      const shipped = sale.events.find((event) => event.status === 'shipped')
      if (shipped)
        for (const line of sale.lines) {
          expect(
            db.logs.some(
              (log) =>
                log.source === sale.id &&
                log.type === 'ship' &&
                log.productId === line.productId &&
                log.delta === -line.qty &&
                log.time === shipped.time,
            ),
          ).toBe(true)
        }
    }
  })
  it('limits new unread notices without rewriting a saved inbox', () => {
    for (const u of db.users)
      expect(db.v2!.messages.filter((m) => m.actor === u.id && !m.read).length).toBeLessThanOrEqual(
        5,
      )
    const copy = structuredClone(db)
    copy.v2!.messages.forEach((m) => (m.read = false))
    expect(upgrade(structuredClone(copy))).toEqual(copy)
  })
  it('honors local thresholds and warehouse overrides', () => {
    const product = { stock: 7, threshold: 7 }
    expect(stockState(product)).toBe('low')
    expect(stockState({ ...product, stock: 0 })).toBe('empty')
    expect(lowStock(product, 8)).toBe(false)
  })
  it('links authorized shipments only', () => {
    expect(workItems(db, 'observer', () => false, [])).toHaveLength(0)
    const tasks = workItems(db, 'warehouse', (k) => k === 'orders.ship', [])
    expect(tasks.length).toBeGreaterThan(0)
    expect(
      tasks.every((t) => t.url === '/orders/' + t.id && t.label.includes('·') && t.time <= now),
    ).toBe(true)
  })
  it('removes disabled identities from shortcuts and login', () => {
    const copy = structuredClone(db)
    expect(auth.choices(copy)).toHaveLength(6)
    copy.users.find((u) => u.id === 'buyer')!.active = false
    expect(auth.choices(copy)).toHaveLength(5)
    expect(() => auth.require(copy, 'buyer')).toThrow()
  })
})

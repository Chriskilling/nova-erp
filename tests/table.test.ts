import { expect, it, vi } from 'vitest'
import { move, normalize, ordered, persist, restore, storageKey } from '../src/table/config'
const cols = [{ key: 'sku', required: true }, { key: 'name' }, { key: 'price' }]
it('reconciles config, protects the identity and clamps stale widths', () => {
  const p = normalize(cols, {
    density: 'slow',
    columns: [
      { key: 'deleted' },
      { key: 'sku', visible: false, width: 3 },
      { key: 'sku' },
      { key: 'price', pin: 'bad', width: 720 },
    ],
  })
  expect(p.density).toBe('normal')
  expect(p.columns.map((c) => c.key)).toEqual(['sku', 'price', 'name'])
  expect(p.columns[0]).toMatchObject({ visible: true, width: 96 })
  expect(p.columns[1]).toMatchObject({ pin: 'none', width: 520 })
})
it('moves within pin regions only', () => {
  const p = normalize(cols)
  p.columns[0].pin = 'right'
  expect(move(p.columns, 'sku', 'name')).toBe(false)
  expect(move(p.columns, 'price', 'name')).toBe(true)
  expect(ordered(p.columns).map((c) => c.key)).toEqual(['price', 'name', 'sku'])
})
it('persists per user and view, handles corruption and restores defaults', () => {
  const map = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => map.set(k, v),
    getItem: (k: string) => map.get(k),
    removeItem: (k: string) => map.delete(k),
  })
  try {
    const k = storageKey('admin', 'products'),
      p = normalize(cols)
    p.density = 'compact'
    p.columns[1].visible = false
    persist(k, p)
    expect(restore(cols, k)).toEqual(p)
    for (const key of [storageKey('admin', 'orders'), storageKey('sales', 'products')])
      expect(restore(cols, key)).toEqual(normalize(cols))
    persist(k, null)
    expect(map.size).toBe(0)
    map.set(k, 'not JSON')
    expect(restore(cols, k)).toEqual(normalize(cols))
  } finally {
    vi.unstubAllGlobals()
  }
})

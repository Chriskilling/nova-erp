import { it, expect, vi } from 'vitest'
import write from 'write-excel-file/node'
import { readSheet } from 'read-excel-file/node'
import { guardWorkbook, validateRows, columns } from '../src/import/sheet'
import { seed } from '../src/mock/seed'
import { mutate } from '../src/domain/commands'
import { allowed, submit, dbKey } from '../src/api'
import { stats } from '../src/domain/model'
import { valid } from '../src/mock/validate'
const line = ['A', '000781', '音频设备', 80, 12, 15, '上架']
it('round trips a real workbook with text SKUs and correct source rows', async () => {
  const buf = await write([columns[0], line, [], ['B', 'D-1', 'Audio', 0, 1.5, -1, 'yes']]).toBuffer()
  guardWorkbook(buf)
  const data = await readSheet(buf)
  const results = validateRows(data, [])
  expect(results[0].product?.sku).toBe('000781')
  expect(results[1].errors[0]).toContain('空行')
  expect(results[2].row).toBe(4)
  expect(results[2].errors.filter(Boolean)).toHaveLength(4)
  expect(() => validateRows([[...columns[0]].reverse(), line], [])).toThrow()
  expect(() => guardWorkbook(new Uint8Array([1]))).toThrow()
})
it('rejects both duplicates, imports only valid lines and posts opening balance', () => {
  const db = seed(),
    before = stats(db, 30)
  const rows = validateRows(
    [
      columns[1],
      line,
      ['B', 'nv-1001', ...line.slice(2)],
      ['C', 'abc', ...line.slice(2)],
      ['D', 'ABC', ...line.slice(2)],
      ['E', 111, ...line.slice(2)],
    ],
    db.products,
  )
  expect(rows.filter((r) => r.errors[1])).toHaveLength(4)
  mutate(
    db,
    'products.import',
    rows.flatMap((r) => (r.product ? [r.product] : [])),
    'admin',
  )
  expect(db.logs[0].after).toBe(12)
  expect(stats(db, 30).stock).toBe(before.stock + 12)
  expect(stats(db, 30).low).toHaveLength(before.low.length + 1)
  expect(valid(db)).toBe(true)
  expect(allowed(db, 'sales', 'products.import')).toBe(false)
})
it('validates the entire batch before mutation and rolls back failed storage', async () => {
  const db = seed(),
    baseline = JSON.stringify(db)
  const product = validateRows([columns[0], line], [])[0].product!
  expect(() =>
    mutate(db, 'products.import', [product, { ...product, sku: 'NV-1001' }], 'admin'),
  ).toThrow('duplicate')
  expect(JSON.stringify(db)).toBe(baseline)
  const storage = {
    getItem: (key: string) => (key === dbKey ? baseline : null),
    setItem: vi.fn(() => {
      throw Error('quota')
    }),
  }
  vi.stubGlobal('localStorage', storage)
  try {
    await expect(submit('products.import', 'admin', [product])).rejects.toThrow('saveError')
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    await expect(submit('products.import', 'sales', [product])).rejects.toThrow('forbidden')
    expect(storage.setItem).toHaveBeenCalledTimes(1)
  } finally {
    vi.unstubAllGlobals()
  }
})
it('revalidates corrected error files with diagnostic columns and enforces sheet size', () => {
  const header = [...columns[0], '原始行号', '错误字段', '错误原因']
  expect(validateRows([header, [...line, 7, '商品单价', 'old']], [])[0].product?.priceFen).toBe(8000)
  expect(() => validateRows([columns[0], ...Array.from({ length: 1001 }, () => line)], [])).toThrow()
  expect(
    validateRows([columns[0], ['包', 'bad@sku', '出行箱包', 8, 0, 0, '下架']], [])[0].product,
  ).toBeUndefined()
})

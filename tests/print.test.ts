import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { seed } from '../src/mock/seed'
import { mutate } from '../src/domain/commands'
import { layout } from '../src/print/layout'
import { createPdf } from '../src/print/pdf'
import { PDFDocument } from 'pdf-lib'
it('prints original values, preserves line totals and creates A4 bytes', async () => {
  const db = seed(),
    p = db.products[1]
  mutate(
    db,
    'orders.create',
    { customerId: 'C0', note: '交付测试', lines: [{ productId: p.id, qty: 2 }] },
    'admin',
  )
  const order = db.orders[0]
  expect(order.totalFen).toBe(p.priceFen * 2)
  p.priceFen = 1
  p.name = 'renamed'
  const pages = layout(order, db, true)
  expect(pages).toHaveLength(1)
  expect(JSON.stringify(pages)).not.toContain('renamed')
  expect(JSON.stringify(pages)).toContain('交付测试')
  expect(JSON.stringify(layout(order, db, false))).not.toContain(order.contact)
  const bytes = await createPdf(
    pages,
    readFileSync('node_modules/@expo-google-fonts/noto-sans-sc/400Regular/NotoSansSC_400Regular.ttf'),
  )
  const pdf = await PDFDocument.load(bytes)
  expect(pdf.getPage(0).getWidth()).toBeCloseTo(595.28)
  expect(pdf.getPage(0).getHeight()).toBeCloseTo(841.89)
})
it.each([1, 10, 30, 100])('paginates %i rows without an empty page', (n) => {
  const d = seed(),
    o = d.orders[0]
  o.lines = Array.from({ length: n }, (_, i) => ({
    ...o.lines[0],
    name: '长'.repeat(i % 5 === 0 ? 60 : 5),
  }))
  const pages = layout(o, d, true)
  expect(pages.reduce((s, p) => s + p.rows, 0)).toBe(n)
  expect(pages.every((p) => p.rows > 0 && p.marks.every((m) => m.y < 842))).toBe(true)
})

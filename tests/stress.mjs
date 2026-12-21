// Test fixture only. Mutates an isolated, freshly generated DB.
export function expand(db) {
  while (db.products.length < 1000) {
    const id = 'B' + db.products.length
    db.products.push({ ...db.products[0], id, sku: id, code: id, bins: { SZ: 0 }, stock: 0 })
  }
  while (db.orders.length < 5000)
    db.orders.unshift({ ...db.orders[0], id: 'S-' + db.orders.length })
  const p = db.products.at(-1)
  while (db.logs.length < 10000) {
    db.logs.unshift({
      ...db.logs.at(-1),
      id: 'L' + db.logs.length,
      productId: p.id,
      name: p.name,
      sku: p.sku,
      type: 'in',
      before: p.stock,
      after: p.stock + 1,
      delta: 1,
    })
    p.bins.SZ = ++p.stock
  }

  return db
}

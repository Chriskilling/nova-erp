import { day, type DB } from '../domain/model'
export function seed(now = Date.now(), expanded = false): DB {
  const db: DB = {
    products: [],
    customers: [],
    orders: [],
    logs: [],
    roles: [
      { id: 'admin', name: 'Admin', permissions: ['*'] },
      {
        id: 'sales',
        name: 'Sales',
        permissions: [
          'dashboard',
          'products',
          'inventory',
          'orders',
          'orders.create',
          'orders.cancel',
          'orders.complete',
          'orders.export',
          'orders.print',
          'orders.pdf',
          'customers',
          'customers.create',
          'customers.edit',
          'customers.delete',
          'settings',
        ],
      },
      {
        id: 'warehouse',
        name: 'Warehouse',
        permissions: [
          'inventory',
          'inventory.in',
          'inventory.out',
          'logs',
          'products',
          'orders',
          'orders.ship',
          'settings',
        ],
      },
    ],
    users: ['admin', 'sales', 'warehouse'].map((roleId, i) => ({
      id: roleId,
      name: ['林知远', '周宁', '沈星'][i],
      roleId,
      active: true,
      avatar: i,
    })),
  }
  const names = [
    'Arc 无线耳机',
    'Flow 机械键盘',
    'Beam 桌面灯',
    'Metro 通勤包',
    'Volt 移动电源',
    'Sonic 蓝牙音箱',
    'Orbit 无线鼠标',
    'Halo 氛围灯',
    'Base 收纳包',
    'Link 扩展坞',
  ]
  for (let i = 0; i < (expanded ? 150 : 60); i++) {
    const stock = i < 60 && i % 11 === 0 ? i % 9 : 35 + ((i * 137) % 420)
    db.products.push({
      id: 'P' + i,
      name:
        names[i % 10] +
        ' ' +
        [
          'Pro',
          'Air',
          'Max',
          'S',
          'Lite',
          'Mini',
          'Neo',
          'Plus',
          'Studio',
          'Flex',
          'Essential',
          'Go',
          'One',
          'Prime',
          'Air 2',
        ][Math.floor(i / 10)],
      sku: 'NV-' + (1001 + i),
      stock,
      priceFen: [499, 369, 199, 269, 159, 599, 229, 329, 129, 289][i % 10] * 100,
      threshold: 10,
      image: i % 5,
      category: i % 5,
      active: i % 19 !== 18,
    })
  }
  for (let i = 0; i < (expanded ? 80 : 40); i++)
    db.customers.push({
      id: 'C' + i,
      name:
        ['云栖', '星屿', '远川', '澄光', '松墨', '南汀', '栖木', '雾蓝', '岚图', '鹿原'][i % 10] +
        ['科技', '商贸', '设计', '零售', '实业', '网络', '文化', '供应链'][Math.floor(i / 10)],
      phone: '1000000' + (1000 + i),
      email: 'contact' + i + '@example.invalid',
      createdAt: now - (110+(i*17)%550) * day,
    })
  for (let i = 0; i < (expanded ? 320 : 180); i++) {
    const p = db.products[i >= 180 ? 60 + ((i * 7) % 90) : i % 3 ? (i * 7) % 17 : (i * 13) % 60],
      c = db.customers[(i * 7) % db.customers.length],
      qty = 2 + ((i * 17 + i * i) % 13),
      t = now - (i===0?0:(i * (expanded ? 0.3 : 0.49) + 0.01) * day)
    const status =
        i >= 180
          ? 'done'
          : i % 13 === 0
            ? 'pending'
            : i % 17 === 1
              ? 'shipped'
              : i % 19 === 2
                ? 'cancelled'
                : 'done',
      id = 'SO-' + (260918 - i)
    const ship = status === 'shipped' || status === 'done'
    db.orders.push({
      id,
      customerId: c.id,
      customerName: c.name,
      contact: c.phone,
      creator: db.users[1].name,
      totalFen: qty * p.priceFen,
      status,
      lines: [
        {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          priceFen: p.priceFen,
          qty,
          category: p.category,
        },
      ],
      events: [{ status: 'pending', time: t, actor: 'sales' }],
    })
    const events = db.orders[i].events
    const order = db.orders[i]
    // Include repeat customers buying complementary items. Build opening balances backwards.
    if (status === 'done' && i % 4 === 0) {
      const extra = db.products[(i * 11 + 3) % db.products.length]
      if (extra.id !== p.id) {
        const count = 1 + (i % 3)
        order.lines.push({
          productId: extra.id,
          name: extra.name,
          sku: extra.sku,
          priceFen: extra.priceFen,
          qty: count,
          category: extra.category,
        })
        order.totalFen += extra.priceFen * count
      }
    }
    if (ship) {
      events.push({ status: 'shipped', time: t + 300000, actor: 'warehouse' })
      for (const [j, line] of order.lines.entries()) {
        const product = db.products.find((x) => x.id === line.productId)!
        db.logs.push({
          id: 'M' + i + '-' + j,
          productId: product.id,
          type: 'ship',
          delta: -line.qty,
          before: product.stock + line.qty,
          after: product.stock,
          time: t + 300000,
          actor: 'warehouse',
          source: id,
          reason: '',
        })
        product.stock += line.qty
      }
    }
    if (status === 'done' || status === 'cancelled')
      events.push({ status, time: t + 600000, actor: 'sales' })
  }
  for (const p of db.products)
    db.logs.push({
      id: 'I' + p.id,
      productId: p.id,
      type: 'initial',
      delta: p.stock,
      before: 0,
      after: p.stock,
      time: now - 100 * day,
      actor: 'admin',
      source: '',
      reason: '',
    })
  for (const m of db.logs.slice().reverse())
    db.products.find((p) => p.id === m.productId)!.stock = m.after
  return db
}

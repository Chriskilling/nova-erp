import { Fault, fault } from '../errors'
import { localId } from '../domain/model'
import { valid } from '../mock/validate'
import { seed } from '../mock/seed'
import { type DB, menus } from '../domain/model'
import { books, main, type Extension, type Book, type RecordRow, rights, extras } from './schema'
import { demo } from './demo'
export const dbKey = 'nova.db.v1'
export function upgrade(db: DB, fresh = false, now=Date.now()) {
  if (db.v2) {
    if (db.v2.version !== 2) throw Error('invalid')
    return db
  }
  if (!valid(db)) throw Error('invalid')
  const v: Extension = {
    version: 2,
    books: Object.fromEntries(books.map((b) => [b, [] as RecordRow[]])) as Extension['books'],
    docs: [],
    receipts: [],
    audit: [],
    messages: [],
    follow: [],
  }
  db.v2 = v
  function add(b: Book, names: string, ids: string[] = []) {
    v.books[b] = names.split(' ').map((name, i) => ({
      id: ids[i] || b + i,
      name,
      active: true,
      code: ids[i] || b.slice(0, 2).toUpperCase() + '-' + (100 + i),
      sort: i,
      created: fresh ? now - 125 * 86400000 : now,
    }))
  }
  add('warehouses', '深圳总仓 广州分仓 上海分仓', [main, 'GZ', 'SH'])
  v.books.warehouses.forEach((w, i) =>
    Object.assign(w, {
      contact: ['沈星', '乔青', '许舟'][i],
      phone: '01000000' + (123 + i),
      address: w.name.slice(0, 2) + '星澜物流园 ' + (i + 1) + ' 号',
    }),
  )
  add('departments', '运营中心 销售部 仓储部 采购部 综合部 客服部')
  v.books.departments.slice(1).forEach((x) => (x.parent = 'departments0'))
  add('jobs', '管理员 销售顾问 仓管员 采购专员 主管 数据分析师 客服专员')
  add(
    'categories',
    '音频设备 办公外设 智能照明 出行箱包 数码配件 耳机 音箱 键盘 鼠标 台灯 双肩包 充电线',
  )
  v.books.categories
    .slice(5)
    .forEach((x, i) => (x.parent = 'categories' + [0, 0, 1, 1, 2, 3, 4][i]))
  add('brands', '凌光 轻帆 星苔 禾谷 远桥 木里 岚屿 墨岩')
  add('specs', '颜色 容量')
  v.books.specs[0].note = '黑色,白色,银色'
  v.books.specs[1].note = '64GB,128GB,256GB'
  add('dictionary', '线上 展会 普通 重点 电话 邮件 云线物流 企业 门店')
  v.books.dictionary.forEach(
    (r, i) =>
      (r.parent = ['origin', 'origin', 'level', 'level', 'via', 'via', 'carrier', 'kind', 'kind'][
        i
      ]),
  )
  add(
    'suppliers',
    Array.from(
      { length: 20 },
      (_, i) => v.books.brands[i % 8].name + ['电子', '智造', '商贸'][Math.floor(i / 8)] + '供应社',
    ).join(' '),
  )
  v.books.suppliers.forEach((r, i) =>
    Object.assign(r, {
      contact: '沈乔顾夏林'[i % 5] + '岚云宁禾'[Math.floor(i / 5)],
      phone: '0100000' + (1000 + i),
      email: 's' + i + '@example.invalid',
      level: '普通',
      address: ['深圳','广州','东莞','杭州','苏州'][i%5]+'星澜物流园 ' + (i + 1) + ' 号', note:i%2?'月结 30 天':'到货结算',
    }),
  )
  v.books.navigation = menus.map((id, i) => ({ id, name: '', code: id, active: true, sort: i }))
  const basic = ['home', 'settings', 'inbox', 'inbox.read', 'bulletins']
  const perms = (s: string) =>
    s
      .split(' ')
      .flatMap((k) => [
        k,
        ...(extras.find((p) => p === k)
          ? rights(k as (typeof extras)[number]).map((a) => k + '.' + a)
          : []),
      ])
  for (const [id, keys, name] of [
    ['buyer', 'purchase back suppliers buyReport inventory products', '采购员'],
    [
      'chief',
      'approval purchase transfer counting back refund orders customers suppliers salesReport buyReport stockReport analysis inventory products dashboard',
      '主管',
    ],
    ['observer', 'dashboard products inventory', '观察员'],
  ]) {
    if (!db.roles.some((r) => r.id === id))
      db.roles.push({
        id,
        name,
        permissions: [
          ...basic,
          ...(id === 'buyer' ? ['approval', 'receipts'] : []),
          ...perms(keys).filter(
            (x) => id !== 'chief' || (!x.endsWith('.create') && !x.endsWith('.execute')),
          ),
        ],
      })
    if (!db.users.some((u) => u.id === id))
      db.users.push({
        id,
        name: id === 'buyer' ? '许禾' : id === 'chief' ? '顾然' : '秦沐',
        avatar: 2,
        active: true,
        roleId: id,
      })
  }
  if (fresh) {
    db.roles
      .find((r) => r.id === 'warehouse')!
      .permissions.push(
        ...basic,
        'approval',
        ...perms('transfer counting stockReport'),
        'purchase',
        'purchase.execute',
        'refund',
        'refund.execute',
        'back',
        'back.execute',
        'receipts',
        'dispatch',
        'inventory.export',
      )
    db.roles
      .find((r) => r.id === 'sales')!
      .permissions.push(...basic, 'approval', 'refund', 'refund.create', 'salesReport', 'analysis')
    for (let i = 0; i < 15; i++)
      db.users.push({
        id: 'staff' + i,
        avatar: i % 3,
        name: ['余', '卫', '乔', '许', '叶'][i % 5] + ['青', '予', '舟'][Math.floor(i / 5)],
        roleId: ['sales', 'buyer', 'warehouse'][i % 3],
        active: true,
      })
  }
  db.users.forEach((u) => {
    const i = Math.max(
      0,
      ['admin', 'sales', 'warehouse', 'buyer', 'chief', 'observer'].indexOf(u.roleId),
    )
    Object.assign(u, {
      dept: 'departments' + i,
      job: 'jobs' + i,
      username: u.id,
      created: now - 120 * 86400000,
      phone: '0100000' + (2000 + db.users.indexOf(u)),
    })
  })
  db.products.forEach((p, i) =>
    Object.assign(p, {
      bins: { SZ: p.stock },
      group: 'categories' + p.category,
      brand: 'brands' + (i % 8),
      buy: Math.round(p.priceFen * 0.62),
      code: 'SP-' + p.sku,
      created: now - 120 * 86400000,
      unit: '件',
    }),
  )
  db.customers.forEach((c, i) =>
    Object.assign(c, {
      owner: 'sales',
      code: 'CU-' + c.id,
      level: fresh&&i%5===0?'重点':'普通',
      origin:fresh&&i%3===0?'展会':'线上',
      kind:fresh&&i%4===0?'门店':'企业',
      contact: fresh
        ? '许乔方顾夏林叶沈'[i % 8] + '青舟岚云宁禾予星悠川'[Math.floor(i / 8) % 10]
        : (c.contact ?? ''),
    }),
  )
  db.orders.forEach((o) => {
    o.warehouse = main
    if (fresh) {
      o.address = '星澜物流园 ' + o.customerId + ' 号'
      if (['done', 'shipped'].includes(o.status)) {
        o.carrier = '云线物流'
        o.tracking = 'YL-' + o.id
      }
    }
  })
  const products = new Map(db.products.map((p) => [p.id, p]))
  db.logs.forEach((l) => {
    const p = products.get(l.productId)!
    Object.assign(l, { warehouse: main, sku: p.sku, name: p.name })
  })
  if (fresh) demo(db, now)
  return db
}
export function validate(db: DB) {
  if (
    !db ||
    typeof db !== 'object' ||
    ![db.users, db.roles, db.products, db.logs, db.customers, db.orders].every(Array.isArray)
  )
    throw new Fault('DATA_STRUCTURE')
  if (db.v2 !== undefined && db.v2?.version !== 2) throw new Fault('DATA_VERSION_UNSUPPORTED')
  try {
    if (valid(db)) return db
  } catch (e) {
    if (e instanceof TypeError) throw new Fault('DATA_STRUCTURE')
  }
  throw new Fault('DATA_CORRUPTED')
}
export function parse(raw: string): DB {
  let db: DB
  try {
    db = JSON.parse(raw)
  } catch {
    throw new Fault('DATA_CORRUPTED')
  }
  return validate(db)
}
export function save(db: DB, storage = localStorage) {
  validate(db)
  db.revision = localId()
  db.updatedAt = Date.now()
  try {
    storage.setItem(dbKey, JSON.stringify(db))
  } catch (e) {
    throw new Fault(
      fault(e).code === 'STORAGE_QUOTA' ? 'STORAGE_QUOTA' : 'STORAGE_UNAVAILABLE',
      'saveError',
    )
  }
}
export const fresh = (now=Date.now()) => upgrade(seed(now,true),true,now)
export const originalData = () => localStorage.getItem(dbKey)
export const previousData = () => localStorage.getItem(dbKey + '.backup')
export function read(storage = localStorage, authorize?: (d: DB) => boolean) {
  const raw = storage.getItem(dbKey)
  if (raw === null) {
    const d = fresh()
    save(d, storage)
    return d
  }
  const db = parse(raw)
  if (authorize && !authorize(db)) throw new Fault('FORBIDDEN', 'forbidden')
  if (!db.v2) {
    const backup = dbKey + '.backup'
    try {
      if (storage.getItem(backup) !== raw)
        storage.setItem(storage.getItem(backup) === null ? backup : backup + '.' + Date.now(), raw)
      upgrade(db)
      save(db, storage)
    } catch {
      throw new Fault('MIGRATION_FAILED', 'saveError')
    }
  }
  return db
}
// Only the lock serializes read/validate/write. Storage events are advisory.
export async function transaction<T>(work: () => T, readonly = false): Promise<T> {
  if (typeof window === 'undefined') return work()
  if (navigator.locks) return navigator.locks.request(dbKey, work)
  if (readonly) {
    const raw = originalData()
    if (raw !== null) {
      const db = parse(raw)
      if (db.v2) return work()
    }
  }
  throw new Fault('STORAGE_UNAVAILABLE')
}

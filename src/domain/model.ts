import { extras, rights, type Extension } from '../v2/schema'
export const localId = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16).padStart(8, '0'),
  ).join('')
export const menus = [
  'dashboard',
  'products',
  'inventory',
  'logs',
  'orders',
  'customers',
  'users',
  'roles',
  'settings',
  ...extras,
] as const
export type Page = (typeof menus)[number]
export const actions: Record<Page, string[]> = {
  ...(Object.fromEntries(extras.map((p) => [p, rights(p)])) as Record<
    (typeof extras)[number],
    string[]
  >),
  dashboard: [],
  products: ['create', 'edit', 'delete', 'export', 'import'],
  inventory: ['in', 'out', 'export'],
  logs: [],
  orders: ['create', 'ship', 'complete', 'cancel', 'export', 'print', 'pdf'],
  customers: ['create', 'edit', 'delete'],
  users: ['create', 'edit', 'export'],
  roles: ['create', 'edit', 'delete'],
  settings: ['reset'],
}
export const paths: Record<Page, string> = {
  ...(Object.fromEntries(extras.map((p) => [p, '/' + p])) as Record<
    (typeof extras)[number],
    string
  >),
  dashboard: '/dashboard',
  products: '/products',
  inventory: '/inventory',
  logs: '/inventory/logs',
  orders: '/orders',
  customers: '/customers',
  users: '/system/users',
  roles: '/system/roles',
  settings: '/settings',
}
export interface Product {
  bins?: Record<string, number>
  brand?: string
  spec?: string
  unit?: string
  code?: string
  buy?: number
  created?: number
  updated?: number
  group?: string
  id: string
  sku: string
  name: string
  category: number
  image: number
  priceFen: number
  stock: number
  threshold: number
  active: boolean
}
export interface Customer {
  owner?: string
  level?: string
  origin?: string
  kind?: string
  contact?: string
  note?: string
  code?: string
  id: string
  name: string
  phone: string
  email: string
  createdAt: number
}
export interface User {
  dept?: string
  job?: string
  username?: string
  phone?: string
  created?: number
  last?: number
  id: string
  name: string
  roleId: string
  active: boolean
  avatar: number
}
export interface Role {
  scope?: 'all' | 'self' | 'dept'
  id: string
  name: string
  permissions: string[]
}
export type Status = 'pending' | 'shipped' | 'done' | 'cancelled'
export interface Line {
  productId: string
  name: string
  sku: string
  category: number
  priceFen: number
  qty: number
}
export interface Order {
  warehouse?: string
  address?: string
  carrier?: string
  tracking?: string
  id: string
  customerId: string
  customerName: string
  contact?: string
  note?: string
  creator?: string
  lines: Line[]
  totalFen: number
  status: Status
  events: { status: Status; time: number; actor: string }[]
}
export interface Movement {
  id: string
  productId: string
  warehouse?: string
  sku?: string
  name?: string
  type:
    | 'transferIn'
    | 'transferOut'
    | 'receive'
    | 'back'
    | 'refund'
    | 'gain'
    | 'loss'
    | 'initial'
    | 'in'
    | 'out'
    | 'ship'
  delta: number
  before: number
  after: number
  time: number
  actor: string
  source: string
  reason: string
}
export interface DB {
  revision?: string
  updatedAt?: number
  v2?: Extension
  products: Product[]
  customers: Customer[]
  orders: Order[]
  logs: Movement[]
  users: User[]
  roles: Role[]
}
export function lowStock(p:Pick<Product,'stock'|'threshold'>,units=p.stock){return units<=p.threshold}
export function stockState(p:Pick<Product,'stock'|'threshold'>){return p.stock===0?'empty':lowStock(p)?'low':'normal'}
export const money = (fen: number) =>
  '¥' + (fen / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const day = 86400000
export const date = (time: number) =>
  new Date(time + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
export const today = (t = Date.now()) => Math.floor((t + day / 3) / day) * day - day / 3
export function stats(db: DB, days: number, now = Date.now()) {
  const start = today(now) - (days - 1) * day
  const trend = Array<number>(days).fill(0),
    counts = trend.slice(),
    parts = [0, 0, 0, 0, 0],
    top = new Map<string, { name: string; qty: number; fen: number; id: string }>()
  const recent = db.orders.filter((o) => o.events[0].time >= start && o.events[0].time <= now)
  for (const o of recent) counts[Math.floor((o.events[0].time - start) / day)]++
  for (const o of db.orders) {
    const t = o.events.at(-1)!.time
    if (o.status !== 'done' || t < start || t > now) continue
    trend[Math.floor((t - start) / day)] += o.totalFen
    for (const l of o.lines) {
      const fen = l.qty * l.priceFen
      parts[l.category] += fen
      const p = top.get(l.productId) ?? { name: l.name, qty: 0, fen: 0, id: l.productId }
      p.qty += l.qty
      p.fen += fen
      top.set(p.id, p)
    }
  }
  return {
    start,
    trend,
    counts,
    parts,
    total: trend.reduce((a, b) => a + b, 0),
    recent,
    top: [...top.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
    low: db.products.filter((p) => lowStock(p)).sort((a, b) => a.stock - b.stock),
    stock: db.products.reduce((n, p) => n + p.stock, 0),
  }
}
export const maxQty = 9_999_999
export const skuKey = (value: string) => value.replace(/\s/g, '').toUpperCase()
export function deletionReasons(db: DB, p: Product) {
  const reasons: string[] = []
  if (p.stock) reasons.push('inventory')
  if (db.logs.some((m) => m.productId === p.id)) reasons.push('logs')
  if (db.orders.some((o) => o.lines.some((l) => l.productId === p.id))) reasons.push('orders')
  return reasons
}

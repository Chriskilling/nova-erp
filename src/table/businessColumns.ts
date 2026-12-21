import {lowStock} from '../domain/model'
import { date, money, type Product, type Customer, type Order, type Page } from '../domain/model'
import { L, T, cats } from '../locales'
import type { Column } from './config'
export type Entry = Product | Order | Customer
export function businessColumns(scope: Page): Column<Entry>[] {
  if (scope === 'orders')
    return [
      { key: 'order', label: L('订单编号', 'Order'), required: true, min: 160, value: (r) => r.id },
      {
        key: 'buyer',
        label: L('客户', 'Customer'),
        min: 104,
        value: (r) => ('customerName' in r ? r.customerName : ''),
      },
      {
        key: 'units',
        label: L('商品件数', 'Units'),
        min: 94,
        right: true,
        value: (r) => ('lines' in r ? r.lines.reduce((n, l) => n + l.qty, 0) : 0),
      },
      {
        key: 'amount',
        label: L('金额', 'Total'),
        min: 122,
        right: true,
        value: (r) => ('totalFen' in r ? r.totalFen : 0),
        format: (r) => ('totalFen' in r ? money(r.totalFen) : ''),
      },
      {
        key: 'status',
        label: L('订单状态', 'Status'),
        min: 108,
        value: (r) => ('status' in r ? r.status : ''),
      },
      {
        key: 'time',
        label: L('创建时间', 'Created'),
        min: 156,
        value: (r) => ('events' in r ? r.events[0].time : 0),
        format: (r) => ('events' in r ? date(r.events[0].time) : ''),
      },
    ]
  if (scope === 'customers')
    return [
      {
        key: 'customer',
        label: L('客户名称', 'Customer'),
        required: true,
        min: 170,
        value: (r) => ('name' in r ? r.name : ''),
      },
      {
        key: 'phone',
        label: L('电话', 'Phone'),
        min: 152,
        value: (r) => ('phone' in r ? r.phone || '—' : ''),
      },
      {
        key: 'email',
        label: L('邮箱', 'Email'),
        min: 228,
        value: (r) => ('email' in r ? r.email || '—' : ''),
      },
      {
        key: 'created',
        label: L('创建时间', 'Created'),
        min: 160,
        value: (r) => ('createdAt' in r ? r.createdAt : 0),
        format: (r) => ('createdAt' in r ? date(r.createdAt) : ''),
      },
    ]
  const cols: Column<Entry>[] = [
    {
      key: 'product',
      label: L('商品信息', 'Product'),
      required: true,
      min: 218,
      width: 270,
      value: (r) => ('name' in r ? r.name : ''),
    },
    {
      key: 'category',
      label: L('分类', 'Category'),
      min: 112,
      value: (r) => ('category' in r ? T(cats[r.category]) : ''),
    },
    {
      key: 'stock',
      label: L('现有库存', 'Stock'),
      right: true,
      min: 104,
      value: (r) => ('stock' in r ? r.stock : 0),
    },
    {
      key: 'threshold',
      label: L('预警阈值', 'Threshold'),
      right: true,
      min: 120,
      value: (r) => ('threshold' in r ? r.threshold : 0),
    },
    {
      key: 'state',
      label: L('状态', 'Status'),
      min: 112,
      value: (r) =>
        'stock' in r
          ? scope === 'products'
            ? +r.active
            : r.stock === 0
              ? 0
              : lowStock(r)
                ? 1
                : 2
          : 0,
    },
  ]
  if (scope === 'products')
    cols.splice(2, 0, {
      key: 'price',
      label: L('单价', 'Unit price'),
      min: 114,
      right: true,
      value: (r) => ('priceFen' in r ? r.priceFen : 0),
      format: (r) => ('priceFen' in r ? money(r.priceFen) : ''),
    })
  return cols
}

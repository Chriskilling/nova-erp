<script setup lang="ts">
import {lowStock} from '../domain/model'
import { computed, ref, watch } from 'vue'
import { useApp } from '../store'
import { T, L, cats } from '../locales'
import { day, date, today, money } from '../domain/model'
import { balance } from '../domain/commands'
import { total } from './flow'
import { values, type Row } from './grid'
import Ledger from './Ledger.vue'
import Trend from './Trend.vue'
const props = defineProps<{ page: string }>()
const s = useApp(),
  page = props.page,
  stock = page === 'stockReport',
  buy = page === 'buyReport',
  analysis = page === 'analysis'
const range = ref('30'),
  wh = ref(''),
  sku = ref(''),
  start = ref(''),
  end = ref('')
const dt = (t: number) => date(t).slice(0, 10)
watch(
  range,
  (n) => {
    if (n === 'custom') return
    end.value = dt(today() - (n === 'y' ? day : 0))
    start.value =
      n === 'm'
        ? end.value.slice(0, 7) + '01'
        : n === 'y'
          ? end.value
          : dt(today() - (Number(n) - 1) * day)
  },
  { immediate: true },
)
const result = computed(() => {
  const db = s.db,
    v = db.v2!,
    a = Date.parse(start.value + 'T00:00:00+08:00'),
    b = Date.parse(end.value + 'T00:00:00+08:00')
  const days = Math.floor((b - a) / day) + 1
  if (!Number.isFinite(days) || days <= 0 || days > 366) return
  const axis = Array.from({ length: days }, (_, i) => dt(a + i * day).slice(5)),
    series = [axis.map(() => 0), axis.map(() => 0)]
  const inRange = (t: number) => t >= a && t < b + day
  const match = (w = 'SZ') => !wh.value || w === wh.value
  const matches = (l: { productId: string }) => !sku.value || l.productId === sku.value
  const groups = new Map<string, { q: number; n: number; group: string; label: string }>()
  function add(group: string, label: string, q: number, n = 0) {
    const key = group + '|' + label,
      x = groups.get(key) || { q: 0, n: 0, label, group }
    x.q += q
    x.n += n
    groups.set(key, x)
  }
  let amount = 0,
    returns = 0,
    orders = 0,
    ordered = 0,
    low = 0
  const moves: Row[] = []
  const product = L('商品', 'Product'),
    category = L('分类', 'Category')
  for (const p of db.products.filter((p) => matches({ productId: p.id }))) {
    if (stock || analysis) {
      const n = wh.value ? balance(p, wh.value) : p.stock
      amount += n
      if (lowStock(p,n)) low++
      add(L('当前库存', 'On hand'), p.sku + ' ' + p.name, n)
      if (analysis) add(product, p.sku + ' ' + p.name, 0)
      if (stock)
        for (const w of v.books.warehouses.filter((w) => match(w.id)))
          add(L('仓库', 'Warehouse'), w.name, balance(p, w.id))
    }
  }
  if (stock) {
    for (const m of db.logs.filter((x) => match(x.warehouse) && matches(x) && inRange(x.time))) {
      const i = Math.floor((m.time - a) / day)
      series[m.delta > 0 ? 0 : 1][i] += Math.abs(m.delta)
      moves.push({
        id: m.id,
        cells: [
          T(m.type),
          date(m.time) + ' ' + m.warehouse + ' ' + m.sku + ' ' + m.source,
          m.delta,
          '—',
        ],
      })
    }
  } else {
    if (analysis) amount = 0
    if (buy) {
      for (const d of v.docs.filter(
        (d) =>
          d.kind === 'purchase' &&
          match(d.warehouse) &&
          inRange(d.created) &&
          d.lines.some(matches),
      )) {
        orders++
        if (d.approval === 'approved' && d.state !== 'cancelled')
          ordered += total(d.lines.filter(matches))
      }
      for (const g of v.receipts.filter((g) => inRange(g.time))) {
        const d = v.docs.find((d) => d.id === g.doc)!
        if (!match(d.warehouse)) continue
        for (const l of g.lines.filter(matches)) {
          const n = l.qty * l.priceFen
          amount += n
          series[0][Math.floor((g.time - a) / day)] += n
          add(product, l.sku + ' ' + l.name, l.qty, n)
          add(L('供应商', 'Supplier'), d.partner, l.qty, n)
        }
      }
    } else
      for (const o of db.orders.filter((o) => match(o.warehouse) && o.lines.some(matches))) {
        if (inRange(o.events[0].time)) orders++
        const t = o.events.at(-1)!.time
        if (o.status !== 'done' || !inRange(t)) continue
        for (const l of o.lines.filter(matches)) {
          const n = l.priceFen * l.qty
          amount += n
          series[0][Math.floor((t - a) / day)] += n
          add(product, l.sku + ' ' + l.name, l.qty, n)
          add(category, T(cats[l.category]), l.qty, n)
          if (!analysis) {
            add(L('客户', 'Customer'), o.customerName, l.qty, n)
            add(L('销售员', 'Rep'), o.creator || o.events[0].actor, l.qty, n)
          }
        }
      }
    for (const d of v.docs.filter(
      (d) =>
        d.kind === (buy ? 'back' : 'refund') &&
        d.completed &&
        inRange(d.completed) &&
        match(d.warehouse),
    )) {
      const n = total(d.lines.filter(matches))
      returns += n
      series[1][Math.floor((d.completed! - a) / day)] += n
    }
  }
  const cards = stock
    ? [amount, low, ...series.map((x) => x.reduce((a, b) => a + b, 0))]
    : [
        orders,
        money(buy ? ordered : amount),
        money(returns),
        money(buy ? amount : amount - returns),
      ]
  const titles = stock
    ? values('库存总量|预警 SKU|入库量|出库量', 'On hand|Low SKUs|Inbound|Outbound')
    : buy
      ? values(
          '新建采购单|有效采购金额|采购退货|实际入库',
          'Orders|Approved value|Returns|Received',
        )
      : values('新建销售单|已完成销售|确认退货|净销售额', 'Orders|Sales|Returns|Net sales')
  const rows: Row[] = [...groups.entries()]
    .sort((a, b) => b[1].n - a[1].n || b[1].q - a[1].q)
    .map(([id, x]) => ({
      id,
      cells: [
        x.group,
        x.label,
        x.q,
        x.group === L('当前库存', 'On hand') || stock
          ? '—'
          : money(x.n) +
            (x.group === category && amount ? ' · ' + ((x.n / amount) * 100).toFixed(1) + '%' : ''),
      ],
    }))
  if (analysis) {
    const ranked = rows
      .filter((x) => x.cells[0] === product)
      .sort((a, b) => Number(b.cells[2]) - Number(a.cells[2]))
    for (const [label, subset] of [
      [L('热销商品', 'Best sellers'), ranked.slice(0, 10)],
      [L('低销量', 'Low sales'), ranked.slice(-10).reverse()],
    ] as const) {
      for (const x of subset) rows.push({ id: label + x.id, cells: [label, ...x.cells.slice(1)] })
    }
  }
  return {
    axis,
    series: stock ? series : series.map((x) => x.map((n) => n / 100)),
    cards,
    titles,
    rows: [...rows, ...moves],
  }
})
</script>
<template>
  <div class="title">
    <h1>{{ T(page) }}</h1>
    <small>UTC+8 · {{ L('业务统计，非财务结算', 'Operational data only') }}</small>
  </div>
  <div class="vbar">
    <select v-model="range">
      <option
        v-for="(t, i) in values(
          '今日|昨日|近7天|近30天|本月|自定义',
          'Today|Yesterday|7 days|30 days|This month|Custom',
        )"
        :key="t"
        :value="['1', 'y', '7', '30', 'm', 'custom'][i]"
      >
        {{ t }}
      </option>
    </select>
    <input type="date" v-model="start" @change="range = 'custom'" />—<input
      type="date"
      v-model="end"
      @change="range = 'custom'"
    />
    <select v-model="wh">
      <option value="">{{ L('全部仓库', 'All sites') }}</option>
      <option v-for="w in s.db.v2!.books.warehouses" :key="w.id" :value="w.id">{{ w.name }}</option>
    </select>
    <select v-model="sku">
      <option value="">{{ L('全部商品', 'All products') }}</option>
      <option v-for="p in s.db.products" :key="p.id" :value="p.id">
        {{ p.sku }} · {{ p.name }}
      </option>
    </select>
  </div>
  <template v-if="result"
    ><div class="vgrid">
      <section class="panel vstat" v-for="(val, i) in result.cards" :key="i">
        <small>{{ result.titles[i] }}</small
        ><strong>{{ val }}</strong>
      </section>
    </div>
    <section class="panel">
      <h2>
        {{
          stock
            ? L('入库 / 出库', 'Inbound / Outbound')
            : buy
              ? L('采购入库 / 退货', 'Receipts / Returns')
              : L('销售 / 退货', 'Sales / Returns')
        }}
      </h2>
      <Trend :currency="!stock"
        :days="result.axis"
        :series="result.series"
        :names="stock ? values('入库|出库', 'In|Out') : values('金额|退货', 'Value|Returns')"
      />
    </section>
    <Ledger
      :name="page"
      :rows="result.rows"
      :labels="
        values('维度|名称 / 明细|数量|金额 / 占比', 'Group|Name / Details|Units|Value / Share')
      "
  /></template>
  <el-empty v-else :description="L('请选择 1 至 366 天', 'Select 1–366 days')" />
</template>

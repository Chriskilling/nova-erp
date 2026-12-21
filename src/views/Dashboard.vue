<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { Wallet, Box, Tickets, User, ArrowRight, Warning } from '@element-plus/icons-vue'
import { stats, date, day, money, today } from '../domain/model'
import { L, T, cats } from '../locales'
import { useApp } from '../store'
import Trend from '../v2/Trend.vue'
import { balance } from '../domain/commands'
import { total } from '../v2/flow'
import Thumb from '../components/Thumb.vue'
import Chart from '../components/Chart.vue'
const s = useApp(),
  days = ref(30),
  asOf = ref(today()),
  d = computed(() => stats(s.db, days.value, Math.max(asOf.value, Date.now())))
let timer: number
function syncDay() {
  clearTimeout(timer)
  asOf.value = today()
  timer = window.setTimeout(syncDay, Math.max(1, asOf.value + day - Date.now()))
}
onMounted(() => {
  syncDay()
  document.addEventListener('visibilitychange', syncDay)
})
onUnmounted(() => {
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', syncDay)
})
const catalog = computed(() => new Map(s.db.products.map((p) => [p.id, p])))
const empty = computed(() => !cards.value.some((c) => s.can(c.key)))
const colors = computed(() => [s.color, '#16b6a1', '#9271f6', '#ffaf43', '#6bbafa'])
const previous = computed(() => stats(s.db, days.value, d.value.start - 1))
function change(now: number, prior: number) {
  if (!prior) return ''
  const delta = ((now - prior) / prior) * 100
  return (delta > 0 ? '+' : '') + delta.toFixed(1) + '%'
}
const cards = computed(() => [
  {
    title: L('销售额', 'Revenue'),
    value: money(d.value.total),
    icon: Wallet,
    key: 'orders',
    note: L('已完成订单', 'Completed orders'),
    comparison: change(d.value.total, previous.value.total),
  },
  {
    title: L('订单数量', 'Orders'),
    value: d.value.recent.length.toLocaleString(),
    icon: Tickets,
    key: 'orders',
    note: L('期间新建', 'Created in period'),
    comparison: change(d.value.recent.length, previous.value.recent.length),
  },
  {
    title: L('库存数量', 'Units in stock'),
    value: d.value.stock.toLocaleString(),
    icon: Box,
    key: 'inventory',
    note: L('当前', 'Current') + ' · ' + s.db.products.length + ' SKU',
    summary: L('预警 ', 'Low ') + d.value.low.length,
  },
  {
    title: L('客户数量', 'Customers'),
    value: s.db.customers.length.toLocaleString(),
    icon: User,
    key: 'customers',
    note: L('当前客户总数', 'Current total'),
    summary: s.can('orders')
      ? L('期间下单 ', 'Ordered ') +
        new Set(d.value.recent.filter((o) => o.status !== 'cancelled').map((o) => o.customerId))
          .size
      : '',
  },
])
const text = computed(() => (s.dark ? '#aab8cb' : '#64748b'))
const line = computed(() => ({
  color: colors.value,
  tooltip: { confine:true,trigger: 'axis', valueFormatter: (n: number) => money(n * 100) },
  grid: { left: 6, right: 16, top: 16, bottom: 8, containLabel: true },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: d.value.trend.map((_, i) => date(d.value.start + i * day).slice(5, 10)),
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: text.value, margin: 14, hideOverlap: true },
  },
  yAxis: {
    type: 'value',
    splitNumber: 4,
    axisLabel: { color: text.value },
    splitLine: { lineStyle: { type: 'dashed', color: s.dark ? '#384460' : '#e5eaf2' } },
  },
  series: [
    {
      name: L('销售额', 'Revenue'),
      type: 'line',
      smooth: 0.32,
      symbolSize: 7,
      showSymbol: false,
      lineStyle: { width: 3 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: s.color + '50' },
            { offset: 1, color: s.color + '00' },
          ],
        },
      },
      data: d.value.trend.map((n) => n / 100),
    },
  ],
}))
const pie = computed(() => ({
  color: colors.value,
  tooltip: { confine:true,valueFormatter: money },
  series: [
    {
      type: 'pie',
      radius: ['64%', '87%'],
      padAngle: 2,
      itemStyle: { borderRadius: 4 },
      label: { show: false },
      data: d.value.parts.map((value, i) => ({ name: T(cats[i]), value })),
    },
  ],
}))
const inbound = computed(() => {
  const values = Array<number>(days.value).fill(0)
  for (const g of s.db.v2!.receipts) {
    const i = Math.floor((g.time - d.value.start) / day)
    if (i >= 0 && i < values.length) values[i] += total(g.lines) / 100
  }
  return values
})
const sites = computed(() =>
  s.db.v2!.books.warehouses.map((w) => ({
    ...w,
    units: s.db.products.reduce((n, p) => n + balance(p, w.id), 0),
  })),
)
</script>
<template>
  <div class="title">
    <h1>{{ T('dashboard') }}</h1>
    <el-radio-group v-if="s.can('orders')" v-model="days"
      ><el-radio-button v-for="n in [7, 30, 90]" :key="n" :value="n">{{
        L('近 ' + n + ' 天', n + ' days')
      }}</el-radio-button></el-radio-group
    >
  </div>
  <el-empty
    v-if="empty"
    class="panel"
    :description="
      L(
        '当前角色暂无可查看的经营指标，请切换用户',
        'No metrics available for this role. Switch users.',
      )
    "
    ><router-link to="/settings">{{ T('settings') }}</router-link></el-empty
  >
  <div class="cards">
    <template v-for="(c, i) in cards" :key="i"
      ><section v-if="s.can(c.key)" class="panel metric">
        <div>
          <strong>{{ c.title }}</strong><b>{{ c.value }}</b
          ><small class="metric-foot"
            >{{ c.note
            }}<span v-if="c.comparison" :class="c.comparison.startsWith('-') ? 'down' : 'up'"
              >{{ L('环比', 'vs prior') }} {{ c.comparison }}</span
            ><span v-else-if="c.summary">{{ c.summary }}</span
            ><span v-else-if="c.key === 'orders'">{{
              L('暂无对比数据', 'No prior data')
            }}</span></small
          >
        </div>
        <el-icon :style="{ color: colors[i] }"><component :is="c.icon" /></el-icon></section
    ></template>
  </div>
  <div class="dash">
    <section class="panel" v-if="s.can('orders')">
      <h2>
        {{ L('销售趋势', 'Revenue trend') }}
        <small>{{ date(d.start).slice(0, 10) }} — {{ date(asOf).slice(0, 10) }}</small>
      </h2>
      <Chart v-if="d.total" :option="line" /><el-empty v-else />
    </section>
    <section class="panel" v-if="s.can('orders')">
      <h2>{{ L('商品分类销售占比', 'Sales by category') }}</h2>
      <div class="mix" v-if="d.total">
        <div class="ring">
          <Chart :option="pie" /><b
            >{{ d.parts.filter((v) => v > 0).length
            }}<small>{{ L('商品分类', 'Categories') }}</small></b
          >
        </div>
        <div>
          <div class="legend" v-for="(k, i) in cats" :key="k">
            <i :style="{ background: colors[i] }" />{{ T(k)
            }}<strong>{{ ((d.parts[i] / d.total) * 100).toFixed(1) }}%</strong>
          </div>
        </div>
      </div>
      <el-empty v-else />
    </section>
    <section class="panel" v-if="s.can('orders')">
      <h2>
        {{ L('最近订单', 'Recent orders')
        }}<router-link to="/orders"
          >{{ L('全部订单', 'All orders') }} <el-icon><ArrowRight /></el-icon
        ></router-link>
      </h2>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>{{ L('订单编号', 'Order') }}</th>
              <th>{{ L('客户', 'Customer') }}</th>
              <th>{{ L('创建日期', 'Created') }}</th>
              <th>{{ L('状态', 'Status') }}</th>
              <th>{{ L('金额', 'Amount') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in d.recent.slice(0, 5)" :key="o.id">
              <td>
                <router-link :to="'/orders/' + o.id">{{ o.id }}</router-link>
              </td>
              <td>{{ o.customerName }}</td>
              <td>{{ date(o.events[0].time).slice(0, 10) }}</td>
              <td>
                <span :class="['pill', o.status]">{{ T(o.status) }}</span>
              </td>
              <td>{{ money(o.totalFen) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <el-empty v-if="!d.recent.length" />
    </section>
    <section class="panel" v-if="s.can('inventory')">
      <h2>
        <span
          ><el-icon color="#ef951d"><Warning /></el-icon> {{ L('库存预警', 'Low stock') }} ({{
            d.low.length
          }})</span
        ><router-link to="/inventory?status=low"
          >{{
            d.low.length > 5
              ? L('显示 5 / ' + d.low.length + ' · 全部', '5 of ' + d.low.length + ' · All')
              : L('查看全部', 'View all')
          }}
          <el-icon><ArrowRight /></el-icon
        ></router-link>
      </h2>
      <router-link
        class="stockrow"
        v-for="p in d.low.slice(0, 5)"
        :key="p.id"
        :to="'/inventory?q=' + encodeURIComponent(p.sku)"
        ><Thumb :image="p.image" />
        <div>
          {{ p.name }}<small>{{ p.sku }}</small>
        </div>
        <span :class="['pill', p.stock ? 'pending' : 'danger']">{{
          p.stock ? L('剩余 ', 'Left ') + p.stock : L('缺货', 'Out')
        }}</span></router-link
      ><el-empty v-if="!d.low.length" />
    </section>
  </div>
  <section class="panel" v-if="s.can('orders')">
    <h2>{{ L('热销商品', 'Best sellers') }}</h2>
    <component
      :is="s.can('products') ? 'router-link' : 'div'"
      class="rank"
      v-for="(p, i) in d.top"
      :key="p.id"
      :to="{ path: '/products', query: { q: catalog.get(p.id)?.sku } }"
    >
      <strong>0{{ i + 1 }}</strong
      ><Thumb :image="catalog.get(p.id)?.image ?? -1" />{{ p.name
      }}<el-progress :percentage="(p.qty / d.top[0].qty) * 100" :show-text="false" />{{ p.qty }}
      {{ L('件', 'pcs') }}<b>{{ money(p.fen) }}</b>
    </component>
    <el-empty v-if="!d.top.length" />
  </section>
  <div class="vgrid">
    <section class="panel" v-if="s.can('inventory')">
      <h2>{{ L('分仓库存', 'Stock by warehouse') }}</h2>
      <router-link
        class="vline"
        v-for="w in sites"
        :key="w.id"
        :to="{ path: '/inventory', query: { wh: w.id } }"
        >{{ w.name }}<b>{{ w.units.toLocaleString() }}</b></router-link
      >
    </section>
    <section class="panel" v-if="s.can('purchase')">
      <h2>
        {{ L('采购入库趋势', 'Purchase receipts') }}
        <small>{{ date(d.start).slice(0, 10) }} — {{ date(asOf).slice(0, 10) }}</small>
      </h2>
      <Trend
        currency
        v-if="inbound.some(Boolean)"
        :series="[inbound]"
        :names="[T('receipts')]"
        :days="inbound.map((_, i) => date(d.start + i * day).slice(5, 10))"
      /><el-empty v-else />
    </section>
  </div>
</template>

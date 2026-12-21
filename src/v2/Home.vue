<script setup lang="ts">
import { queries } from '../services'
import { computed, ref, onActivated } from 'vue'
import { Tickets, Box, Van, Warning, Message, RefreshLeft } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { date, day, paths, type Page } from '../domain/model'
import { T, L } from '../locales'
import { actionLabel } from './grid'
import Trend from './Trend.vue'
defineProps<{ page: string }>()
const s = useApp(),
  v = computed(() => s.db.v2!),
  u = computed(() => s.user!),
  days = ref(7)
const now = ref(new Date()),
  h = computed(() => (now.value.getUTCHours() + 8) % 24)
onActivated(() => (now.value = new Date()))
const pending = computed(() => (s.can('approval.decide') ? queries.pending(s.db, s.actor) : []))
const cards = computed(() =>
  [
    {
      key: 'approval.decide',
      icon: Tickets,
      label: L('待我审批', 'My reviews'),
      n: pending.value.length,
      url: '/approval?tab=review',
    },
    {
      key: 'purchase',
      icon: Box,
      label: L('待采购入库', 'Awaiting receipt'),
      n: v.value.docs.filter(
        (d) =>
          d.kind === 'purchase' &&
          d.approval === 'approved' &&
          ['open', 'partial'].includes(d.state),
      ).length,
      url: '/purchase?status=ready',
    },
    {
      key: 'orders',
      icon: Van,
      label: L('待销售发货', 'To ship'),
      n: s.db.orders.filter((o) => o.status === 'pending').length,
      url: '/orders?status=pending',
    },
    {
      key: 'inventory',
      icon: Warning,
      label: L('库存预警', 'Low stock'),
      n: s.db.products.filter((p) => p.stock <= p.threshold).length,
      url: '/inventory?status=low',
    },
    ...(['refund', 'back'] as const).map((k) => ({
      key: k,
      icon: RefreshLeft,
      label: T(k),
      n: v.value.docs.filter((d) => d.kind === k && d.state === 'open').length,
      url: '/' + k + '?status=open',
    })),
    {
      key: 'inbox',
      icon: Message,
      label: L('未读消息', 'Unread'),
      n: queries.unread(s.db).length,
      url: '/inbox?status=unread',
    },
  ].filter((x) => s.can(x.key)),
)
const tasks = computed(() => [
  ...pending.value.map((d) => ({ id: d.id, label: T(d.kind), url: '/approval?id=' + d.id })),
  ...v.value.docs
    .filter(
      (d) =>
        s.can(d.kind) &&
        ((d.owner === s.actor && d.approval === 'rejected') ||
          (d.approval === 'approved' &&
            d.state !== 'closed' &&
            d.state !== 'cancelled' &&
            s.can(d.kind + '.execute'))),
    )
    .map((d) => ({ id: d.id, label: T(d.kind), url: '/' + d.kind + '?id=' + d.id })),
  ...s.db.orders
    .filter((o) => o.status === 'pending' && s.can('orders.ship'))
    .map((o) => ({ id: o.id, label: T('pending'), url: '/orders/' + o.id })),
])
const shortcuts = computed(() =>
  [
    'products.create',
    'purchase.create',
    'orders.create',
    'inventory.in',
    'transfer.create',
    'counting.create',
    'customers.create',
  ]
    .filter(s.can)
    .map((key) => ({
      key,
      url: '/' + key.split('.')[0] + '?new=1',
      label: key === 'inventory.in' ? T('in') : T(key.split('.')[0]),
    })),
)
const recent = ref<Page[]>([]),
  storage = 'nova.recent.' + s.actor
function load() {
  try {
    recent.value = (JSON.parse(localStorage.getItem(storage) || '[]') as Page[]).filter(s.can)
  } catch {}
}
load()
onActivated(load)
function clear() {
  localStorage.removeItem(storage)
  recent.value = []
}
const sales = computed(() => s.can('orders') && s.can('dashboard')),
  d = computed(() => queries.overview(s.db, days.value))
const dates = computed(() =>
  d.value.trend.map((_, i) => date(d.value.start + i * day).slice(5, 10)),
)
const values = computed(() =>
  sales.value
    ? d.value.trend.map((n) => n / 100)
    : dates.value.map((_, i) => {
        const start = d.value.start + i * day
        return s.can('purchase')
          ? v.value.docs.filter(
              (x) => x.kind === 'purchase' && x.created >= start && x.created < start + day,
            ).length
          : s.db.logs.filter((l) => l.time >= start && l.time < start + day).length
      }),
)
const show = ref(false)
</script>
<template>
  <section class="panel vhero">
    <b :class="'avatar a' + u.avatar">{{ u.name[0] }}</b>
    <div>
      <h1>
        {{
          h < 12
            ? L('上午好', 'Good morning')
            : h < 18
              ? L('下午好', 'Good afternoon')
              : L('晚上好', 'Good evening')
        }}{{ L('，', ', ') }}{{ u.name }}
      </h1>
      <small
        >{{ date(now.getTime()).slice(0, 10) }}　 /　{{
          v.books.departments.find((x) => x.id === u.dept)?.name
        }}
        · {{ v.books.jobs.find((x) => x.id === u.job)?.name }}　 /　{{
          T(u.roleId) === u.roleId ? s.role?.name : T(u.roleId)
        }}</small
      >
    </div>
    <router-link style="margin-left: auto" to="/settings"
      >{{ L('个人中心', 'Profile') }} →</router-link
    >
  </section>
  <div class="vgrid" style="grid-template-columns: repeat(auto-fit, minmax(148px, 1fr))">
    <router-link class="panel vstat" v-for="c in cards" :key="c.key" :to="c.url"
      ><el-icon><component :is="c.icon" /></el-icon><small>{{ c.label }}</small
      ><strong>{{ c.n }}</strong></router-link
    >
  </div>
  <section class="panel" v-if="shortcuts.length">
    <div class="vbar" style="margin: 0">
      <b>{{ L('快捷新建', 'Quick create') }}</b><router-link
        class="vbtn"
        v-for="x in shortcuts"
        :key="x.key"
        :to="x.url"
        >＋ {{ x.label }}</router-link
      >
    </div>
  </section>
  <div class="vsplit">
    <section class="panel" v-if="sales || s.can('purchase') || s.can('logs')">
      <div class="vbar">
        <h2 style="margin: 0 auto 0 0">
          {{
            sales ? L('销售趋势', 'Revenue trend') : s.can('purchase') ? T('purchase') : T('logs')
          }}
        </h2>
        <el-radio-group v-model="days"
          ><el-radio-button v-for="n in [7, 30, 90]" :key="n" :value="n">{{
            L('近 ' + n + ' 天', n + ' days')
          }}</el-radio-button></el-radio-group
        >
      </div>
      <Trend
        :currency="sales"
        :days="dates"
        :series="[values]"
        :names="[sales ? L('销售额', 'Revenue') : L('数量', 'Count')]"
      />
    </section>
    <section class="panel">
      <h2>{{ L('我的待办', 'My tasks') }} · {{ tasks.length }}</h2>
      <router-link
        class="vline"
        v-for="x in tasks.slice(0, show ? tasks.length : 5)"
        :key="x.id"
        :to="x.url"
        ><span>{{ x.label }}</span
        ><small>{{ x.id }} →</small></router-link
      ><button class="vbtn" v-if="tasks.length > 5" @click="show = !show">
        {{ show ? L('收起', 'Collapse') : L('查看更多', 'View more') }}</button
      ><small v-if="!tasks.length">—</small>
    </section>
  </div>
  <div class="vgrid">
    <section class="panel" v-if="s.can('bulletins')">
      <h2>{{ T('bulletins') }}</h2>
      <router-link
        class="vline"
        v-for="b in v.books.bulletins.filter((r) => r.active)"
        :key="b.id"
        :to="'/bulletins?id=' + b.id"
        ><span
          >{{ v.messages.some((x) => x.source === b.id && !x.read) ? '● ' : '' }}{{ b.name }}</span
        ><small>{{ date(b.created!).slice(0, 10) }}</small></router-link
      >
    </section>
    <section class="panel">
      <h2>{{ L('最近操作', 'Recent activity') }}</h2>
      <div
        class="vline"
        v-for="x in v.audit.filter((x) => x.actor === s.actor).slice(0, 4)"
        :key="x.id"
      >
        {{ actionLabel(x.action) }}<small>{{ date(x.time) }}</small>
      </div>
    </section>
    <section class="panel">
      <h2>
        {{ L('最近访问', 'Recent pages') }}
        <button class="vbtn" v-if="recent.length" @click="clear">{{ L('清空', 'Clear') }}</button>
      </h2>
      <small v-if="!recent.length">{{
        L('访问业务页面后可在这里快速返回', 'Open a page to add it here')
      }}</small><router-link class="vbtn" v-for="x in recent" :key="x" :to="paths[x]">{{
        T(x)
      }}</router-link
      ><small v-if="!recent.length">—</small>
    </section>
  </div>
</template>

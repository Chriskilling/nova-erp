<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../store'
import { T, L } from '../locales'
import { date, money } from '../domain/model'
import { actionLabel, values } from './grid'
import { total } from './flow'
import Ledger from './Ledger.vue'
const props = defineProps<{ page: string }>()
const page = props.page,
  s = useApp(),
  r = useRoute(),
  v = computed(() => s.db.v2!)
const status = ref(''),
  type = ref(''),
  id = ref(''),
  from = ref(''),
  to = ref(''),
  wh = ref('')
const person = (id: string) => s.db.users.find((x) => x.id === id)?.name || id
const site = (id = 'SZ') => v.value.books.warehouses.find((x) => x.id === id)?.name || id
function inside(t: number) {
  const dt = date(t).slice(0, 10)
  return (!from.value || dt >= from.value) && (!to.value || dt <= to.value)
}
const messages = computed(() =>
  v.value.messages.filter(
    (x) =>
      inside(x.time) &&
      (!type.value || x.type === type.value) &&
      (!status.value || x.read === (status.value === 'read')),
  ),
)
const msg = computed(() => v.value.messages.find((x) => x.id === id.value))
function read(key: string) {
  id.value = key
  if (s.can('inbox.read') && (!key || v.value.messages.some((m) => m.id === key && !m.read)))
    s.actions.read(key)
}
watch(
  () => r.fullPath,
  () => {
    if (r.name === 'inbox') {
      if(r.query.status)type.value=from.value=to.value=""
      status.value = String(r.query.status || '')
      if (r.query.id) read(String(r.query.id))
    }
  },
  { immediate: true },
)
const labels = computed(() =>
  page === 'receipts'
    ? values(
        '入库单号|采购单|仓库|商品 · 本次 / 已收 / 应收|金额|收货人|入库时间',
        'Receipt|Order|Site|SKU · Now / Received / Due|Amount|User|Received',
      )
    : page === 'dispatch'
      ? values(
          '销售单号|客户|仓库|出库数量|出库人|发货时间',
          'Order|Customer|Site|Units|Operator|Shipped',
        )
      : values('时间|用户|操作|业务编号|摘要|结果', 'Time|User|Action|Reference|Changes|Result'),
)
const records = computed(() => {
  if (page === 'receipts')
    return v.value.receipts
      .filter((g) => inside(g.time))
      .flatMap((g) => {
        const d = v.value.docs.find((d) => d.id === g.doc)!
        if (wh.value && wh.value !== d.warehouse) return []
        return [
          {
            id: g.id,
            cells: [
              g.id,
              g.doc,
              site(d.warehouse),
              g.lines
                .map(
                  (l) =>
                    l.sku +
                    ' · ' +
                    l.qty +
                    ' / ' +
                    l.received +
                    ' / ' +
                    d.lines.find((x) => x.productId === l.productId)?.qty,
                )
                .join(', '),
              money(total(g.lines)),
              person(g.actor),
              date(g.time),
            ],
          },
        ]
      })
  if (page === 'dispatch')
    return s.db.orders.flatMap((o) => {
      const e = o.events.find((x) => x.status === 'shipped')
      return e && inside(e.time) && (!wh.value || o.warehouse === wh.value)
        ? [
            {
              id: o.id,
              cells: [
                o.id,
                o.customerName,
                site(o.warehouse),
                o.lines.reduce((n, l) => n + l.qty, 0),
                person(e.actor),
                date(e.time),
              ],
            },
          ]
        : []
    })
  return [...v.value.audit, ...s.failures]
    .sort((a, b) => b.time - a.time)
    .filter(
      (x) =>
        inside(x.time) &&
        ['login', 'logout', 'switchUser'].includes(x.action) === (page === 'sessions'),
    )
    .map((x) => ({
      id: x.id,
      cells: [
        date(x.time),
        person(x.actor),
        actionLabel(x.action),
        x.source || '—',
        actionLabel(x.summary) || '—',
        x.failed ? L('失败 · 本次会话', 'Failed · session') : L('成功', 'Success'),
      ],
    }))
})
</script>
<template>
  <div class="title">
    <h1>{{ T(page) }}</h1>
    <el-button v-if="page === 'inbox' && s.can('inbox.read')" @click="read('')">{{
      L('全部已读', 'Read all')
    }}</el-button>
  </div>
  <div class="vbar">
    <input type="date" v-model="from" :max="to" />—<input type="date" v-model="to" :min="from" />
    <select v-if="['dispatch', 'receipts'].includes(page)" v-model="wh">
      <option value="">{{ L('全部仓库', 'All sites') }}</option>
      <option v-for="w in v.books.warehouses" :key="w.id" :value="w.id">{{ w.name }}</option>
    </select>
    <template v-if="page === 'inbox'"
      ><select v-model="status">
        <option value="">{{ L('全部', 'All') }}</option>
        <option value="read">{{ L('已读', 'Read') }}</option>
        <option value="unread">
          {{ L('未读', 'Unread') }} ({{ v.messages.filter((x) => !x.read).length }})
        </option></select
      ><select v-model="type">
        <option value="">{{ L('全部分类', 'All types') }}</option>
        <option v-for="x in new Set(v.messages.map((x) => x.type))" :key="x" :value="x">
          {{ T(x) }}
        </option>
      </select></template
    >
  </div>
  <div class="vsplit" v-if="page === 'inbox'">
    <section class="panel" style="max-height: 62vh; overflow: auto">
      <button
        class="vline"
        v-for="m in messages"
        :class="{ chosen: id === m.id }"
        :key="m.id"
        @click="read(m.id)"
      >
        <span
          >{{ m.read ? '' : '● ' }}{{ T(m.type) }}　{{
            m.page === 'bulletins' ? m.body : m.source
          }}</span
        ><small>{{ date(m.time) }}</small></button
      ><el-empty v-if="!messages.length" />
    </section>
    <section class="panel">
      <template v-if="msg"
        ><h2>{{ T(msg.type) }}</h2>
        <small>{{ date(msg.time) }}</small>
        <p>{{ msg.source }}</p>
        <p>{{ T(msg.body) }}</p>
        <router-link
          v-if="s.can(msg.page)"
          :to="
            msg.page === 'orders'
              ? '/orders/' + msg.source
              : msg.page === 'inventory'
                ? '/inventory?q=' + encodeURIComponent(msg.source) + '&wh=' + msg.body
                : '/' + msg.page + '?id=' + msg.source
          "
          >{{ L('打开关联记录', 'Open record') }} →</router-link
        ></template
      ><el-empty v-else :description="L('请选择消息', 'Select a message')" />
    </section>
  </div>
  <Ledger v-else :name="page" :rows="records" :labels="labels" @reset="from = to = wh = ''" />
</template>

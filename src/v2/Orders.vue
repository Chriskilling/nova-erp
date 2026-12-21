<script setup lang="ts">
import { ref, computed, watch, onActivated, onDeactivated } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../store'
import { L, T } from '../locales'
import { date, money } from '../domain/model'
import { total } from './flow'
import { type Kind, type Doc, kinds } from './schema'
import Ledger from './Ledger.vue'
import { values } from './grid'
import DocumentSheet from './DocumentSheet.vue'
const props = defineProps<{ page: Kind | 'approval' }>(),
  page = props.page,
  center = page === 'approval',
  s = useApp(),
  r = useRoute()
const tab = ref(s.can('approval.decide') ? 'review' : 'mine'),
  status = ref(''),
  kind = ref(''),
  actor = ref(''),
  from = ref(''),
  to = ref('')
const v = computed(() => s.db.v2!),
  id = ref(''),
  editing = ref(false),
  opened = ref(false)
const person = (id: string) => s.db.users.find((u) => u.id === id)?.name || '—'
const wh = (key: string) => v.value.books.warehouses.find((x) => x.id === key)?.name
const state = (d: Doc) => (d.state === 'open' ? d.approval : d.state)
const list = computed(() =>
  v.value.docs.filter(
    (d) =>
      (center
        ? tab.value === 'review'
          ? s.can('approval.decide') && d.approval === 'review' && d.owner !== s.actor
          : tab.value === 'mine'
            ? d.owner === s.actor
            : d.history.some((h) => h.actor === s.actor && ['approve', 'reject'].includes(h.op))
        : d.kind === page) &&
      (!kind.value || d.kind === kind.value) &&
      (!actor.value || d.owner === actor.value) &&
      (!from.value || date(d.created).slice(0, 10) >= from.value) &&
      (!to.value || date(d.created).slice(0, 10) <= to.value) &&
      (!status.value ||
        (status.value === 'ready'
          ? d.approval === 'approved' && ['partial', 'open'].includes(d.state)
          : status.value === d.state || state(d) === status.value)),
  ),
)
const rows = computed(() =>
  list.value.map((d) => ({
    id: d.id,
    cells: [
      d.id,
      center ? T(d.kind) : d.partner || wh(d.warehouse) || '—',
      d.kind === 'transfer'
        ? wh(d.to) || '—'
        : !center && d.kind === 'counting'
          ? d.lines.reduce((n, l) => n + l.book, 0)
          : wh(d.warehouse) || '—',
      person(d.owner),
      d.lines.reduce((n, l) => n + l.qty, 0),
      total(d.lines) ? money(total(d.lines)) : '—',
      T(state(d)),
      date(d.created),
    ],
  })),
)
const labels = computed(() => [
  L('单据编号', 'Document'),
  center
    ? L('业务类型', 'Type')
    : page === 'transfer'
      ? L('调出仓', 'From')
      : page === 'counting'
        ? L('盘点仓', 'Count site')
        : L('往来单位', 'Partner'),
  page === 'transfer'
    ? L('调入仓', 'To')
    : page === 'counting'
      ? L('账面数量', 'Book units')
      : L('仓库', 'Warehouse'),
  ...values('发起人|数量|金额|状态|创建时间', 'Owner|Units|Amount|Status|Created'),
])
function open(key = '') {
  id.value = key
  editing.value = !key
  opened.value = true
}
function switchTab(i: number) {
  tab.value = ['review', 'mine', 'past'][i]
  reset()
}
function saved(k: string) {
  id.value = k
  editing.value = false
}
function reset() {
  kind.value = status.value = actor.value = from.value = to.value = ''
}
const ledgerKey = ref(0)
function init() {
  if (r.name !== page) return
  if (r.query.status || r.query.tab) {
    reset()
    ledgerKey.value++
  }
  if (r.query.status) status.value = String(r.query.status)
  if (r.query.tab === 'review' && s.can('approval.decide')) tab.value = 'review'
  if (r.query.new && !center && s.can(page + '.create')) open()
  else if (
    r.query.id &&
    v.value.docs.some(
      (x) =>
        x.id === r.query.id &&
        (center
          ? x.owner === s.actor ||
            s.can('approval.decide') ||
            x.history.some((h) => h.actor === s.actor && ['approve', 'reject'].includes(h.op))
          : x.kind === page),
    )
  )
    open(String(r.query.id))
}
watch(() => r.fullPath, init)
onActivated(init)
onDeactivated(() => (opened.value = false))
init()
</script>
<template>
  <div class="title">
    <h1>
      {{ T(page) }} <small>{{ rows.length }}</small>
    </h1>
    <el-button v-if="!center && s.can(page + '.create')" type="primary" @click="open()"
      >＋ {{ L('新建', 'New') }}{{ T(page) }}</el-button
    >
  </div>
  <div class="vbar" v-if="center">
    <template
      v-for="(name, i) in values(
        '待我审批|我发起的|我已审批',
        'My reviews|Submitted by me|Reviewed by me',
      )"
      :key="name"
    >
      <button
        v-if="i !== 0 || s.can('approval.decide')"
        class="vbtn"
        :class="{ chosen: tab === ['review', 'mine', 'past'][i] }"
        @click="switchTab(i)"
      >
        {{ name }}
      </button></template
    >
  </div>
  <Ledger :key="ledgerKey" :name="page" :rows="rows" :labels="labels" :width="108" @reset="reset">
    <template #filters>
      <select v-if="center" v-model="kind">
        <option value="">{{ L('全部类型', 'All types') }}</option>
        <option v-for="k in kinds" :key="k" :value="k">{{ T(k) }}</option>
      </select>
      <select :aria-label="L('状态', 'Status')" v-model="status">
        <option value="">{{ L('全部状态', 'All statuses') }}</option>
        <option v-if="page === 'purchase'" value="ready">
          {{ L('待收货', 'To receive') }}
        </option>
        <option
          v-for="x in [
            'draft',
            'review',
            'approved',
            'withdrawn',
            'rejected',
            'partial',
            'closed',
            'cancelled',
            'open',
          ]"
          :key="x"
          :value="x"
        >
          {{ T(x) }}
        </option>
      </select>
      <select :aria-label="L('发起人', 'Owner')" v-model="actor">
        <option value="">{{ L('全部发起人', 'All owners') }}</option>
        <option v-for="u in s.db.users" :key="u.id" :value="u.id">
          {{ u.name }}
        </option>
      </select>
      <input type="date" v-model="from" :max="to" />—<input type="date" v-model="to" :min="from" />
    </template>
    <template #cell="{ k, id: key, value }"
      ><button class="vbtn" v-if="k === 'field0'" @click="open(key)">
        {{ value }}</button
      ><span
        v-else-if="k === 'field6'"
        class="pill"
        :class="value === T('review') ? 'pending' : value === T('closed') ? 'done' : ''"
        >{{ value }}</span
      ><template v-else>{{ value }}</template></template
    >
    <template #default="{ id: key }"
      ><button class="vbtn" @click="open(key)">
        {{ L('查看详情', 'Details') }}
      </button></template
    >
  </Ledger>
  <DocumentSheet
    v-if="opened"
    :id="id"
    :kind="v.docs.find((x) => x.id === id)?.kind || (page as Kind)"
    :edit="editing"
    @close="opened = false"
    @saved="saved"
  />
</template>

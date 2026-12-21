<script setup lang="ts">
import { queries } from '../services'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useApp } from '../store'
import { L, T } from '../locales'
import { date, day, money, maxQty } from '../domain/model'
import { balance } from '../domain/commands'
import { confirmDiscard, useUnsaved } from '../unsaved'
import type { Doc, Kind, Part } from './schema'
import { original, returned, total, stockVersion } from './flow'
const props = defineProps<{ id: string; kind: Kind; edit: boolean }>(),
  emit = defineEmits<{ close: []; saved: [id: string] }>()
const s = useApp(),
  r = useRoute(),
  k = props.kind,
  buy = k === 'purchase',
  count = k === 'counting',
  ret = k === 'refund' || k === 'back'
const v = computed(() => s.db.v2!),
  current = computed(() => queries.document(s.db, props.id)),
  editing = ref(props.edit),
  comment = ref(''),
  qty = ref<number[]>([])
const newLine = (): Part => ({
  productId: '',
  name: '',
  sku: '',
  book: 0,
  qty: 1,
  received: 0,
  priceFen: 0,
})
const a = ref<Doc>(
  JSON.parse(
    JSON.stringify(
      current.value || {
        warehouse: r.query.wh || 'SZ',
        vendor: '',
        to: '',
        source: r.query.source || '',
        note: '',
        eta: date(Date.now() + day * 5).slice(0, 10),
        lines: [newLine()],
      },
    ),
  ),
)
const d = computed(() => (editing.value ? a.value : current.value || a.value))
const originalOptions = computed(() =>
  k === 'refund'
    ? s.db.orders.filter((o) => o.status === 'done').map((o) => [o.id, o.customerName])
    : v.value.docs
        .filter((x) => x.kind === 'purchase' && x.lines.some((l) => l.received))
        .map((x) => [x.id, x.partner]),
)
const origin = computed(() => original(s.db, k, a.value.source))
const warehouses = computed(() => v.value.books.warehouses.filter((w) => w.active))
const products = computed(() =>
  ret
    ? origin.value?.lines.map((l) => ({
        id: l.productId,
        name: l.name,
        sku: l.sku,
      })) || []
    : s.db.products.filter((p) => !buy || p.active),
)
const wh = (id: string) => v.value.books.warehouses.find((x) => x.id === id)?.name || '—'
const user = (id: string) => s.db.users.find((u) => u.id === id)?.name
function choose(l: Part) {
  const p = s.db.products.find((p) => p.id === l.productId)
  if (!p) return
  l.sku = p.sku
  l.name = p.name
  l.book = balance(p, a.value.warehouse)
  l.version = stockVersion(s.db, p.id, a.value.warehouse)
  if (count) l.qty = l.book
  l.priceFen = ret
    ? origin.value?.lines.find((i) => i.productId === p.id)?.priceFen || 0
    : buy
      ? p.buy || p.priceFen
      : 0
}
function changeSource() {
  a.value.warehouse = origin.value?.warehouse || 'SZ'
  a.value.lines = [newLine()]
}
if (props.edit && ret && a.value.source) changeSource()
if (props.edit && r.query.sku) {
  a.value.lines[0].productId = String(r.query.sku)
  choose(a.value.lines[0])
}
const initial = ref(JSON.stringify(a.value))
const canEdit = computed(
  () =>
    d.value.state === 'open' &&
    d.value.owner === s.actor &&
    s.can(k + '.create') &&
    ['withdrawn', 'draft', 'rejected'].includes(d.value.approval),
)
const execute = computed(
  () =>
    d.value.approval === 'approved' &&
    ['open', 'partial'].includes(d.value.state) &&
    s.can(k + '.execute'),
)
watch(
  current,
  (x) => {
    if (x) {
      qty.value = x.lines.map((l) => l.qty - l.received)
      if (!editing.value) a.value = JSON.parse(JSON.stringify(x))
    }
  },
  { immediate: true },
)
useUnsaved(
  () =>
    (editing.value && JSON.stringify(a.value) !== initial.value) ||
    !!comment.value ||
    (buy &&
      execute.value &&
      qty.value.some((n, i) => n !== d.value.lines[i].qty - d.value.lines[i].received)),
)
function close() {
  if (!s.busy && confirmDiscard()) emit('close')
}
function startEdit() {
  editing.value = true
  initial.value = JSON.stringify(a.value)
}
const print = () => window.print()
async function act(op: string) {
  if (s.busy) return
  const invalid = document.querySelector<HTMLInputElement>('.vdoc :invalid')
  if (invalid && ['draft', 'receive'].includes(op)) {
    invalid.focus()
    ElMessage.error(T('invalid'))
    return
  }
  if (op === 'reject' && !comment.value.trim()) {
    document.querySelector<HTMLInputElement>('.vdoc [name=comment]')?.focus()
    ElMessage.error(L('请填写驳回原因', 'Enter a reason for rejection'))
    return
  }
  if (
    ['execute', 'receive', 'cancel', 'approve', 'reject'].includes(op) &&
    !(await ElMessageBox.confirm(d.value.id + ' · ' + T(k), T(op)).then(
      () => true,
      () => false,
    ))
  )
    return
  if (
    await s.actions.document(k, {
      op,
      id: props.id || undefined,
      draft: a.value,
      round: d.value.round,
      note: comment.value,
      amounts: qty.value,
      token: String(d.value.history?.length),
    })
  ) {
    comment.value = ''
    if (op === 'draft') {
      editing.value = false
      emit('saved', props.id || v.value.docs[0].id)
    }
  }
}
</script>
<template>
  <el-drawer
    :model-value="true"
    append-to-body
    :before-close="close"
    :title="T(k) + '　' + (d.id || L('新建单据', 'New document'))"
    size="min(1060px,100vw)"
    :close-on-click-modal="false"
  >
    <div class="vdoc printV">
      <h2>
        Nova ERP　/　{{ T(k) }}　{{ d.id }}　<span v-if="d.id" class="pill"
          >{{ T(d.approval) }} · {{ T(d.state) }}</span
        >
      </h2>
      <div class="vgrid" v-if="editing">
        <label v-if="ret"
          >{{ L('来源单据', 'Original order')
          }}<select required name="source" v-model="a.source" @change="changeSource">
            <option value="">—</option>
            <option v-for="[id, name] in originalOptions" :key="id" :value="id">
              {{ id }} · {{ name }}
            </option>
          </select></label
        >
        <label v-if="buy"
          >{{ L('供应商', 'Supplier')
          }}<select required name="vendor" v-model="a.vendor">
            <option value="">—</option>
            <option
              v-for="w in v.books.suppliers.filter((w) => w.active)"
              :value="w.id"
              :key="w.id"
            >
              {{ w.name }}
            </option>
          </select></label
        >
        <label
          >{{ k === 'transfer' ? L('调出仓', 'From') : L('仓库', 'Warehouse')
          }}<select
            name="wh"
            :disabled="ret"
            v-model="a.warehouse"
            @change="a.lines.forEach(choose)"
          >
            <option v-for="x in warehouses" :key="x.id" :value="x.id">
              {{ x.name }}
            </option>
          </select></label
        >
        <label v-if="k === 'transfer'"
          >{{ L('调入仓', 'To')
          }}<select required name="to" v-model="a.to">
            <option value="">—</option>
            <option
              v-for="x in warehouses.filter((x) => x.id !== a.warehouse)"
              :key="x.id"
              :value="x.id"
            >
              {{ x.name }}
            </option>
          </select></label
        >
        <label v-if="buy"
          >{{ L('预计到货', 'Expected date') }}<input required type="date" v-model="a.eta"
        /></label>
      </div>
      <div class="vgrid" v-else>
        <label
          >{{ L('发起人', 'Owner') }}<b>{{ user(d.owner) }}　{{ date(d.created) }}</b></label
        ><label
          >{{ L('仓库', 'Warehouse')
          }}<b>{{ wh(d.warehouse) }} {{ d.kind === 'transfer' ? ' → ' + wh(d.to) : '' }}</b></label
        ><label v-if="d.partner"
          >{{ d.partner }}<b>{{ d.source || d.eta }}</b></label
        >
      </div>
      <h2>{{ L('商品明细', 'Line items') }}</h2>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>{{ L('商品 / SKU', 'Product / SKU') }}</th>
              <th v-if="ret">
                {{ L('原数量 / 已退', 'Original / Returned') }}
              </th>
              <th v-if="!ret">{{ L('账面库存', 'Book stock') }}</th>
              <th>{{ count ? L('实盘', 'Counted') : L('数量', 'Units') }}</th>
              <th v-if="count">{{ L('差异', 'Difference') }}</th>
              <template v-if="buy || ret"
                ><th>{{ L('单价', 'Price') }}</th>
                <th>{{ L('小计', 'Subtotal') }}</th></template
              >
              <th v-if="buy && !editing">
                {{ L('已收 / 剩余', 'Received / Due') }}
              </th>
              <th v-if="execute && buy">{{ L('本次入库', 'Receive now') }}</th>
              <th v-if="editing"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in d.lines" :key="i">
              <td>
                <select
                  v-if="editing"
                  required
                  :aria-label="T('products')"
                  name="sku"
                  v-model="l.productId"
                  @change="choose(l)"
                >
                  <option value="">—</option>
                  <option v-for="p in products" :value="p.id" :key="p.id">
                    {{ p.sku }} · {{ p.name }}
                  </option></select
                ><template v-else
                  >{{ l.name }}<br /><small>{{ l.sku }}</small></template
                >
              </td>
              <td v-if="ret">
                {{ origin?.lines.find((x) => x.productId === l.productId)?.qty || 0 }}
                /
                {{ returned(s.db, d.source, l.productId) }}
              </td>
              <td v-else>{{ l.book }}</td>
              <td>
                <input
                  v-if="editing"
                  type="number"
                  required
                  :max="maxQty"
                  :aria-label="L('数量', 'Units')"
                  name="units"
                  :min="count ? 0 : 1"
                  v-model.number="l.qty"
                /><template v-else>{{ l.qty }}</template>
              </td>
              <td v-if="count">
                {{ l.qty - l.book }}
                {{ l.qty === l.book ? '' : T(l.qty > l.book ? 'gain' : 'loss') }}
              </td>
              <template v-if="buy || ret"
                ><td>
                  <input
                    v-if="buy && editing"
                    required
                    :aria-label="L('单价', 'Price')"
                    name="cost"
                    type="number"
                    step=".01"
                    min=".01"
                    :value="l.priceFen / 100"
                    @change="
                      l.priceFen = Math.round(
                        Number(($event.target as HTMLInputElement).value) * 100,
                      )
                    "
                  /><template v-else>{{ money(l.priceFen) }}</template>
                </td>
                <td>{{ money(l.priceFen * l.qty) }}</td></template
              >
              <td v-if="buy && !editing">{{ l.received }} / {{ l.qty - l.received }}</td>
              <td v-if="execute && buy">
                <input
                  type="number"
                  required
                  :aria-label="T('receive')"
                  name="received"
                  v-model.number="qty[i]"
                  min="0"
                  :max="l.qty - l.received"
                />
              </td>
              <td v-if="editing">
                <button class="vbtn" :disabled="d.lines.length === 1" @click="a.lines.splice(i, 1)">
                  ×
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="vbar doc-total">
        <el-button v-if="editing" @click="a.lines.push(newLine())"
          >＋ {{ L('添加商品', 'Add item') }}</el-button
        ><b style="margin-left: auto"
          >{{ L('合计', 'Total') }}　{{ d.lines.reduce((n, l) => n + Number(l.qty), 0) }}　{{
            buy || ret ? money(total(d.lines)) : ''
          }}</b
        >
      </div>
      <label v-if="editing"
        >{{ ret ? L('退货原因（必填）', 'Return reason (required)') : L('备注', 'Notes')
        }}<input :required="ret" name="note" v-model="a.note" maxlength="180"
      /></label>
      <template v-else
        ><p>{{ d.note }}</p>
        <div class="vbar" v-if="r.name === 'approval' && s.can(k)">
          <router-link :to="'/' + k + '?id=' + d.id"
            >{{ L('打开原始单据', 'Open source document') }} →</router-link
          >
        </div>
        <div v-if="buy && s.can('back')" class="vbar">
          <router-link
            v-for="link in v.docs.filter((x) => x.kind === 'back' && x.source === d.id)"
            :key="link.id"
            :to="'/back?id=' + link.id"
            >{{ T('back') }} · {{ link.id }}</router-link
          >
        </div>
        <div class="vbar" v-if="d.source">
          <router-link
            v-if="k === 'refund' && s.can('orders') && s.db.orders.some((o) => o.id === d.source)"
            :to="'/orders/' + d.source"
            >{{ d.source }}</router-link><router-link
            v-if="k === 'back' && s.can('purchase') && v.docs.some((x) => x.id === d.source)"
            :to="'/purchase?id=' + d.source"
            >{{ d.source }}</router-link
          >
        </div>
        <div v-if="buy" class="vbar">
          <span v-for="g in v.receipts.filter((x) => x.doc === d.id)" :key="g.id"
            >{{ g.id }} · {{ date(g.time) }} · {{ user(g.actor) }} ·
            {{ money(total(g.lines)) }}</span
          >
        </div>
        <h2>{{ L('审批与执行记录', 'Approval & activity') }}</h2>
        <div class="timeline" v-for="(step, i) in d.history" :key="i">
          <small>{{ date(step.time) }} · #{{ step.round }}</small
          >　{{ user(step.actor) }}　<b>{{ T(step.op) }}</b
          >　{{ step.note }}
        </div>
        <label v-if="d.approval === 'review' && s.can('approval.decide') && d.owner !== s.actor"
          >{{ L('审批意见（驳回必填）', 'Comment (required for rejection)')
          }}<input name="comment" v-model="comment" /></label
      ></template>
    </div>
    <template #footer>
      <div class="vbar" style="justify-content: flex-end; margin: 0">
        <el-button @click="close">{{ L('关闭', 'Close') }}</el-button>
        <el-button type="primary" v-if="editing" :loading="s.busy" @click="act('draft')">{{
          L('保存草稿', 'Save draft')
        }}</el-button>
        <template v-else>
          <el-button v-if="s.can(k + '.export')" @click="print">{{ L('打印', 'Print') }}</el-button>
          <template v-if="canEdit"
            ><el-button @click="startEdit">{{ T('edit') }}</el-button
            ><el-button type="primary" :loading="s.busy" @click="act('submit')">{{
              T('submit')
            }}</el-button></template
          >
          <el-button
            v-if="d.owner === s.actor && d.approval === 'review' && s.can(k + '.create')"
            @click="act('withdraw')"
            >{{ T('withdraw') }}</el-button
          >
          <el-button
            v-if="
              (d.owner === s.actor || s.actor === 'admin') &&
              s.can(k + '.create') &&
              d.state === 'open' &&
              d.approval !== 'review'
            "
            @click="act('cancel')"
            >{{ L('取消单据', 'Cancel document') }}</el-button
          >
          <template
            v-if="d.approval === 'review' && s.can('approval.decide') && d.owner !== s.actor"
            ><el-button type="danger" plain :loading="s.busy" @click="act('reject')">{{
              T('reject')
            }}</el-button
            ><el-button type="primary" :loading="s.busy" @click="act('approve')">{{
              T('approve')
            }}</el-button></template
          >
          <el-button
            v-if="execute"
            type="primary"
            :loading="s.busy"
            @click="act(buy ? 'receive' : 'execute')"
            >{{ buy ? L('确认收货', 'Receive items') : L('确认执行', 'Execute now') }}</el-button
          >
          <router-link
            v-if="buy && s.can('back.create') && d.lines.some((l) => l.received)"
            :to="'/back?new=1&source=' + d.id"
            >{{ T('back') }}</router-link
          >
        </template>
      </div>
    </template></el-drawer
  >
</template>

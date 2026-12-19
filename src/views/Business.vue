<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { Plus, Download } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { L, T, cats } from '../locales'
import {
  money,
  date,
  deletionReasons,
  type Page,
  type Product,
  type Order,
  type Customer,
  type Movement,
} from '../domain/model'
import BusinessForm from './BusinessForm.vue'
import Thumb from '../components/Thumb.vue'
import SearchForm from '../components/SearchForm.vue'
import DataTable from '../components/DataTable.vue'
import PB from '../components/PermissionButton.vue'
const s = useApp(),
  route = useRoute(),
  router = useRouter(),
  scope = route.name as Page
const form = ref<InstanceType<typeof BusinessForm>>()
const inv = scope === 'inventory',
  goods = scope === 'products',
  orders = scope === 'orders',
  logs = scope === 'logs',
  customers = scope === 'customers'
const initial = () => ({ q: '', status: '', category: '', from: '', to: '' })
const source = initial()
for (const k of Object.keys(source) as (keyof typeof source)[]) {
  const value = route.query[k]
  if (typeof value === 'string') source[k] = value
}
const criteria = ref(source),
  filter = ref({ ...criteria.value })
const page = ref(Math.max(1, Math.floor(Number(route.query.page) || 1))),
  size = ref([10, 20, 50].includes(Number(route.query.size)) ? Number(route.query.size) : 20),
  selected = ref<string[]>([])
function apply(reset = false) {
  if (reset) criteria.value = initial()
  page.value = 1
  filter.value = { ...criteria.value }
}
const byId = computed(() => new Map(s.db.products.map((p) => [p.id, p])))
function product(id: string) {
  return byId.value.get(id)!
}
const statusOptions = computed(() =>
  goods
    ? { on: L('上架', 'Active'), off: L('下架', 'Offline') }
    : inv
      ? {
          low: L('库存预警', 'Low stock'),
          empty: L('缺货', 'Out of stock'),
          normal: L('正常', 'Normal'),
        }
      : Object.fromEntries(
          (orders ? ['pending', 'shipped', 'done', 'cancelled'] : ['initial', 'in', 'out', 'ship']).map(
            (k) => [k, T(k)],
          ),
        ),
)
const rows = computed(() => {
  const { q, status, category, from, to } = filter.value
  const match = (...v: string[]) => v.join(' ').toLowerCase().includes(q.trim().toLowerCase())
  const range = (t: number) =>
    (!from || date(t).slice(0, 10) >= from) && (!to || date(t).slice(0, 10) <= to)
  if (orders)
    return s.db.orders.filter(
      (o) => match(o.id, o.customerName) && (!status || status === o.status) && range(o.events[0].time),
    )
  if (logs)
    return s.db.logs.filter(
      (m) =>
        match(product(m.productId).name, product(m.productId).sku, m.source) &&
        (!status || m.type === status) &&
        range(m.time),
    )
  if (customers) return s.db.customers.filter((c) => match(c.name, c.phone, c.email))
  return s.db.products.filter(
    (p) =>
      match(p.name, p.sku) &&
      (!category || category === cats[p.category]) &&
      (!status ||
        (goods
          ? (status === 'on') === p.active
          : status === 'low'
            ? p.stock <= p.threshold
            : status === 'empty'
              ? !p.stock
              : p.stock > p.threshold)),
  )
})
const list = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value))
page.value = Math.min(page.value, Math.max(1, Math.ceil(rows.value.length / size.value)))
watch([page, size, filter, rows], () => {
  selected.value = []
  page.value = Math.max(1, Math.min(page.value, Math.ceil(rows.value.length / size.value)))
  if (route.name === scope)
    router.replace({
      query: {
        ...Object.fromEntries(Object.entries(filter.value).filter(([, v]) => v)),
        page: String(page.value),
        size: String(size.value),
      },
    })
})
const createText = computed(() =>
  goods
    ? L('新增商品', 'New product')
    : customers
      ? L('新增客户', 'New customer')
      : L('创建订单', 'New order'),
)
async function remove(ids: string[]) {
  const blocked = goods
    ? s.db.products
        .filter((p) => ids.includes(p.id))
        .flatMap((p) => {
          const reasons = deletionReasons(s.db, p)
          return reasons.length
            ? [
                p.sku +
                  ' · ' +
                  reasons
                    .map((k) => (k === 'inventory' ? L('库存余额 ', 'Stock ') + p.stock : T(k)))
                    .join(' / '),
              ]
            : []
        })
    : []
  if (blocked.length) {
    await ElMessageBox.alert(
      blocked.join('\n'),
      L('整批未删除，可改为下架', 'Nothing deleted. Deactivate instead.'),
      { type: 'warning', customClass: 'blocked-list' },
    ).catch(() => {})
    return
  }
  if (
    await confirmOp(
      T('delete'),
      ids.length +
        ' · ' +
        rows.value
          .filter((r) => ids.includes(r.id))
          .map((r) => ('name' in r ? r.name : r.id))
          .join(', '),
    )
  )
    await s.run(scope + '.delete', goods ? ids : ids[0])
}
function confirmOp(op: string, name: string) {
  return ElMessageBox.confirm(name + ' ?', op, { type: 'warning' }).then(
    () => true,
    () => false,
  )
}
async function change(o: Order, op: string) {
  if (await confirmOp(T(op), o.id)) await s.run('orders.' + op, o.id)
}
const exporting = ref(false)
async function excel() {
  if (exporting.value || !rows.value.length) return
  const records = rows.value as Product[] | Order[]
  exporting.value = true
  try {
    const { download } = await import('../export')
    await download(records, scope)
    ElMessage.success(
      L('已导出 ' + records.length + ' 条记录', 'Exported ' + records.length + ' records'),
    )
  } catch {
    ElMessage.error(L('导出失败，请重试', 'Export failed. Please retry.'))
  } finally {
    exporting.value = false
  }
}
const hint = computed(() =>
  orders
    ? L('订单号 / 客户', 'Order / customer')
    : customers
      ? L('名称 / 电话 / 邮箱', 'Name / phone / email')
      : L('商品名称 / SKU', 'Product / SKU'),
)
const statusTitle = computed(() => L('全部状态', 'All statuses'))
</script>
<template>
  <div class="title">
    <h1>
      {{ T(scope) }} <small class="count">{{ rows.length }}</small>
    </h1>
    <div>
      <PB v-if="selected.length" code="products.delete" type="danger" plain @click="remove(selected)"
        >{{ T('delete') }} ({{ selected.length }})</PB
      >
      <PB
        v-if="orders || goods"
        :code="scope + '.export'"
        :icon="Download"
        :disabled="!rows.length"
        :loading="exporting"
        @click="excel"
        >{{ T('export') }} Excel</PB
      >
      <PB
        v-if="orders || goods || customers"
        :code="scope + '.create'"
        type="primary"
        :icon="Plus"
        @click="form?.open('create')"
        >{{ createText }}</PB
      >
    </div>
  </div>
  <section class="panel business" :class="scope">
    <div class="tabs" v-if="(inv || logs) && s.can('logs') && s.can('inventory')">
      <router-link to="/inventory">{{ L('库存查询', 'Stock') }}</router-link><router-link
        to="/inventory/logs"
        >{{ T('logs') }}</router-link
      >
    </div>
    <SearchForm v-model="criteria.q" :placeholder="hint" @query="apply()" @reset="apply(true)">
      <select v-if="goods || inv" v-model="criteria.category" aria-label="category">
        <option value="">{{ L('全部分类', 'All categories') }}</option>
        <option v-for="k in cats" :value="k" :key="k">{{ T(k) }}</option>
      </select>
      <select v-if="!customers" v-model="criteria.status" aria-label="status">
        <option value="">{{ logs ? L('全部类型', 'All types') : statusTitle }}</option>
        <option v-for="(label, k) in statusOptions" :value="k" :key="k">{{ label }}</option>
      </select>
      <div class="period" v-if="orders || logs">
        <input type="date" aria-label="from" v-model="criteria.from" :max="criteria.to" />—<input
          type="date"
          aria-label="to"
          v-model="criteria.to"
          :min="criteria.from"
        />
      </div>
    </SearchForm>
    <DataTable :total="rows.length" v-model:page="page" v-model:size="size" @reset="apply(true)">
      <template #empty
        ><PB
          v-if="
            (orders || goods || customers) &&
            !s.db[orders ? 'orders' : goods ? 'products' : 'customers'].length
          "
          :code="scope + '.create'"
          type="primary"
          @click="form?.open('create')"
          >{{ createText }}</PB
        ></template
      >
      <template #head>
        <th v-if="goods && s.can('products.delete')">
          <input
            type="checkbox"
            aria-label="all"
            :indeterminate="!!selected.length && selected.length !== list.length"
            :checked="!!list.length && selected.length === list.length"
            @change="selected = selected.length === list.length ? [] : list.map((p) => p.id)"
          />
        </th>
        <template v-if="goods || inv"
          ><th>{{ L('商品信息', 'Product') }}</th>
          <th>{{ L('分类', 'Category') }}</th>
          <th class="num" v-if="goods">{{ L('单价', 'Unit price') }}</th>
          <th>{{ L('现有库存', 'Stock') }}</th>
          <th>{{ L('预警阈值', 'Threshold') }}</th>
          <th>{{ L('状态', 'Status') }}</th></template
        >
        <template v-if="orders"
          ><th>{{ L('订单编号', 'Order') }}</th>
          <th>{{ L('客户', 'Customer') }}</th>
          <th>{{ L('商品件数', 'Units') }}</th>
          <th class="num">{{ L('金额', 'Total') }}</th>
          <th>{{ L('订单状态', 'Status') }}</th>
          <th>{{ L('创建时间', 'Created') }}</th></template
        >
        <template v-if="customers"
          ><th>{{ L('客户名称', 'Customer') }}</th>
          <th>{{ L('电话', 'Phone') }}</th>
          <th>{{ L('邮箱', 'Email') }}</th>
          <th>{{ L('创建时间', 'Created') }}</th></template
        >
        <template v-if="logs"
          ><th
            v-for="label in L(
              '商品,类型,变动前,变动量,结余,来源,原因,操作人,时间',
              'Item,Type,Before,Change,After,Source,Reason,Actor,Time',
            ).split(',')"
            :key="label"
          >
            {{ label }}
          </th></template
        >
        <th v-else>{{ L('操作', 'Actions') }}</th></template
      >
      <template v-if="goods || inv">
        <tr v-for="p in list as Product[]" :key="p.id" :class="{ picked: selected.includes(p.id) }">
          <td v-if="goods && s.can('products.delete')">
            <input type="checkbox" v-model="selected" :value="p.id" :aria-label="p.sku" />
          </td>
          <td>
            <div class="cell">
              <Thumb :image="p.image" />
              <div>
                <strong>{{ p.name }}</strong><small>{{ p.sku }}</small>
              </div>
            </div>
          </td>
          <td>{{ T(cats[p.category]) }}</td>
          <td v-if="goods" class="num">{{ money(p.priceFen) }}</td>
          <td>
            <b :class="{ 'stock-alert': p.stock <= p.threshold }">{{ p.stock }}</b>
          </td>
          <td>{{ p.threshold }}</td>
          <td>
            <span
              class="pill"
              :class="
                goods
                  ? p.active
                    ? 'done'
                    : ''
                  : !p.stock
                    ? 'danger'
                    : p.stock <= p.threshold
                      ? 'pending'
                      : 'done'
              "
              >{{
                goods
                  ? p.active
                    ? L('上架', 'Active')
                    : L('下架', 'Offline')
                  : !p.stock
                    ? L('缺货', 'Out')
                    : p.stock <= p.threshold
                      ? L('库存预警', 'Low stock')
                      : L('正常', 'Normal')
              }}</span
            >
          </td>
          <td v-if="goods">
            <span v-if="!s.can('products.edit') && !s.can('products.delete') && !s.can('inventory')">{{
              L('只读', 'Read only')
            }}</span>
            <PB code="products.edit" link type="primary" @click="form?.open('edit', p.id)">{{
              T('edit')
            }}</PB><PB code="products.delete" link type="danger" @click="remove([p.id])">{{
              T('delete')
            }}</PB
            ><router-link
              v-if="!s.can('products.edit') && s.can('inventory')"
              :to="{ path: '/inventory', query: { q: p.sku } }"
              >{{ L('查看库存', 'Stock') }}</router-link
            >
          </td>
          <td v-else>
            <PB
              v-for="a in ['in', 'out']"
              :key="a"
              :code="'inventory.' + a"
              link
              type="primary"
              @click="form?.open(a, p.id)"
              >{{ T(a) }}</PB><router-link
              v-if="s.can('logs')"
              :to="{ path: '/inventory/logs', query: { q: p.sku } }"
              >{{ T('logs') }}</router-link
            ><span v-if="!s.can('logs') && !s.can('inventory.in') && !s.can('inventory.out')">{{
              L('只读', 'Read only')
            }}</span>
          </td>
        </tr></template
      >
      <template v-if="orders"
        ><tr v-for="o in list as Order[]" :key="o.id">
          <td>
            <router-link :to="'/orders/' + o.id">{{ o.id }}</router-link><small class="inline-date">{{
              date(o.events[0].time)
            }}</small>
          </td>
          <td>{{ o.customerName }}</td>
          <td>{{ o.lines.reduce((n, l) => n + l.qty, 0) }}</td>
          <td class="num">{{ money(o.totalFen) }}</td>
          <td>
            <span :class="['pill', o.status]">{{ T(o.status) }}</span>
          </td>
          <td>{{ date(o.events[0].time) }}</td>
          <td>
            <router-link :to="'/orders/' + o.id">{{ L('详情', 'Details') }}</router-link><PB
              v-for="a in o.status === 'pending'
                ? ['ship', 'cancel']
                : o.status === 'shipped'
                  ? ['complete']
                  : []"
              :key="a"
              :code="'orders.' + a"
              type="primary"
              link
              @click="change(o, a)"
              >{{ T(a) }}</PB
            >
          </td>
        </tr></template
      >
      <template v-if="customers"
        ><tr v-for="c in list as Customer[]" :key="c.id">
          <td>
            <router-link :to="'/customers/' + c.id">{{ c.name }}</router-link>
          </td>
          <td>{{ c.phone || '—' }}</td>
          <td>{{ c.email || '—' }}</td>
          <td>{{ date(c.createdAt) }}</td>
          <td>
            <router-link :to="'/customers/' + c.id">{{ L('详情', 'Details') }}</router-link><PB
              code="customers.edit"
              link
              type="primary"
              @click="form?.open('edit', c.id)"
              >{{ T('edit') }}</PB
            ><PB code="customers.delete" link type="danger" @click="remove([c.id])">{{
              T('delete')
            }}</PB>
          </td>
        </tr></template
      >
      <template v-if="logs"
        ><tr v-for="m in list as Movement[]" :key="m.id">
          <td>
            {{ product(m.productId).name }}<small>{{ product(m.productId).sku }}</small>
          </td>
          <td>{{ T(m.type) }}</td>
          <td>{{ m.before }}</td>
          <td>
            <b class="pill" :class="m.delta > 0 ? 'done' : 'pending'"
              >{{ m.delta > 0 ? '+' : '' }}{{ m.delta }}</b
            >
          </td>
          <td>{{ m.after }}</td>
          <td>{{ m.source || '—' }}</td>
          <td>{{ m.reason || '—' }}</td>
          <td>{{ s.db.users.find((u) => u.id === m.actor)?.name }}</td>
          <td>{{ date(m.time) }}</td>
        </tr></template
      >
    </DataTable>
  </section>
  <BusinessForm :scope="scope" ref="form" @saved="page = 1" />
</template>

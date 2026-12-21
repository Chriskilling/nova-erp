<script setup lang="ts">
import {lowStock,stockState} from '../domain/model'
import ProductInfo from '../v2/ProductInfo.vue'
import { businessRows, initial } from '../services'
import { day, today } from '../domain/model'
import { exportRows } from '../v2/grid'
import { onMounted, onDeactivated, nextTick, computed, ref, watch, defineAsyncComponent } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { Plus, Download } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { L, T, cats } from '../locales'
import {
  date,
  deletionReasons,
  type Page,
  type Product,
  type Order,
  type Movement,
} from '../domain/model'
import { businessColumns, type Entry } from '../table/businessColumns'
import { snapshot } from '../api'
import BusinessForm from './BusinessForm.vue'
import Thumb from '../components/Thumb.vue'
import SearchForm from '../components/SearchForm.vue'
import DataTable from '../components/DataTable.vue'
import PB from '../components/PermissionButton.vue'
const s = useApp(),
  route = useRoute(),
  router = useRouter(),
  scope = route.name as Page
const preview = ref<Order>()
const OrderPreview = defineAsyncComponent(() => import('../print/OrderPreview.vue'))
const ImportDialog = defineAsyncComponent(() => import('../import/ImportDialog.vue'))
const importing = ref(false)
const form = ref<InstanceType<typeof BusinessForm>>()
const inv = scope === 'inventory',
  goods = scope === 'products',
  orders = scope === 'orders',
  logs = scope === 'logs',
  customers = scope === 'customers'
const detail = ref<Product>(),
  advanced = ref(false)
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
  if (reset) {
    criteria.value = initial()
    advanced.value = false
  }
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
          (orders
            ? ['pending', 'shipped', 'done', 'cancelled']
            : [
                'initial',
                'in',
                'out',
                'ship',
                'receive',
                'back',
                'refund',
                'gain',
                'loss',
                'transferIn',
                'transferOut',
              ]
          ).map((k) => [k, T(k)]),
        ),
)
const rows = computed(() => businessRows(s.db, scope, filter.value))
function period(n: number) {
  criteria.value.from = date(today() - (n - 1) * day).slice(0, 10)
  criteria.value.to = date(today()).slice(0, 10)
  apply()
}
const applied = computed(() =>
  Object.entries(filter.value)
    .filter(([, v]) => v)
    .map(([k, v]) => {
      const books = s.db.v2!.books
      if (k === 'status')
        return Object.entries(statusOptions.value).find(([key]) => key === v)?.[1] || v
      if (k === 'category') return T(v)
      if (k === 'from' || k === 'to')
        return (k === 'from' ? L('起', 'From') : L('止', 'To')) + ' ' + v
      if (k === 'q') return v
      return (
        [...books.brands, ...books.warehouses, ...books.categories].find((x) => x.id === v)?.name ||
        v
      )
    }),
)
const columns = computed(() => (logs ? undefined : businessColumns(scope)))
const rowStock = computed(() =>
  inv ? (rows.value as Product[]).reduce((n, p) => n + p.stock, 0) : 0,
)
const loading = ref(false)
async function refresh() {
  if (loading.value || s.busy) return
  loading.value = true
  try {
    const next = await snapshot()
    if (s.busy) return
    s.db = next
    ElMessage.success(L('已刷新', 'Refreshed'))
  } catch {
    ElMessage.error(L('刷新失败，请检查本地数据', 'Refresh failed. Check local data.'))
  } finally {
    loading.value = false
  }
}
watch(
  () => route.query,
  (query) => {
    if (route.name !== scope) return
    const next = initial()
    size.value = [10, 20, 50].includes(Number(query.size)) ? Number(query.size) : 20
    for (const k of Object.keys(next) as (keyof typeof next)[])
      if (typeof query[k] === 'string') next[k] = query[k]
    if (JSON.stringify(next) !== JSON.stringify(filter.value)) {
      criteria.value = next
      filter.value = { ...next }
    }
    page.value = Math.min(
      Math.max(1, Math.floor(Number(query.page) || 1)),
      Math.max(1, Math.ceil(rows.value.length / size.value)),
    )
  },
)
const list = computed(() =>
  rows.value.slice((page.value - 1) * size.value, page.value * size.value),
)
page.value = Math.min(page.value, Math.max(1, Math.ceil(rows.value.length / size.value)))
watch(rows, () => {
  selected.value = []
  page.value = Math.max(1, Math.min(page.value, Math.ceil(rows.value.length / size.value)))
})
watch([page, size, filter], () => {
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
    if (inv) {
      await exportRows(
        s,
        scope,
        ['SKU', T('products'), T('warehouses'), T('inventory')],
        (records as Product[]).map((p) => ({
          id: p.id,
          cells: [p.sku, p.name, filter.value.wh || 'Σ', p.stock],
        })),
      )
      return
    }
    await download(records, scope)
    await s.run(scope + '.export', records.length)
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
function finishImport() {
  importing.value = false
  apply(true)
}
function shortcut() {
  if (route.name !== scope || !route.query.new || !s.can(scope + (inv ? '.in' : '.create'))) return
  nextTick(() =>
    form.value?.open(
      inv ? 'in' : 'create',
      inv ? s.db.products[0]?.id : String(route.query.copy || ''),
      filter.value.wh,
    ),
  )
}
onMounted(shortcut)
watch(() => route.fullPath, shortcut)
onDeactivated(() => {
  detail.value = undefined
  importing.value = false
  preview.value = undefined
  form.value?.dismiss()
})
</script>
<template>
  <div class="title">
    <h1>
      {{ T(scope) }} <small class="count">{{ rows.length }}</small><small v-if="inv"
        >　{{ L('库存合计', 'Units') }} {{ rowStock }}</small
      >
    </h1>
    <div>
      <PB
        v-if="selected.length"
        code="products.edit"
        v-for="flag in [true, false]"
        :key="String(flag)"
        @click="
          s.run(
            'products.edit',
            selected.map((id) => ({ id, active: flag })),
          )
        "
        >{{ flag ? L('批量上架', 'Activate') : L('批量下架', 'Deactivate') }}</PB
      >
      <PB
        v-if="selected.length"
        code="products.delete"
        type="danger"
        plain
        @click="remove(selected)"
        >{{ T('delete') }} ({{ selected.length }})</PB
      >
      <PB v-if="goods" code="products.import" @click="importing = true">{{ T('import') }}</PB>
      <PB
        v-if="orders || goods || inv"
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
      <select v-if="inv || logs || orders" aria-label="warehouse" v-model="criteria.wh">
        <option value="">{{ L('全部仓库', 'All sites') }}</option>
        <option v-for="w in s.db.v2!.books.warehouses" :key="w.id" :value="w.id">
          {{ w.name }}
        </option>
      </select>
      <button type="button" class="vbtn" v-if="goods" @click="advanced = !advanced">
        {{ L('高级筛选', 'Advanced') }} {{ advanced ? '−' : '+' }}
      </button>
      <select v-if="goods && advanced" aria-label="group" v-model="criteria.group">
        <option value="">{{ L('全部细分类', 'All subcategories') }}</option>
        <option v-for="x in s.db.v2!.books.categories" :key="x.id" :value="x.id">
          {{ x.name }}
        </option>
      </select>
      <select v-if="goods && advanced" aria-label="brand" v-model="criteria.brand">
        <option value="">{{ L('全部品牌', 'All brands') }}</option>
        <option v-for="w in s.db.v2!.books.brands" :key="w.id" :value="w.id">{{ w.name }}</option>
      </select>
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
      <button type="button" v-if="orders || logs || inv" class="vbtn" @click="advanced = !advanced">
        {{ L('更多筛选', 'More filters') }} {{ advanced ? '−' : '+' }}
      </button>
      <template v-if="advanced && (orders || logs)"
        ><button type="button" class="vbtn" v-for="n in [7, 30, 90]" :key="n" @click="period(n)">
          {{ L('近 ' + n + ' 天', n + ' days') }}
        </button></template
      >
      <select v-if="advanced && inv" v-model="criteria.brand" :aria-label="T('brands')">
        <option value="">{{ L('全部品牌', 'All brands') }}</option>
        <option v-for="x in s.db.v2!.books.brands" :key="x.id" :value="x.id">{{ x.name }}</option>
      </select>
    </SearchForm>
    <div class="vbar" v-if="applied.length">
      <small>{{ L('已应用', 'Applied') }}</small
      ><span class="pill" v-for="(v, i) in applied" :key="i">{{ v }}</span
      ><button class="vbtn" @click="apply(true)">{{ L('清空筛选', 'Clear filters') }}</button>
    </div>
    <DataTable
      :columns="columns"
      :rows="logs ? undefined : (rows as Entry[])"
      :table-key="logs ? undefined : scope"
      :selectable="goods && (s.can('products.delete') || s.can('products.edit'))"
      v-model:selected="selected"
      :action-width="
        logs ? 0 : orders ? 220 : inv ? 215 : customers ? 188 : 154
      "
      :loading="loading"
      @refresh="refresh"
      :total="rows.length"
      v-model:page="page"
      v-model:size="size"
      @reset="apply(true)"
    >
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
      </template>
      <template #cell="{ row, column, value }">
        <div v-if="column.key === 'product' && 'sku' in row" class="cell">
          <button :aria-label="row.name" @click="detail = product(row.id)">
            <Thumb :image="row.image" />
          </button>
          <div>
            <button style="font-weight: 600; text-align: left" @click="detail = product(row.id)">
              {{ row.name }}</button><small>{{ row.sku }}</small>
          </div>
        </div>
        <b
          v-else-if="column.key === 'stock' && 'stock' in row"
          :class="{ 'stock-alert': lowStock(row) }"
          >{{row.stock.toLocaleString()}}<small v-if="goods" :class="'availability '+stockState(row)">{{stockState(row)==='empty'?L('已缺货','Out of stock'):lowStock(row)?L('库存不足','Low stock'):L('正常','In stock')}}</small></b
        >
        <span
          v-else-if="column.key === 'state' && 'stock' in row"
          class="pill"
          :class="
            goods
              ? row.active
                ? 'done'
                : ''
              : !row.stock
                ? 'danger'
                : lowStock(row)
                  ? 'pending'
                  : 'done'
          "
        >
          {{
            goods
              ? row.active
                ? L('上架', 'Active')
                : L('下架', 'Offline')
              : !row.stock
                ? L('缺货', 'Out')
                : lowStock(row)
                  ? L('库存预警', 'Low stock')
                  : L('正常', 'Normal')
          }}
        </span>
        <router-link
          v-else-if="column.key === 'order' || column.key === 'customer'"
          :to="'/' + scope + '/' + row.id"
          >{{ value }}</router-link
        >
        <span
          v-else-if="column.key === 'status' && 'status' in row"
          :class="['pill', row.status]"
          >{{ T(row.status) }}</span
        >
        <template v-else>{{ value }}</template>
      </template>
      <template #actions="{ row }">
        <template v-if="goods">
          <PB code="products.edit" link type="primary" @click="form?.open('edit', row.id)">{{
            T('edit')
          }}</PB>
          <PB code="products.delete" link type="danger" @click="remove([row.id])">{{
            T('delete')
          }}</PB>
          <router-link
            v-if="!s.can('products.edit') && s.can('inventory') && 'sku' in row"
            :to="{ path: '/inventory', query: { q: row.sku } }"
            >{{ L('查看库存', 'Stock') }}</router-link
          >
          <span
            v-if="!s.can('products.edit') && !s.can('inventory') && !s.can('products.delete')"
            >{{ L('只读', 'Read only') }}</span
          >
        </template>
        <template v-if="inv && 'sku' in row">
          <PB
            v-for="a in ['in', 'out']"
            :key="a"
            :code="'inventory.' + a"
            link
            type="primary"
            @click="form?.open(a, row.id, filter.wh)"
            >{{ T(a) }}</PB
          >
          <router-link
            v-if="s.can('purchase.create') && lowStock(row)"
            :to="{ path: '/purchase', query: { new: 1, sku: row.id, wh: filter.wh || 'SZ' } }"
            >{{ L('采购', 'Buy') }}</router-link
          >
          <router-link
            v-if="s.can('logs')"
            :to="{ path: '/inventory/logs', query: { q: row.sku, wh: filter.wh } }"
            >{{ T('logs') }}</router-link
          >
          <span v-if="!s.can('logs') && !s.can('inventory.in') && !s.can('inventory.out')">{{
            L('只读', 'Read only')
          }}</span>
        </template>
        <router-link v-if="orders || customers" :to="'/' + scope + '/' + row.id">{{
          L('详情', 'Details')
        }}</router-link>
        <template v-if="orders && 'lines' in row">
          <el-dropdown trigger="click" v-if="s.can('orders.print')||s.can('orders.pdf')||(row.status==='pending'&&s.can('orders.cancel'))">
          <button class="more-order">{{L('更多','More')}} ▾</button>
          <template #dropdown><el-dropdown-menu>
          <el-dropdown-item v-if="s.can('orders.print')||s.can('orders.pdf')" @click="preview=row">{{L('打印预览','Preview')}}</el-dropdown-item>
          <el-dropdown-item v-if="row.status==='pending'&&s.can('orders.cancel')" @click="change(row,'cancel')"><span class="danger">{{T('cancel')}}</span></el-dropdown-item>
          </el-dropdown-menu></template></el-dropdown>
          <PB
            v-for="a in row.status === 'pending'
              ? ['ship']
              : row.status === 'shipped'
                ? ['complete']
                : []"
            :key="a"
            :code="'orders.' + a"
            type="primary"
            link
            @click="change(row, a)"
            >{{ T(a) }}</PB
          >
        </template>
        <template v-if="customers">
          <PB code="customers.edit" link type="primary" @click="form?.open('edit', row.id)">{{
            T('edit')
          }}</PB>
          <PB code="customers.delete" link type="danger" @click="remove([row.id])">{{
            T('delete')
          }}</PB>
        </template>
      </template>
      <template v-if="logs"
        ><tr v-for="m in list as Movement[]" :key="m.id">
          <td>
            {{ m.name || product(m.productId).name
            }}<small
              >{{ m.sku || product(m.productId).sku }} · {{ m.warehouse }} ·
              {{ m.id.slice(0, 8) }}</small
            >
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
  <OrderPreview v-if="preview" :order="preview" @close="preview = undefined" />
  <ImportDialog
    v-if="importing && s.can('products.import')"
    @close="importing = false"
    @done="finishImport"
  />
  <ProductInfo v-if="detail" :product="detail" @close="detail = undefined" /><BusinessForm
    :scope="scope"
    ref="form"
    @saved="page = 1"
  />
</template>

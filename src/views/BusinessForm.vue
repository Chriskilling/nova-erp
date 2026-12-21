<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useApp } from '../store'
import { L, T, cats } from '../locales'
import { priceInFen, codeValid } from '../domain/product'
import { skuKey, maxQty, money, type Product, type Customer } from '../domain/model'
import Thumb from '../components/Thumb.vue'
import BusinessDialog from '../components/BusinessDialog.vue'
const s = useApp()
const props = defineProps<{ scope: string }>()
const emit = defineEmits(['saved'])
const visible = ref(false),
  op = ref(''),
  price = ref(''),
  p = ref<Product>(),
  c = ref<Customer>()
const books = computed(() => s.db.v2!.books),
  specs = ref<string[]>([])
const variants = computed(() => {
  let a = ['']
  for (const id of specs.value) {
    const opts = [
      ...new Set(
        books.value.specs
          .find((g) => g.id === id)
          ?.note?.split(/[,，]/)
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    ]
    if (!opts.length || a.length * opts.length > 100) return []
    a = a.flatMap((x) => opts.map((v) => [x, v].filter(Boolean).join(' / ')))
  }
  return a
})
const movement = ref({ warehouse: 'SZ', productId: '', qty: 1, source: '', reason: '' })
const order = ref({
    warehouse: 'SZ',
    address: '',
    carrier: '',
    tracking: '',
    customerId: '',
    note: '',
    lines: [{ productId: '', qty: 1 }],
  }),
  filter = ref('')
const suggested = computed(() => {
  const largest = s.db.products.reduce(
    (v, p) =>
      /^NV-\d+$/.test(p.sku) && Number.isSafeInteger(Number(p.sku.slice(3)))
        ? Math.max(v, Number(p.sku.slice(3)))
        : v,
    1000,
  )
  return 'NV-' + (largest + 1)
})
const products = computed(() => s.db.products.filter((x) => x.active))
const catalog = computed(() => new Map(products.value.map((p) => [p.id, p])))
function product(id: string) {
  return catalog.value.get(id)
}
function shortage(id: string) {
  return (
    !!id &&
    order.value.lines.filter((l) => l.productId === id).reduce((a, l) => a + Number(l.qty), 0) >
      Math.min(maxQty, product(id)?.bins?.[order.value.warehouse] ?? 0)
  )
}
const total = computed(() =>
  order.value.lines.reduce((a, l) => a + (product(l.productId)?.priceFen || 0) * l.qty, 0),
)
function open(action: string, key = '', wh = 'SZ') {
  op.value = action
  p.value = {
    ...(s.db.products.find((x) => x.id === key) ?? {
      name: '',
      id: '',
      sku: '',
      threshold: 5,
      stock: 0,
      priceFen: 0,
      category: 0,
      image: 0,
      active: true,
    }),
  }
  price.value = p.value.priceFen ? String(p.value.priceFen / 100) : ''
  c.value = {
    ...(s.db.customers.find((x) => x.id === key) ?? {
      id: '',
      name: '',
      email: '',
      phone: '',
      createdAt: 0,
    }),
  }
  specs.value = []
  movement.value = { warehouse: wh || 'SZ', productId: key, qty: 1, source: '', reason: '' }
  const old = props.scope === 'orders' ? s.db.orders.find((x) => x.id === key) : undefined
  order.value = {
    warehouse: old?.warehouse || 'SZ',
    address: old?.address || '',
    carrier: old?.carrier || '',
    tracking: '',
    customerId: old?.customerId || '',
    note: old?.note || '',
    lines: old?.lines.map((l) => ({ productId: l.productId, qty: l.qty })) || [
      { productId: '', qty: 1 },
    ],
  }
  filter.value = ''
  visible.value = true
}
defineExpose({ open, dismiss: () => (visible.value = false) })
function fieldError(name: string, message: string) {
  const input = document.querySelector<HTMLElement>('.fields [name="' + name + '"]')
  input?.focus()
  ElMessage.error(message)
}
async function save() {
  if (props.scope === 'customers' && c.value) {
    if (!c.value.name) return fieldError('name', L('请输入客户名称', 'Enter customer name'))
    if (!c.value.phone && !c.value.email)
      return fieldError('phone', L('请填写电话或邮箱', 'Enter phone or email'))
  }
  if (props.scope === 'inventory' && !movement.value.reason.trim())
    return fieldError('reason', L('请输入变动原因', 'Enter a reason'))
  if (props.scope === 'products' && p.value) {
    if (!p.value.name) return fieldError('name', L('请输入商品名称', 'Enter a product name'))
    if (!codeValid(p.value.sku)) return fieldError('sku', T('invalidSku'))
    if (s.db.products.some((x) => x.id !== p.value!.id && skuKey(x.sku) === skuKey(p.value!.sku)))
      return fieldError('sku', T('duplicate'))
    if (!priceInFen(price.value)) {
      return fieldError(
        'price',
        L('单价必须大于零，最多两位小数', 'Enter a positive price with up to two decimals'),
      )
    }
    p.value.priceFen = priceInFen(price.value)
    if (specs.value.length) {
      const base = p.value
      if (!variants.value.length)
        return fieldError(
          'sku',
          L('每组需填写规格值，最多 100 种组合', 'Supply option values. Limit 100 combinations'),
        )
      if (
        await s.run(
          'products.create',
          variants.value.map((spec, i) => ({
            ...base,
            code: base.code || base.sku,
            sku: base.sku + '-' + (i + 1),
            spec,
          })),
        )
      ) {
        visible.value = false
        emit('saved')
      }
      return
    }
  }
  if (props.scope === 'inventory' && movement.value.qty <= 0) {
    ElMessage.error(T('invalid'))
    return
  }
  const saved =
    props.scope === 'inventory'
      ? await s.actions.stock(op.value, movement.value)
      : props.scope === 'orders'
        ? await s.actions.sale(order.value)
        : props.scope === 'products' && p.value
          ? await s.actions.product(op.value, p.value)
          : props.scope === 'customers' && c.value && (await s.actions.customer(op.value, c.value))
  if (saved) {
    visible.value = false
    emit('saved')
  }
}
</script>
<template>
  <BusinessDialog
    v-model="visible"
    :draft="[p, c, price, movement, order, specs]"
    :drawer="scope === 'orders'"
    :title="
      scope === 'inventory'
        ? T(op)
        : scope === 'orders'
          ? L('新建销售订单', 'Create sales order')
          : T(op) + ' · ' + (scope === 'products' ? L('商品', 'Product') : L('客户', 'Customer'))
    "
    :disabled="
      scope === 'orders' &&
      (!order.customerId ||
        !order.lines.length ||
        order.lines.some(
          (l) => !l.productId || !Number.isInteger(l.qty) || l.qty < 1 || shortage(l.productId),
        ))
    "
    @save="save"
  >
    <template #summary
      ><b v-if="scope === 'orders'" style="float: left"
        >{{ L('合计', 'Total') }} {{ money(total) }}</b
      ></template
    >
    <template v-if="scope === 'products' && p">
      <label
        >{{ L('商品名称', 'Product name') }} *<input
          v-model.trim="p.name"
          name="name"
          maxlength="60" /></label
      ><label
        >SKU *<input
          name="sku"
          :placeholder="suggested"
          @blur="p.sku = skuKey(p.sku)"
          v-model.trim="p.sku"
          maxlength="32"
      /></label>
      <label
        >{{ L('分类', 'Category')
        }}<select v-model="p.category" @change="p.image = p.category">
          <option v-for="(key, i) in cats" :key :value="i">{{ T(key) }}</option>
        </select></label
      >
      <label
        >{{ L('单价', 'Price') }} (¥) *<input v-model="price" name="price" inputmode="decimal"
      /></label>
      <label
        >{{ p.id ? L('当前库存', 'Current stock') : L('期初库存', 'Opening stock')
        }}<input v-model.number="p.stock" name="stock" type="number" min="0" :disabled="!!p.id"
      /></label>
      <label
        >{{ L('预警阈值', 'Threshold')
        }}<input v-model.number="p.threshold" name="threshold" type="number" min="0"
      /></label>
      <label
        >{{ L('商品编码', 'Product code') }}<input v-model="p.code" :placeholder="'SP-' + p.sku"
      /></label>
      <label
        >{{ T('brands')
        }}<select v-model="p.brand">
          <option v-for="x in books.brands.filter((x) => x.active)" :value="x.id" :key="x.id">
            {{ x.name }}
          </option>
        </select></label
      >
      <label
        >{{ L('细分类', 'Subcategory')
        }}<select v-model="p.group">
          <option v-for="x in books.categories.filter((x) => x.active)" :value="x.id" :key="x.id">
            {{ x.name }}
          </option>
        </select></label
      >
      <label>{{ L('单位', 'Unit') }}<input v-model="p.unit" /></label>
      <label
        >{{ L('默认采购价', 'Cost')
        }}<input
          type="number"
          min="0"
          step=".01"
          :value="(p.buy || 0) / 100"
          @change="p.buy = Math.round(Number(($event.target as HTMLInputElement).value) * 100)"
      /></label>
      <label>{{ L('规格', 'Variant') }}<input v-model="p.spec" /></label>
      <details v-if="!p.id" class="wide">
        <summary>
          {{
            L('生成多规格 SKU · 每组使用相同期初数量', 'Generate variants · opening units per SKU')
          }}
        </summary>
        <label v-for="g in books.specs.filter((g) => g.active)" :key="g.id"
          ><input type="checkbox" style="width: 16px" :value="g.id" v-model="specs" />{{ g.name }} ·
          {{ g.note }}</label
        >
        <p v-if="specs.length">{{ variants.join('，') }}</p>
      </details>
      <small class="wide">{{
        L(
          'SKU 自动转为大写并去除空格，库存变动请通过出入库登记。',
          'SKU is uppercased without spaces. Adjust stock in Inventory.',
        )
      }}</small>
      <div class="wide">
        {{ L('商品图片', 'Image') }}
        <button
          v-for="(k, i) in cats"
          :key="k"
          type="button"
          :title="T(k)"
          :class="{ chosen: p.image === i }"
          @click="p.image = i"
        >
          <Thumb :image="i" />
        </button>
      </div>
      <el-switch
        v-model="p.active"
        :active-text="L('上架', 'Active')"
        :inactive-text="L('下架', 'Offline')"
      />
    </template>
    <template v-if="scope === 'customers' && c">
      <label>{{ L('客户编码', 'Code') }}<input v-model="c.code" /></label
      ><label>{{ L('联系人', 'Contact') }}<input v-model="c.contact" /></label>
      <label v-for="key in ['origin', 'level', 'kind'] as const" :key="key"
        >{{
          key === 'origin'
            ? L('来源', 'Source')
            : key === 'level'
              ? L('等级', 'Tier')
              : L('类型', 'Type')
        }}<select v-model="c[key]">
          <option
            v-for="x in books.dictionary.filter((x) => x.active && x.parent === key)"
            :key="x.id"
          >
            {{ x.name }}
          </option>
        </select></label
      >
      <label
        >{{ L('销售员', 'Sales rep')
        }}<select v-model="c.owner">
          <option v-for="x in s.db.users.filter((x) => x.active)" :key="x.id" :value="x.id">
            {{ x.name }}
          </option>
        </select></label
      ><label>{{ L('备注', 'Notes') }}<input v-model="c.note" /></label>
      <p class="wide">
        {{ L('电话和邮箱至少填写一项。', 'Enter a phone or email.') }}
      </p>
      <label class="wide"
        >{{ L('客户名称', 'Customer name') }} *<input
          name="name"
          maxlength="60"
          v-model.trim="c.name" /></label
      ><label>{{ L('联系电话', 'Phone') }}<input name="phone" v-model.trim="c.phone" /></label
      ><label>{{ L('邮箱', 'Email') }}<input name="email" v-model.trim="c.email" /></label>
    </template>
    <template v-if="scope === 'inventory' && p"
      ><label
        >{{ T('warehouses')
        }}<select v-model="movement.warehouse" name="wh">
          <option v-for="w in books.warehouses.filter((w) => w.active)" :key="w.id" :value="w.id">
            {{ w.name }}
          </option>
        </select></label
      >
      <label
        >{{ T('products')
        }}<select
          v-model="movement.productId"
          @change="p = s.db.products.find((x) => x.id === movement.productId)"
        >
          <option v-for="x in s.db.products" :value="x.id" :key="x.id">
            {{ x.sku }} · {{ x.name }}
          </option>
        </select></label
      >
      <h2 class="wide">
        {{ p.name }}
        <b
          >{{ p.bins?.[movement.warehouse] || 0 }} →
          {{ (p.bins?.[movement.warehouse] || 0) + (op === 'in' ? 1 : -1) * movement.qty }}</b
        >
      </h2>
      <label
        >{{ L('数量', 'Quantity') }} *<input
          type="number"
          min="1"
          name="qty"
          v-model.number="movement.qty"
      /></label>
      <label>{{ L('来源', 'Source') }}<input v-model="movement.source" maxlength="50" /></label>
      <label class="wide"
        >{{ L('变动原因', 'Reason') }} *<input
          v-model="movement.reason"
          name="reason"
          maxlength="120"
      /></label>
    </template>
    <template v-if="scope === 'orders'"
      ><label
        >{{ L('发货仓库', 'Ship from')
        }}<select name="wh" v-model="order.warehouse">
          <option v-for="w in books.warehouses.filter((w) => w.active)" :key="w.id" :value="w.id">
            {{ w.name }}
          </option>
        </select></label
      >
      <label>{{ L('收货信息', 'Delivery address') }}<input v-model="order.address" /></label
      ><label
        >{{ L('物流公司', 'Carrier')
        }}<select v-model="order.carrier">
          <option
            v-for="w in books.dictionary.filter((w) => w.parent === 'carrier' && w.active)"
            :key="w.id"
          >
            {{ w.name }}
          </option>
        </select></label
      >
      <label>{{ L('物流单号', 'Tracking number') }}<input v-model="order.tracking" /></label>
      <label class="wide"
        >{{ L('客户', 'Customer') }} *<select name="customer" v-model="order.customerId">
          <option value="" disabled>{{ L('选择客户', 'Select customer') }}</option>
          <option v-for="x in s.db.customers" :key="x.id" :value="x.id">
            {{ x.name }} · {{ x.phone || x.email }}
          </option>
        </select></label
      >
      <label class="wide"
        >{{ L('搜索商品或 SKU', 'Search items or SKU') }}<input v-model="filter"
      /></label>
      <div class="wide lineitem" v-for="(l, i) in order.lines" :key="i">
        <label
          >{{ L('商品', 'Item')
          }}<select v-model="l.productId" name="item">
            <option value="" disabled>{{ L('选择商品', 'Select product') }}</option>
            <option
              v-for="x in products.filter(
                (x) =>
                  x.id === l.productId ||
                  (x.name + x.sku).toLowerCase().includes(filter.toLowerCase()),
              )"
              :key="x.id"
              :value="x.id"
            >
              {{ x.name }} · {{ x.sku }} · {{ money(x.priceFen) }}
            </option></select
          ><small :class="{ danger: shortage(l.productId) }"
            >{{ L('库存', 'Stock') }} {{ product(l.productId)?.bins?.[order.warehouse] ?? 0 }}
            {{
              shortage(l.productId)
                ? L('库存不足或合计超过 9,999,999 件', 'Insufficient stock or total over 9,999,999')
                : ''
            }}</small
          ></label
        >
        <label
          >{{ L('数量', 'Qty') }}<input type="number" name="qty" min="1" v-model.number="l.qty"
        /></label>
        <el-button text type="danger" @click="order.lines.splice(i, 1)">{{
          T('delete')
        }}</el-button>
      </div>
      <el-button plain @click="order.lines.push({ productId: '', qty: 1 })"
        >+ {{ L('添加商品', 'Add line') }}</el-button
      >
      <label class="wide"
        >{{ L('订单备注', 'Order notes')
        }}<input v-model.trim="order.note" name="note" maxlength="180"
      /></label>
      <small class="wide">{{
        L('创建订单不占用库存，发货时扣减。', 'Stock is deducted at shipment.')
      }}</small>
    </template>
  </BusinessDialog>
</template>

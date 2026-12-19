<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useApp } from '../store'
import { L, T, cats } from '../locales'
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
const movement = ref({ productId: '', qty: 1, source: '', reason: '' })
const order = ref({ customerId: '', lines: [{ productId: '', qty: 1 }] }),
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
function product(id: string) {
  return products.value.find((p) => p.id === id)
}
function shortage(id: string) {
  return (
    !!id &&
    order.value.lines.filter((l) => l.productId === id).reduce((a, l) => a + Number(l.qty), 0) >
      Math.min(maxQty, product(id)?.stock ?? 0)
  )
}
const total = computed(() =>
  order.value.lines.reduce((a, l) => a + (product(l.productId)?.priceFen || 0) * l.qty, 0),
)
function open(action: string, key = '') {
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
  movement.value = { productId: key, qty: 1, source: '', reason: '' }
  order.value = { customerId: '', lines: [{ productId: '', qty: 1 }] }
  filter.value = ''
  visible.value = true
}
defineExpose({ open })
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
    if (!skuKey(p.value.sku)) return fieldError('sku', L('请输入商品编码', 'Enter SKU'))
    if (s.db.products.some((x) => x.id !== p.value!.id && skuKey(x.sku) === skuKey(p.value!.sku)))
      return fieldError('sku', T('duplicate'))
    if (!/^\d+(\.\d{1,2})?$/.test(price.value) || Number(price.value) <= 0) {
      return fieldError(
        'price',
        L('单价必须大于零，最多两位小数', 'Enter a positive price with up to two decimals'),
      )
    }
    p.value.priceFen = Math.round(Number(price.value) * 100)
  }
  if (props.scope === 'inventory' && movement.value.qty <= 0) {
    ElMessage.error(T('invalid'))
    return
  }
  if (
    await s.run(
      props.scope + '.' + op.value,
      (
        {
          products: p.value,
          customers: c.value,
          inventory: movement.value,
          orders: order.value,
        } as Record<string, unknown>
      )[props.scope],
    )
  ) {
    visible.value = false
    emit('saved')
  }
}
</script>
<template>
  <BusinessDialog
    v-model="visible"
    :draft="[p, c, price, movement, order]"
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
      <p class="wide">
        {{ L('仅填写虚构资料。电话和邮箱至少填写一项。', 'Demo data only. Enter a phone or email.') }}
      </p>
      <label class="wide"
        >{{ L('客户名称', 'Customer name') }} *<input
          name="name"
          maxlength="60"
          v-model.trim="c.name" /></label
      ><label>{{ L('联系电话', 'Phone') }}<input name="phone" v-model.trim="c.phone" /></label
      ><label>{{ L('邮箱', 'Email') }}<input name="email" v-model.trim="c.email" /></label>
    </template>
    <template v-if="scope === 'inventory' && p">
      <h2 class="wide">
        {{ p.name }} <b>{{ p.stock }} → {{ p.stock + (op === 'in' ? 1 : -1) * movement.qty }}</b>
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
        >{{ L('变动原因', 'Reason') }} *<input v-model="movement.reason" name="reason" maxlength="120"
      /></label>
    </template>
    <template v-if="scope === 'orders'">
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
                  x.id === l.productId || (x.name + x.sku).toLowerCase().includes(filter.toLowerCase()),
              )"
              :key="x.id"
              :value="x.id"
            >
              {{ x.name }} · {{ x.sku }} · {{ money(x.priceFen) }}
            </option></select
          ><small :class="{ danger: shortage(l.productId) }"
            >{{ L('库存', 'Stock') }} {{ product(l.productId)?.stock ?? '—' }}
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
        <el-button text type="danger" @click="order.lines.splice(i, 1)">{{ T('delete') }}</el-button>
      </div>
      <el-button plain @click="order.lines.push({ productId: '', qty: 1 })"
        >+ {{ L('添加商品', 'Add line') }}</el-button
      >
      <small class="wide">{{
        L('创建订单不占用库存，发货时扣减。', 'Stock is deducted at shipment.')
      }}</small>
    </template>
  </BusinessDialog>
</template>

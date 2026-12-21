<script setup lang="ts">
import {lowStock} from '../domain/model'
import { ref, computed } from 'vue'
import { useApp } from '../store'
import { date, money, type Product } from '../domain/model'
import { balance } from '../domain/commands'
import Thumb from '../components/Thumb.vue'
import { T, L } from '../locales'
const props = defineProps<{ product: Product }>(),
  s = useApp(),
  zoom = ref(false)
const p = computed(() => props.product),
  v = computed(() => s.db.v2!)
const emit = defineEmits(['close'])
</script>
<template>
  <el-drawer
    :model-value="true"
    :title="p.name + ' · ' + p.sku"
    size="min(700px,100vw)"
    @close="emit('close')"
    ><div class="vdoc">
      <button @click="zoom = !zoom" :style="zoom ? 'transform:scale(2);margin:25px' : ''">
        <Thumb :image="p.image" />
      </button>
      <p>
        {{ p.code }} · {{ v.books.categories.find((c) => c.id === p.group)?.name }} ·
        {{ v.books.brands.find((x) => x.id === p.brand)?.name }} ·
        {{ p.spec || L('单规格', 'Single SKU') }} · {{ p.unit }}
      </p>
      <p>
        {{ L('销售 / 采购', 'Sale / Cost') }}　{{ money(p.priceFen) }} / {{ money(p.buy || 0) }}　{{
          L('预警值', 'Threshold')
        }}
        {{ p.threshold }}
      </p>
      <small
        >{{ L('创建 / 更新', 'Created / Updated') }}　{{ p.created ? date(p.created) : '—' }} /
        {{ p.updated ? date(p.updated) : '—' }}</small
      >
      <h2>{{ T('inventory') }} · {{ p.stock }}</h2>
      <div class="vline" v-for="w in v.books.warehouses" :key="w.id">
        {{ w.name }}<b>{{ balance(p, w.id) }}</b>
        <router-link
          v-if="lowStock(p,balance(p,w.id)) && w.active && s.can('purchase.create')"
          :to="'/purchase?new=1&sku=' + p.id + '&wh=' + w.id"
          >{{ T('purchase') }} ＋</router-link
        >
      </div>
      <template v-if="s.can('logs')"
        ><h2>{{ T('logs') }}</h2>
        <div
          class="vline"
          v-for="m in s.db.logs.filter((m) => m.productId === p.id).slice(0, 6)"
          :key="m.id"
        >
          {{ date(m.time) }}　{{ m.warehouse }} · {{ T(m.type)
          }}<b>{{ m.before }} → {{ m.after }}</b>
        </div></template
      >
      <template v-if="s.can('purchase')"
        ><h2>{{ T('purchase') }}</h2>
        <router-link
          class="vline"
          v-for="d in v.docs.filter(
            (d) => d.kind === 'purchase' && d.lines.some((l) => l.productId === p.id),
          )"
          :key="d.id"
          :to="'/purchase?id=' + d.id"
          >{{ d.id }}　{{ d.partner }}</router-link
        ></template
      >
      <template v-if="s.can('orders')"
        ><h2>{{ T('orders') }}</h2>
        <router-link
          class="vline"
          v-for="o in s.db.orders.filter((o) => o.lines.some((l) => l.productId === p.id))"
          :key="o.id"
          :to="'/orders/' + o.id"
          >{{ o.id }}　{{ o.customerName }}</router-link
        ></template
      >
    </div></el-drawer
  >
</template>

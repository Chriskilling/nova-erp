<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useApp } from '../store'
import { L, T } from '../locales'
import { money, date } from '../domain/model'
import PB from '../components/PermissionButton.vue'
const s = useApp(),
  route = useRoute(),
  router = useRouter()
const o = computed(() =>
  route.meta.page === 'orders' ? s.db.orders.find((x) => x.id === route.params.id) : undefined,
)
const c = computed(() =>
  route.meta.page === 'customers' ? s.db.customers.find((x) => x.id === route.params.id) : undefined,
)
const list = computed(() => s.db.orders.filter((x) => x.customerId === c.value?.id))
function change(a: string) {
  const key = o.value?.id
  ElMessageBox.confirm(key + ' ?', T(a)).then(
    () => s.run('orders.' + a, key),
    () => false,
  )
}
</script>
<template>
  <div class="title">
    <h1>{{ o?.id || c?.name || '404' }}</h1>
    <el-button
      @click="router.options.history.state.back ? router.back() : router.push('/' + route.meta.page)"
      >{{ L('返回', 'Back') }}</el-button
    >
  </div>
  <section class="panel" v-if="o">
    <h2>
      {{ o.customerName }} · {{ T(o.status) }}
      <div>
        <PB
          v-for="a in o.status === 'pending'
            ? ['ship', 'cancel']
            : o.status === 'shipped'
              ? ['complete']
              : []"
          :key="a"
          :code="'orders.' + a"
          type="primary"
          @click="change(a)"
          >{{ T(a) }}</PB
        >
      </div>
    </h2>
    <el-timeline
      ><el-timeline-item v-for="e in o.events" :key="e.status" :timestamp="date(e.time)" type="primary"
        >{{ T(e.status) }} · {{ s.db.users.find((u) => u.id === e.actor)?.name }}</el-timeline-item
      ></el-timeline
    >
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th>SKU</th>
            <th>{{ L('商品', 'Item') }}</th>
            <th>{{ L('数量', 'Qty') }}</th>
            <th>{{ L('单价', 'Price') }}</th>
            <th>{{ L('小计', 'Subtotal') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in o.lines" :key="l.productId">
            <td>{{ l.sku }}</td>
            <td>{{ l.name }}</td>
            <td>{{ l.qty }}</td>
            <td>{{ money(l.priceFen) }}</td>
            <td>{{ money(l.qty * l.priceFen) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <h2>
      {{ L('合计', 'Total') }}<b>{{ money(o.totalFen) }}</b>
    </h2>
  </section>
  <section class="panel" v-if="c">
    <h2>{{ c.phone }}　{{ c.email }}</h2>
    <template v-if="s.can('orders')"
      ><h2>
        {{ L('关联订单', 'Linked orders') }} · {{ list.length }}
        <b
          >{{ L('累计成交', 'Lifetime sales') }}
          {{ money(list.filter((x) => x.status === 'done').reduce((n, x) => n + x.totalFen, 0)) }}</b
        >
      </h2>
      <div class="scroll">
        <table>
          <tbody>
            <tr v-for="x in list" :key="x.id">
              <td>
                <router-link :to="'/orders/' + x.id">{{ x.id }}</router-link>
              </td>
              <td>{{ date(x.events[0].time) }}</td>
              <td>{{ T(x.status) }}</td>
              <td>{{ money(x.totalFen) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <el-empty v-if="!list.length"
    /></template>
  </section>
</template>

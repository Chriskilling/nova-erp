<script setup lang="ts">
import {queries} from '../services'
import { ref, watch, computed, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useApp } from '../store'
import { L, T } from '../locales'
import { money, date } from '../domain/model'
import PB from '../components/PermissionButton.vue'
import { useUnsaved } from '../unsaved'
import { total } from '../v2/flow'
const follow = ref({ note: '', via: '', next: '' })
useUnsaved(() => !!(follow.value.note || follow.value.next || follow.value.via))
async function saveFollow() {
  if (c.value && (await s.run('customers.edit', { ...follow.value, customer: c.value.id })))
    follow.value = { note: '', via: '', next: '' }
}
const preview = ref(false)
const OrderPreview = defineAsyncComponent(() => import('../print/OrderPreview.vue'))
const s = useApp(),
  route = useRoute(),
  router = useRouter()
const o = computed(() =>
  route.meta.page === 'orders' ? queries.order(s.db,route.params.id) : undefined,
)
const c = computed(() =>
  route.meta.page === 'customers'
    ? queries.customer(s.db,route.params.id)
    : undefined,
)
const list = computed(() => s.db.orders.filter((x) => x.customerId === c.value?.id))
const page = ref(1),
  q = ref('')
watch(q, () => (page.value = 1))
const filtered = computed(() =>
  list.value.filter((o) => o.id.toLowerCase().includes(q.value.trim().toLowerCase())),
)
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
      @click="
        router.options.history.state.back ? router.back() : router.push('/' + route.meta.page)
      "
      >{{ L('返回', 'Back') }}</el-button
    >
  </div>
  <section class="panel sale8" v-if="o">
    <h2>
      <span
        >{{ o.customerName }}　<span class="pill" :class="o.status">{{ T(o.status) }}</span></span
      >
      <div>
        <el-button v-if="s.can('orders.print') || s.can('orders.pdf')" @click="preview = true">{{
          L('打印预览', 'Print preview')
        }}</el-button>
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
    <div class="vbar">
      <span
        >{{ s.db.v2!.books.warehouses.find((w) => w.id === o?.warehouse)?.name }}　{{
          o.address
        }}　{{ o.carrier }} {{ o.tracking }}</span
      >
      <router-link v-if="s.can('orders.create')" :to="'/orders?new=1&copy=' + o.id">{{
        L('复制订单', 'Copy order')
      }}</router-link>
      <router-link
        v-if="s.can('refund.create') && o.status === 'done'"
        :to="'/refund?new=1&source=' + o.id"
        >{{ T('refund') }}</router-link
      >
      <router-link
        v-for="d in s.db.v2!.docs.filter((d) => s.can('refund') && d.source === o?.id)"
        :key="d.id"
        :to="'/refund?id=' + d.id"
        >{{ d.id }} · {{ money(total(d.lines)) }}</router-link
      >
    </div>
    <OrderPreview v-if="preview" :order="o" @close="preview = false" />
    <div class="summary-order">
      <div>
        <small>{{ L('创建日期', 'Created') }}</small>{{ date(o.events[0].time) }}
      </div>
      <div>
        <small>{{ L('制单人', 'Prepared by') }}</small>{{
          o.creator || s.db.users.find((u) => u.id === o?.events[0].actor)?.name
        }}
      </div>
      <div v-if="s.can('customers')">
        <small>{{ L('联系方式', 'Contact') }}</small>{{
          o.contact || s.db.customers.find((x) => x.id === o?.customerId)?.phone || '—'
        }}
      </div>
      <div>
        <small>{{ L('总数量', 'Total units') }}</small>{{ o.lines.reduce((n, l) => n + l.qty, 0) }}
      </div>
    </div>
    <p v-if="s.can('refund') && o.status === 'done'">
      {{ L('确认退货后净额', 'Net after returns') }}　{{
        money(
          o.totalFen -
            s.db
              .v2!.docs.filter(
                (d) => d.kind === 'refund' && d.source === o?.id && d.state === 'closed',
              )
              .reduce((n, d) => n + total(d.lines), 0),
        )
      }}
    </p>
    <p v-if="o.note" style="overflow-wrap: anywhere; margin-bottom: 16px">
      {{ L('订单备注', 'Notes') }} · {{ o.note }}
    </p>
    <el-timeline
      ><el-timeline-item
        v-for="e in o.events"
        :key="e.status"
        :timestamp="date(e.time)"
        type="primary"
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
    <p>
      {{ c.code || c.id }} · {{ c.level }} {{ c.origin }} {{ c.kind }} · {{ c.contact }}　{{
        s.db.users.find((u) => u.id === c?.owner)?.name
      }}　{{ c.note }}
    </p>
    <details>
      <summary>
        {{ L('跟进记录', 'Contact history') }} ·
        {{ s.db.v2!.follow.filter((x) => x.customer === c?.id).length }}
      </summary>
      <div v-if="s.can('customers.edit')" class="vbar">
        <select v-model="follow.via">
          <option
            v-for="x in s.db.v2!.books.dictionary.filter((x) => x.active && x.parent === 'via')"
            :key="x.id"
          >
            {{ x.name }}
          </option></select
        ><input :placeholder="L('跟进内容', 'Notes')" v-model="follow.note" /><label
          >{{ L('下次跟进', 'Next contact') }} <input type="date" v-model="follow.next" /></label
        ><el-button @click="saveFollow" :disabled="!follow.note.trim() || !follow.via">{{
          L('添加跟进', 'Add note')
        }}</el-button>
      </div>
      <div
        v-for="x in s.db.v2!.follow.filter((x) => x.customer === c?.id)"
        :key="x.id"
        class="vline"
      >
        {{ date(x.time) }} · {{ s.db.users.find((u) => u.id === x.actor)?.name }} · {{ x.via }}　{{
          x.note
        }}　{{ x.next }}
      </div>
    </details>
    <p>
      {{ L('最近购买', 'Recent purchases') }} ·
      {{
        list
          .filter((o) => o.status === 'done')
          .slice(0, 3)
          .map((o) => date(o.events.at(-1)!.time) + ' ' + o.lines.map((l) => l.name).join(' / '))
          .join(' · ')
      }}
    </p>
    <router-link
      v-for="d in s.db.v2!.docs.filter(
        (d) => s.can('refund') && d.kind === 'refund' && list.some((o) => o.id === d.source),
      )"
      :key="d.id"
      :to="'/refund?id=' + d.id"
      >{{ d.id }} · {{ money(total(d.lines)) }}　</router-link
    >
    <template v-if="s.can('orders')"
      ><h2>
        {{ L('关联订单', 'Linked orders') }} · {{ list.length }}
        <b
          >{{ L('累计成交', 'Lifetime sales') }}
          {{
            money(list.filter((x) => x.status === 'done').reduce((n, x) => n + x.totalFen, 0))
          }}</b
        >
      </h2>
      <el-input
        style="max-width: 300px"
        v-if="list.length > 10"
        v-model="q"
        clearable
        :placeholder="L('按订单号查找', 'Find order')" />
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>{{ L('订单编号', 'Order') }}</th>
              <th>{{ L('创建时间', 'Created') }}</th>
              <th>{{ L('状态', 'Status') }}</th>
              <th>{{ L('金额', 'Total') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in filtered.slice((page - 1) * 10, page * 10)" :key="x.id">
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
      <el-pagination
        v-if="filtered.length > 10"
        v-model:current-page="page"
        layout="prev, pager, next"
        :total="filtered.length" />
      <el-empty v-if="!filtered.length"
    /></template>
  </section>
</template>
<style lang="scss">
.sale8 {
  .summary-order {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
    background: var(--bg);
    border-radius: 10px;
    padding: 18px;
    gap: 16px;
    margin-bottom: 20px;
    div {
      overflow-wrap: anywhere;
      font-weight: 550;
    }
    small {
      margin-bottom: 5px;
    }
  }
  table {
    font-size: 14px;
  }
  td:nth-child(n + 3),
  th:nth-child(n + 3) {
    text-align: right;
  }
  h2:last-child {
    margin: 18px 10px 0;
    b {
      font-size: 22px;
      color: var(--accent);
    }
  }
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '../store'
import { L, T } from '../locales'
import { auth } from '../auth'
import { confirmDiscard } from '../unsaved'
const s = useApp(),
  router = useRouter()
const track = ref(0)
function step(role: string, permission: string, url: string, zh: string, en: string) {
  return { role, permission, url, text: L(zh, en) }
}
const routes = computed(() => [
  [
    step(
      'admin',
      'dashboard',
      '/dashboard',
      '查看近 30 天的销售趋势与品类占比。',
      'Review 30-day sales and category mix.',
    ),
    step(
      'admin',
      'products',
      '/products',
      '打开商品，比较分仓库存和最近流水。',
      'Open a product to compare sites and recent movements.',
    ),
    step(
      'admin',
      'inventory',
      '/inventory?status=low',
      '找出低于或达到安全库存的商品。',
      'Find products at or below their stock threshold.',
    ),
    step(
      'admin',
      'orders',
      '/orders?status=pending',
      '查看待发货订单及商品明细。',
      'Inspect a pending shipment and its line items.',
    ),
    step(
      'admin',
      'salesReport',
      '/salesReport',
      '核对已完成销售与退货后的净额。',
      'Compare completed sales with revenue after returns.',
    ),
  ],
  [
    step(
      'buyer',
      'purchase.create',
      '/purchase?new=1',
      '选择供应商和仓库，录入 100 件，保存草稿后提交审批，记下单号。',
      'Select a supplier and site. Enter 100 units, save, submit and note the order ID.',
    ),
    step(
      'chief',
      'approval.decide',
      '/approval?tab=review',
      '找到刚才的采购单，核对数量和单价，再选择通过。',
      'Find that purchase, check units and price, then approve.',
    ),
    step(
      'warehouse',
      'purchase.execute',
      '/purchase?status=ready',
      '打开同一单据，先收 60 件，再收剩余 40 件。',
      'Open the same order. Receive 60 units, then the remaining 40.',
    ),
    step(
      'warehouse',
      'inventory',
      '/inventory',
      '按仓库和 SKU 检查可用数量。',
      'Filter by site and SKU to verify the balance.',
    ),
    step(
      'warehouse',
      'logs',
      '/inventory/logs?status=receive',
      '核对两条收货流水。',
      'Verify both receipt movements.',
    ),
  ],
  [
    step(
      'sales',
      'orders.create',
      '/orders?new=1',
      '选择客户和有货商品，创建订单并记下单号。',
      'Choose a customer and an available SKU. Save and note its order ID.',
    ),
    step(
      'warehouse',
      'orders.ship',
      '/orders?status=pending',
      '找到同一订单，核对明细后发货。',
      'Find the order, review it and ship it.',
    ),
    step(
      'warehouse',
      'logs',
      '/inventory/logs?status=ship',
      '搜索单号，确认出库数量。',
      'Search the ID to check the quantity issued.',
    ),
    step(
      'sales',
      'orders.complete',
      '/orders?status=shipped',
      '确认订单完成，计入销售额。',
      'Complete the shipped order to recognize revenue.',
    ),
    step(
      'sales',
      'salesReport',
      '/salesReport',
      '查看销售额和退货金额。',
      'Review revenue and returns.',
    ),
  ],
])
const eligible = (role: string) => auth.choices(s.db).find((u) => u.roleId === role)
// In guided transactions the author and approver must be distinct, even for admins.
const current = (item: ReturnType<typeof step>) =>
  s.can(item.permission) && (track.value === 0 || s.role?.id === item.role)
async function visit(item: ReturnType<typeof step>) {
  if (!current(item)) {
    if (!confirmDiscard()) return
    const u = eligible(item.role)
    if (!u) return
    await s.login(u.id)
    if (s.actor !== u.id || !s.can(item.permission)) return
  }
  if (
    (await router.push(item.url)) === undefined ||
    router.currentRoute.value.fullPath === item.url
  )
    s.guide = false
}
</script>
<template>
  <el-drawer
    v-model="s.guide"
    :title="L('体验指南', 'Quick tour')"
    size="min(510px,100vw)"
    class="tour"
  >
    <p>
      {{
        L(
          '任选一步开始。可随时从头像菜单重新打开。切换身份后由你确认每项操作。',
          'Start anywhere. Reopen this guide from your profile. You control every action after switching roles.',
        )
      }}
    </p>
    <div class="vbar">
      <button
        v-for="(name, i) in [
          L('一分钟概览', 'Overview'),
          L('采购入库', 'Purchasing'),
          L('销售发货', 'Sales'),
        ]"
        :key="i"
        class="vbtn"
        :class="{ chosen: track === i }"
        @click="track = i"
      >
        {{ name }}
      </button>
    </div>
    <ol>
      <li v-for="(item, i) in routes[track]" :key="item.url">
        <b>{{ i + 1 }} · {{ T(item.role) }} / {{ T(item.permission.split('.')[0]) }}</b>
        <p>{{ item.text }}</p>
        <button
          class="vbtn"
          :disabled="s.busy || (!current(item) && !eligible(item.role))"
          @click="visit(item)"
        >
          {{ current(item) ? L('前往', 'Open') : L('切换为', 'Switch to ') + T(item.role) }} →
        </button>
      </li>
    </ol>
  </el-drawer>
</template>
<style scoped>
ol {
  padding: 0;
  list-style: none;
}
li {
  padding: 14px 0;
  border-top: 1px solid var(--line);
}
p {
  line-height: 1.65;
  color: var(--sub);
  margin: 6px 0 12px;
}
b {
  color: var(--ink);
}
</style>

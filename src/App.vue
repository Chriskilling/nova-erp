<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import zh from 'element-plus/es/locale/lang/zh-cn'
import en from 'element-plus/es/locale/lang/en'
import {
  Grid,
  Goods,
  Box,
  Document,
  User,
  Setting,
  Lock,
  UserFilled,
  Expand,
  Fold,
  Search,
  Bell,
  ArrowDown,
  Clock,
  SwitchButton,
} from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'
import { paths, type Page } from './domain/model'
import { useApp } from './store'
import { L, T } from './locales'
import { available } from './router'
import { confirmDiscard } from './unsaved'
import Login from './views/Login.vue'
import Appearance from './components/Appearance.vue'
const icons = {
  dashboard: Grid,
  products: Goods,
  inventory: Box,
  orders: Document,
  customers: User,
  settings: Setting,
  roles: Lock,
  users: UserFilled,
  logs: Clock,
}
const s = useApp(),
  route = useRoute(),
  router = useRouter()
const current = computed(() => (route.meta.page || route.name) as Page)
const groups = computed(() =>
  [
    ['dashboard'],
    ['products', 'inventory', 'logs', 'orders', 'customers'],
    ['users', 'roles', 'settings'],
  ].map((g) =>
    available.filter((p) => g.includes(p) && s.can(p) && (p !== 'logs' || !s.can('inventory'))),
  ),
)
const drawer = ref(false),
  search = ref(false),
  q = ref(''),
  width = ref(innerWidth)
const collapsed = computed(() => width.value >= 1024 && s.compact)
const low = computed(() =>
  s.can('inventory') ? s.db.products.filter((p) => p.stock <= p.threshold).length : 0,
)
const pending = computed(() =>
  s.can('orders') ? s.db.orders.filter((o) => o.status === 'pending').length : 0,
)
const results = computed(() => {
  const hits = available.filter((p) => s.can(p)).map((p) => ({ text: T(p), url: paths[p] }))
  if (q.value) {
    if (s.can('products'))
      hits.push(
        ...s.db.products.map((p) => ({
          text: p.name + ' ' + p.sku,
          url: '/products?q=' + encodeURIComponent(p.sku),
        })),
      )
    if (s.can('customers'))
      hits.push(...s.db.customers.map((c) => ({ text: c.name, url: '/customers/' + c.id })))
    if (s.can('orders'))
      hits.push(
        ...s.db.orders.map((o) => ({ text: o.id + ' ' + o.customerName, url: '/orders/' + o.id })),
      )
  }
  return hits.filter((h) => h.text.toLowerCase().includes(q.value.trim().toLowerCase())).slice(0, 8)
})
function go(url: string) {
  drawer.value = search.value = false
  router.push(url)
}
function resize() {
  if (width.value >= 1280 !== innerWidth >= 1280) s.compact = innerWidth < 1280
  width.value = innerWidth
  drawer.value = false
}
function key(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && s.user) {
    e.preventDefault()
    search.value = true
  }
  if (e.key === 'Escape') drawer.value = false
}
onMounted(() => {
  if (innerWidth < 1280) s.compact = true
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', key)
})
onUnmounted(() => {
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', key)
})
watch(
  () => s.actor,
  () => {
    drawer.value = search.value = false
  },
)
</script>
<template>
  <el-config-provider :locale="s.lang === 'zh' ? zh : en">
    <div class="panel" v-if="s.failed">
      <h2>{{ L('无法读取本地数据，请检查存储。', 'Cannot read local data. Check storage.') }}</h2>
      <el-button @click="s.load">{{ L('重试', 'Retry') }}</el-button><el-button
        type="danger"
        @click="s.reset"
        >{{ T('reset') }}</el-button
      >
    </div>
    <Login v-else-if="!s.user" />
    <div v-else class="shell" :class="{ collapsed, drawer }">
      <div class="shade" @click="drawer = false"></div>
      <aside>
        <div class="brand">
          <img src="/nova.svg" alt="Nova" /><span>Nova <b>ERP</b></span>
        </div>
        <nav v-for="(group, i) in groups" :key="i" v-show="group.length">
          <small v-if="i">{{ i === 1 ? L('业务管理', 'Operations') : L('系统管理', 'System') }}</small>
          <button
            v-for="p in group"
            :key="p"
            :title="T(p)"
            :class="{ selected: current === p || (current === 'logs' && p === 'inventory') }"
            @click="go(paths[p])"
          >
            <el-icon><component :is="icons[p]" /></el-icon><span>{{ T(p) }}</span>
          </button>
        </nav>
        <div class="foot">
          <i /> <span>{{ L('演示环境', 'Demo mode') }} · v1.0</span>
        </div>
      </aside>
      <div class="workspace">
        <header>
          <button
            class="icon"
            :aria-label="L('导航', 'Menu')"
            @click="width < 1024 ? (drawer = !drawer) : (s.compact = !s.compact)"
          >
            <el-icon><component :is="collapsed ? Expand : Fold" /></el-icon></button
          ><span class="crumb">{{ L('工作台', 'Workspace') }}　/　</span
          ><strong>{{ T(current || '404') }}</strong>
          <button class="find" @click="search = true">
            <el-icon><Search /></el-icon><span>{{ L('全局搜索', 'Search') }}　</span><kbd>Ctrl K</kbd>
          </button>
          <Appearance />
          <el-popover trigger="click" :width="240"
            ><template #reference
              ><button class="icon" :aria-label="L('通知', 'Alerts')">
                <el-icon><Bell /></el-icon><i v-if="pending + low" class="dot" /></button
            ></template>
            <button class="hit" v-if="low" @click="go('/inventory?status=low')">
              {{ L('库存预警', 'Low stock') }} · {{ low }}
            </button>
            <button class="hit" v-if="pending" @click="go('/orders?status=pending')">
              {{ T('pending') }} · {{ pending }}</button
            ><span v-if="!low && !pending">{{ L('暂无通知', 'No alerts') }}</span></el-popover
          >
          <el-dropdown trigger="click"
            ><button class="profile">
              <b :class="'avatar a' + s.user.avatar">{{ s.user.name.slice(0, 1) }}</b><span
                >{{ s.user.name
                }}<small>{{
                  T(s.role?.id || '') === s.role?.id ? s.role?.name : T(s.role?.id || '')
                }}</small></span
              ><el-icon><ArrowDown /></el-icon>
            </button>
            <template #dropdown
              ><el-dropdown-menu
                ><el-dropdown-item disabled>{{
                  L('切换身份 · 仅演示', 'Switch user · Demo only')
                }}</el-dropdown-item>
                <el-dropdown-item
                  v-for="u in s.db.users.filter((u) => u.active)"
                  :key="u.id"
                  :disabled="u.id === s.actor"
                  @click="confirmDiscard() && s.login(u.id)"
                  >{{ u.name }} ·
                  {{
                    ['admin', 'sales', 'warehouse'].includes(u.roleId)
                      ? T(u.roleId)
                      : s.db.roles.find((r) => r.id === u.roleId)?.name
                  }}</el-dropdown-item
                >
                <el-dropdown-item divided v-if="s.can('settings')" @click="go('/settings')">{{
                  T('settings')
                }}</el-dropdown-item><el-dropdown-item
                  :icon="SwitchButton"
                  @click="confirmDiscard() && s.login('')"
                  >{{ L('退出登录', 'Sign out') }}</el-dropdown-item
                ></el-dropdown-menu
              ></template
            ></el-dropdown
          >
        </header>
        <main :class="'view-' + current"><router-view :key="s.actor + route.fullPath" /></main>
      </div>
      <el-dialog v-model="search" :title="L('全局搜索', 'Search')" width="520" @closed="q = ''"
        ><el-input
          autofocus
          v-model="q"
          :prefix-icon="Search"
          @keyup.enter="results[0] && go(results[0].url)" /><button
          class="hit"
          v-for="h in results"
          :key="h.url"
          @click="go(h.url)"
        >
          {{ h.text }}</button
        ><el-empty v-if="!results.length"
      /></el-dialog></div
  ></el-config-provider>
</template>

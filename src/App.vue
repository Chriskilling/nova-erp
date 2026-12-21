<script setup lang="ts">
import {lowStock} from './domain/model'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import zh from 'element-plus/es/locale/lang/zh-cn'
import en from 'element-plus/es/locale/lang/en'
import {
  Grid,
  FullScreen,
  ShoppingCart,
  Histogram,
  OfficeBuilding,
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
import {sandbox} from './publicConfig'
import Login from './views/Login.vue'
import Appearance from './components/Appearance.vue'
import Workspace from './v2/Workspace.vue'
import './v2/ui.scss'
import './polish.scss'
import { defineAsyncComponent } from 'vue'
import { version, position } from './auth'
const Guide=defineAsyncComponent(()=>import('./components/Guide.vue'))
const About = defineAsyncComponent(() => import('./components/About.vue')),
  DataManagement = defineAsyncComponent(() => import('./components/DataManagement.vue')),
  about = ref(false)
const icons = {
  home: Grid,
  purchase: ShoppingCart,
  approval: Lock,
  transfer: Box,
  counting: Box,
  suppliers: OfficeBuilding,
  salesReport: Histogram,
  inbox: Bell,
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
import { sections } from './v2/sections'
const config = (p: Page) => s.db.v2?.books.navigation.find((x) => x.id === p)
const label = (p: Page) => (s.lang === 'zh' ? config(p)?.name : config(p)?.en) || T(p)
const groups = computed(() =>
  sections.map((g) =>
    available
      .filter((p) => g[2].split(' ').includes(p) && s.can(p) && config(p)?.active !== false)
      .sort((a, b) => (config(a)?.sort || 0) - (config(b)?.sort || 0)),
  ),
)
const closed = ref<number[]>([])
function toggle(i: number) {
  closed.value = closed.value.includes(i)
    ? closed.value.filter((x) => x !== i)
    : [...closed.value, i]
  try {
    localStorage.setItem('nova.menu.' + s.actor, JSON.stringify(closed.value))
  } catch {}
}
watch(
  () => s.actor,
  () => {
    closed.value = []
    try {
      const x = JSON.parse(localStorage.getItem('nova.menu.' + s.actor) || '[]')
      if (Array.isArray(x)) closed.value = x
    } catch {}
  },
  { immediate: true },
)
watch(current, (p) => {
  const i = groups.value.findIndex((g) => g.includes(p))
  if (closed.value.includes(i)) toggle(i)
})
const unread = computed(() => s.db.v2?.messages.filter((m) => !m.read) || [])
const cursor = ref(0)
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen()
}
const drawer = ref(false),
  search = ref(false),
  q = ref(''),
  width = ref(innerWidth)
const collapsed = computed(() => width.value >= 1024 && s.compact)
const low = computed(() =>
  s.can('inventory') ? s.db.products.filter((p) => lowStock(p)).length : 0,
)
const pending = computed(() =>
  s.can('orders') ? s.db.orders.filter((o) => o.status === 'pending').length : 0,
)
const results = computed(() => {
  const hits = available
    .filter((p) => s.can(p) && config(p)?.active !== false)
    .map((p) => ({ text: label(p), url: paths[p] }))
  if (q.value) {
    if (s.can('products'))
      hits.push(
        ...s.db.products.map((p) => ({
          text: p.name + ' ' + p.sku,
          url: '/products?q=' + encodeURIComponent(p.sku),
        })),
      )
    if (s.can('suppliers'))
      for (const x of s.db.v2!.books.suppliers)
        hits.push({
          text: x.code + ' ' + x.name,
          url: '/suppliers?q=' + encodeURIComponent(x.code),
        })
    if (s.can('purchase'))
      for (const d of s.db.v2!.docs.filter((d) => d.kind === 'purchase'))
        hits.push({ text: d.id + ' ' + d.partner, url: '/purchase?id=' + d.id })
    if (s.can('customers'))
      hits.push(...s.db.customers.map((c) => ({ text: c.name, url: '/customers/' + c.id })))
    if (s.can('orders'))
      hits.push(
        ...s.db.orders.map((o) => ({ text: o.id + ' ' + o.customerName, url: '/orders/' + o.id })),
      )
  }
  return hits.filter((h) => h.text.toLowerCase().includes(q.value.trim().toLowerCase())).slice(0, 8)
})
watch(q, () => (cursor.value = 0))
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
    drawer.value = search.value = about.value = false
    q.value = ''
  },
)
</script>
<template>
  <el-config-provider :locale="s.lang === 'zh' ? zh : en">
    <div class="panel recovery" v-if="s.failed">
      <h2>{{ L('无法读取本地数据，请检查存储。', 'Cannot read local data. Check storage.') }}</h2>
      <DataManagement />
    </div>
    <Login v-else-if="!s.user" />
    <div v-else class="shell" :class="{ collapsed, drawer }">
      <div class="shade" @click="drawer = false"></div>
      <aside>
        <div class="brand">
          <img src="/nova.svg" alt="Nova" /><span>Nova <b>ERP</b></span>
        </div>
        <div class="rail">
          <nav v-for="(group, i) in groups" :key="i" v-show="group.length">
            <button
              class="groupV"
              v-if="i && !collapsed"
              :class="{ here: group.includes(current) }"
              @click="toggle(i)"
            >
              <span>{{ L(sections[i][0], sections[i][1]) }}</span>{{
                closed.includes(i) ? '+' : '−'
              }}
            </button>
            <button
              v-for="p in group"
              v-show="collapsed || !closed.includes(i)"
              :key="p"
              :title="label(p)"
              :class="{ selected: current === p }"
              @click="go(paths[p])"
            >
              <el-icon
                ><component
                  :is="icons[(config(p)?.icon || p) as keyof typeof icons] || Document" /></el-icon
              ><span>{{ label(p) }}</span>
            </button>
          </nav>
        </div>
        <div class="foot">
          <i /> <span>Nova ERP · v{{ version }}</span>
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
          ><button v-if="current !== 'home'" class="crumb" @click="go('/home')">
            {{ L('工作台', 'Workspace') }}　/　</button
          ><strong>{{ current ? label(current) : '404' }}</strong>
          <button class="find" @click="search = true">
            <el-icon><Search /></el-icon><span>{{ L('全局搜索', 'Search') }}　</span
            ><kbd>Ctrl K</kbd>
          </button>
          <button
            class="icon"
            :aria-label="L('全屏', 'Fullscreen')"
            @click="fullscreen"
            :title="L('全屏', 'Fullscreen')"
          >
            <el-icon><FullScreen /></el-icon></button
          ><Appearance />
          <el-popover trigger="click" :width="240"
            ><template #reference
              ><button class="icon" :aria-label="L('通知', 'Alerts')">
                <el-icon><Bell /></el-icon
                ><sup v-if="unread.length" class="numV">{{ Math.min(99, unread.length) }}</sup
                ><i v-else-if="pending + low" class="dot" /></button
            ></template>
            <template v-if="s.can('inbox')"
              ><button
                class="hit"
                v-for="m in unread.slice(0, 3)"
                :key="m.id"
                @click="go('/inbox?id=' + m.id)"
              >
                {{ T(m.type) }} · {{ m.source.slice(0, 14) }}</button
              ><button class="hit" @click="go('/inbox')">{{ T('inbox') }} →</button
              ><button
                class="hit"
                v-if="unread.length && s.can('inbox.read')"
                @click="s.run('inbox.read', '')"
              >
                {{ L('全部已读', 'Read all') }}
              </button></template
            >
            <button class="hit" v-if="low" @click="go('/inventory?status=low')">
              {{ L('库存预警', 'Low stock') }} · {{ low }}
            </button>
            <button class="hit" v-if="pending" @click="go('/orders?status=pending')">
              {{ T('pending') }} · {{ pending }}</button
            ><span v-if="!low && !pending && !unread.length">{{
              L('暂无通知', 'No alerts')
            }}</span></el-popover
          >
          <el-dropdown trigger="click" :max-height="440"
            ><button class="profile" :aria-label="s.user.name">
              <b :class="'avatar a' + s.user.avatar">{{ s.user.name.slice(0, 1) }}</b><span
                >{{ s.user.name
                }}<small>{{
                  T(s.role?.id || '') === s.role?.id ? s.role?.name : T(s.role?.id || '')
                }}</small></span
              ><el-icon><ArrowDown /></el-icon>
            </button>
            <template #dropdown
              ><el-dropdown-menu
                ><li style="padding: 8px 16px; color: var(--sub)">
                  {{ s.user.name }} · {{ position(s.db, s.user) }}
                </li>
                <el-dropdown-item v-if="s.can('settings')" @click="go('/settings')">{{
                  L('个人中心', 'Profile')
                }}</el-dropdown-item>
                <el-dropdown-item v-if="sandbox" @click="s.guide=true">{{L('体验指南','Quick tour')}}</el-dropdown-item><el-dropdown-item @click="about = true">{{
                  L('关于系统', 'About')
                }}</el-dropdown-item>
                <el-dropdown-item @click="go('/showcase')">{{L('产品介绍','Product overview')}}</el-dropdown-item>
                <el-dropdown-item v-if="sandbox" disabled divided>{{
                  L('切换用户', 'Switch user')
                }}</el-dropdown-item>
                <el-dropdown-item
                  v-for="u in sandbox?s.db.users.filter((u) => u.active):[]"
                  :key="u.id"
                  :disabled="u.id === s.actor"
                  @click="confirmDiscard() && s.login(u.id)"
                >
                  {{ u.name }} ·
                  {{
                    u.id.startsWith('staff')
                      ? u.username
                      : T(u.roleId) === u.roleId
                        ? s.db.roles.find((r) => r.id === u.roleId)?.name
                        : T(u.roleId)
                  }}
                </el-dropdown-item>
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
        <Guide v-if="sandbox&&s.guide"/><About v-if="about" v-model="about" /><Workspace
          :key="s.epoch + s.actor + JSON.stringify(s.role)"
        />
      </div>
      <el-dialog v-model="search" :title="L('全局搜索', 'Search')" width="520" @closed="q = ''"
        ><el-input
          autofocus
          v-model="q"
          :prefix-icon="Search"
          @keydown.down.prevent="cursor = (cursor + 1) % Math.max(1, results.length)"
          @keydown.up.prevent="cursor = (cursor + results.length - 1) % Math.max(1, results.length)"
          @keyup.enter="results[cursor] && go(results[cursor].url)" /><button
          class="hit"
          v-for="(h, i) in results"
          :class="{ chosen: i === cursor }"
          :key="h.url"
          @click="go(h.url)"
        >
          {{ h.text }}</button
        ><el-empty v-if="!results.length"
      /></el-dialog></div
  ></el-config-provider>
</template>

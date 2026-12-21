<script setup lang="ts">
import {
  ref,
  watch,
  computed,
  nextTick,
  defineComponent,
  type VNode,
  cloneVNode,
  onUnmounted,
} from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { L, T } from '../locales'
import { useApp } from '../store'
import { forgetPosition } from '../router'
import { confirmDiscard } from '../unsaved'
import { paths, type Page } from '../domain/model'
const s = useApp(),
  r = useRoute(),
  router = useRouter()
interface Tab {
  path: string
  url: string
  name: Page
  id: string
}
const key = 'nova.tabs.' + s.actor + '.' + s.role?.scope + '.' + s.role?.permissions.join(','),
  home: Tab = { path: '/home', url: '/home', name: 'home', id: '' }
const tabs = ref<Tab[]>([home])
try {
  for (const t of JSON.parse(sessionStorage.getItem(key) || '[]') as Tab[]) {
    if (
      !s.can(t.name) ||
      !paths[t.name] ||
      t.path === home.path ||
      router.resolve(t.url).path !== t.path ||
      router.resolve(t.url).matched.length === 0
    )
      continue
    const record =
      t.name === 'orders'
        ? s.db.orders.some((o) => o.id === t.id)
        : t.name === 'customers' && s.db.customers.some((c) => c.id === t.id)
    if (
      (t.id ? record && t.path === paths[t.name] + '/' + t.id : t.path === paths[t.name]) &&
      !t.url.includes('new=') &&
      !t.url.includes('id=')
    )
      tabs.value.push(t)
  }
} catch {}
const wrappers = new Map<string, ReturnType<typeof defineComponent>>()
const context = ref<{ path: string; x: number; y: number }>()
const revisions = ref<Record<string, number>>({})
const cacheKey = (path: string) => 'Tab' + path + ':' + (revisions.value[path] || 0)
function wrap(path: string) {
  if (!wrappers.has(path))
    wrappers.set(
      path,
      defineComponent({
        inheritAttrs: false,
        name: cacheKey(path),
        props: ['node'],
        setup(props: { node: VNode }) {
          return () => cloneVNode(props.node)
        },
      }),
    )
  return wrappers.get(path)!
}
const keep = computed(() => tabs.value.map((t) => cacheKey(t.path)))
watch(
  () => r.fullPath,
  () => {
    if (!r.name || !s.user) return
    const name = (r.meta.page || r.name) as Page
    if (!s.can(name)) return
    const t = {
      name,
      path: r.path,
      url: r.fullPath,
      id: String(r.params.id || ''),
    }
    const old = tabs.value.find((a) => a.path === t.path)
    if (old) Object.assign(old, t)
    else tabs.value.push(t)
    try {
      const k = 'nova.recent.' + s.actor
      const recent = JSON.parse(localStorage.getItem(k) || '[]') as Page[]
      if (name !== 'home')
        localStorage.setItem(
          k,
          JSON.stringify([name, ...recent.filter((x) => x !== name)].slice(0, 8)),
        )
    } catch {}
    nextTick(() =>
      document
        .querySelector('.vstrip .chosen')
        ?.scrollIntoView({ inline: 'nearest', block: 'nearest' }),
    )
  },
  { immediate: true },
)
watch(
  tabs,
  () => {
    try {
      sessionStorage.setItem(key, JSON.stringify(tabs.value))
    } catch {}
  },
  { deep: true, immediate: true },
)
async function manage(path: string, op = 0) {
  const n = tabs.value.findIndex((t) => t.path === path)
  context.value = undefined
  if (op === 5) {
    if (path !== r.path) await router.push(tabs.value[n].url)
    if (path === r.path && confirmDiscard()) {
      wrappers.delete(path)
      revisions.value[path] = (revisions.value[path] || 0) + 1
    }
    return
  }
  const left = tabs.value.filter(
    (t, i) => t.path === home.path || [i !== n, i === n, i >= n, i <= n, false][op],
  )
  if (!left.some((t) => t.path === r.path) && (await router.push(left.at(-1)!.url))) return
  for (const t of tabs.value)
    if (!left.includes(t)) {
      wrappers.delete(t.path)
      forgetPosition(t.path)
      delete revisions.value[t.path]
    }
  tabs.value = left
}
function show(e: MouseEvent, path: string) {
  context.value = {
    path,
    x: Math.min(e.clientX, innerWidth - 195),
    y: e.clientY,
  }
}
function hide() {
  context.value = undefined
}
window.addEventListener('click', hide)
onUnmounted(() => window.removeEventListener('click', hide))
</script>
<template>
  <div class="vstrip">
    <div
      v-for="t in tabs"
      :key="t.path"
      :class="{ chosen: r.path === t.path }"
      @contextmenu.prevent="show($event, t.path)"
    >
      <button @click="router.push(t.url)">{{ T(t.name) }} {{ t.id }}</button
      ><button v-if="t.path !== '/home'" @click="manage(t.path)">×</button>
    </div>
    <button class="more" :aria-label="L('页签操作','Tab actions')" @click.stop="show($event, r.path)">•••</button>
  </div>
  <section
    class="vcontext panel"
    v-if="context"
    :style="{ top: context.y + 'px', left: context.x + 'px' }"
  >
    <button
      class="hit"
      v-for="(label, i) in L(
        '关闭,关闭其他,关闭左侧,关闭右侧,关闭全部,刷新页签',
        'Close,Close others,Close left,Close right,Close all,Reload tab',
      ).split(',')"
      :key="i"
      :disabled="i === 0 && context.path === '/home'"
      @click="manage(context.path, i)"
    >
      {{ label }}
    </button>
  </section>
  <main :class="'view-' + (r.meta.page || r.name?.toString())">
    <router-view v-slot="{ Component }"
      ><keep-alive :include="keep"
        ><component
          v-if="Component"
          :is="wrap(r.path)"
          :key="cacheKey(r.path)"
          :node="Component" /></keep-alive
    ></router-view>
  </main>
</template>

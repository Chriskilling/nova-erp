import { project } from './v2/access'
import { read, save } from './v2/storage'
import type { Audit } from './v2/schema'
import { localId } from './domain/model'
import { audit } from './v2/commands'
import { computed, ref, watchEffect } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import { L, T, i18n } from './locales'
import { allowed, snapshot, submit } from './api'
import type { DB } from './domain/model'
const session = 'nova.session.v1',
  prefs = 'nova.prefs.v1'
export const useApp = defineStore('app', () => {
  // Rejected commands cannot write their partial snapshots back to storage.
  const failures = ref<Audit[]>([])
  const raw = ref<DB>({ users: [], products: [], roles: [], orders: [], logs: [], customers: [] })
  const busy = ref(false),
    failed = ref(false),
    ready = ref(false),
    actor = ref(''),
    compact = ref(false)
  const dark = ref(false),
    brand = ref(0),
    lang = i18n.global.locale
  const db = computed({
    get: () => project(raw.value, actor.value),
    set: (x: DB) => {
      raw.value = x
    },
  })
  const user = computed(() => db.value.users.find((u) => u.id === actor.value && u.active))
  const role = computed(() => db.value.roles.find((r) => r.id === user.value?.roleId))
  const can = (key: string) => allowed(db.value, actor.value, key)
  const color = computed(
    () =>
      (dark.value ? ['#92b4ff', '#53daba', '#bda4ff'] : ['#2457d6', '#007d68', '#7340d3'])[
        brand.value
      ],
  )
  try {
    const p = JSON.parse(localStorage.getItem(prefs) || '{}')
    dark.value = !!p.dark
    brand.value = [0, 1, 2].includes(p.brand) ? p.brand : 0
    lang.value = p.lang === 'en' ? 'en' : 'zh'
    compact.value = !!p.compact
  } catch {
    ElMessage.warning(T('saveError'))
  }
  watchEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', dark.value)
    root.lang = lang.value === 'zh' ? 'zh-CN' : 'en'
    root.style.setProperty('--el-color-primary', color.value)
    for (const n of [3, 5, 7, 8, 9])
      root.style.setProperty(
        '--el-color-primary-light-' + n,
        'color-mix(in srgb,' +
          color.value +
          ',' +
          (dark.value ? '#192231' : 'white') +
          ' ' +
          n * 10 +
          '%)',
      )
    try {
      localStorage.setItem(
        prefs,
        JSON.stringify({
          dark: dark.value,
          lang: lang.value,
          brand: brand.value,
          compact: compact.value,
        }),
      )
    } catch {
      ElMessage.error(T('saveError'))
    }
  })
  function login(id: string) {
    if (busy.value && id) return
    try {
      if (id) localStorage.setItem(session, id)
      else localStorage.removeItem(session)
      try {
        const d = read(),
          u = d.users.find((x) => x.id === id)
        if (u) u.last = Date.now()
        audit(d, id || actor.value, id ? (actor.value ? 'switchUser' : 'login') : 'logout')
        save(d)
        db.value = d
      } catch {
        ElMessage.warning(T('saveError'))
      }
      if (actor.value && actor.value !== id) {
        try {
          const prefix = 'nova.tabs.' + actor.value + '.'
          for (const key of Object.keys(sessionStorage))
            if (key.startsWith(prefix)) sessionStorage.removeItem(key)
        } catch {
          // A disabled session store also prevents restoring tabs.
        }
      }
      actor.value = id
    } catch {
      if (!id) {
        actor.value = ''
        try {
          localStorage.setItem(session, '')
          return
        } catch {
          ElMessage.error(
            L(
              '已退出，请清除浏览器中的演示会话后再刷新',
              'Signed out. Clear the stored demo session before reloading.',
            ),
          )
          return
        }
      }
      ElMessage.error(
        L(
          '无法保存演示会话，请检查浏览器存储后重试',
          'Cannot save session. Check browser storage and retry.',
        ),
      )
    }
  }
  async function load() {
    try {
      db.value = await snapshot()
      actor.value = localStorage.getItem(session) || ''
      failed.value = false
    } catch {
      failed.value = true
    } finally {
      ready.value = true
    }
  }
  async function run(action: string, payload: unknown = {}) {
    if (busy.value) return false
    busy.value = true
    try {
      db.value = await submit(action, actor.value, payload)
      if (['settings.reset', 'recover'].includes(action)) {
        failures.value = []
        login('')
        failed.value = false
      }
      ElMessage.success({ message: T('saved'), duration: 1500, grouping: true })
      return true
    } catch (e) {
      const key = e instanceof Error && /^[a-zA-Z]{2,24}$/.test(e.message) ? e.message : 'saveError'
      if (actor.value) {
        failures.value = [
          {
            id: localId(),
            actor: actor.value,
            action,
            time: Date.now(),
            source: '',
            summary: key,
            failed: true,
          },
          ...failures.value,
        ].slice(0, 100)
      }
      ElMessage.error(T(key))
      return false
    } finally {
      busy.value = false
    }
  }
  async function reset() {
    if (
      await ElMessageBox.confirm(
        L(
          '所有商品、订单、库存、客户、用户与角色将被覆盖，保留主题与语言。此操作不可撤销。',
          'Replace products, orders, inventory, customers, users and roles? Theme and language stay. This cannot be undone.',
        ),
        T('reset'),
        { type: 'warning' },
      ).then(
        () => true,
        () => false,
      )
    )
      await run(failed.value ? 'recover' : 'settings.reset')
  }
  return {
    db,
    failures: computed(() => (can('audit') ? failures.value : [])),
    user,
    role,
    actor,
    can,
    login,
    load,
    run,
    busy,
    failed,
    ready,
    brand,
    dark,
    color,
    compact,
    lang,
    reset,
  }
})

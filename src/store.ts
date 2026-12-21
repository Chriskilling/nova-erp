import { workflows } from './services'
import { project } from './v2/access'
import { auth, enabled } from './auth'
import { fault, type Fault } from './errors'
import { success } from './feedback'
import { identify } from './api'
import { hasChanges } from './unsaved'
import type { Audit } from './v2/schema'
import { localId } from './domain/model'
import { shallowRef } from 'vue'
import { computed, ref, watchEffect } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import { L, T, i18n } from './locales'
import { allowed, snapshot, submit } from './api'
import type { DB } from './domain/model'
import {prefs,publicLang} from './publicConfig'
export const useApp = defineStore('app', () => {
  // Rejected commands cannot write their partial snapshots back to storage.
  const guide=ref(false)
  const failures = ref<Audit[]>([])
  const failure = shallowRef<Fault>(),
    epoch = ref(0)
  const raw = shallowRef<DB>({
    users: [],
    products: [],
    roles: [],
    orders: [],
    logs: [],
    customers: [],
  })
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
    lang.value = publicLang()??(p.lang === 'en' ? 'en' : 'zh')
    compact.value = !!p.compact
  } catch {
    ElMessage.warning(T('saveError'))
  }
  watchEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', dark.value)
    if(publicLang()&&publicLang()!==lang.value){const url=new URL(location.href);url.hash=url.hash.replace(/([?&]lang=)(en|zh)(?=&|$)/,'$1'+lang.value);history.replaceState(history.state,'',url)}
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
  function clearTabs() {
    failures.value = []
    try {
      for (const key of Object.keys(sessionStorage))
        if (key.startsWith('nova.tabs.' + actor.value + '.')) sessionStorage.removeItem(key)
    } catch {}
  }
  async function login(id: string) {
    if (busy.value) return
    busy.value = true
    try {
      const data = await identify(id, actor.value)
      clearTabs()
      db.value = data
      actor.value = id
    } catch (e) {
      if (!id) {
        clearTabs()
        actor.value = ''
        try {
          auth.persist('')
        } catch {
          ElMessage.error(
            L(
              '已退出，请清除本地会话后再刷新',
              'Signed out. Clear the local session before reloading.',
            ),
          )
          return
        }
      }
      const failure = fault(e)
      ElMessage.error(
        failure.code === 'UNKNOWN'
          ? L(
              '无法保存会话，请检查浏览器存储后重试',
              'Cannot save session. Check browser storage and retry.',
            )
          : failure.text,
      )
    } finally {
      busy.value = false
    }
  }
  async function synchronize() {
    const unsafe = () =>
      busy.value ||
      hasChanges() ||
      !!document.querySelector('.el-overlay:not([style*="display: none"]),.import-ui')
    if (!unsafe() && !failed.value) {
      try {
        const data = await snapshot()
        if (!unsafe()) {
          if (!enabled(data, actor.value)) actor.value = ''
          db.value = data
          epoch.value++
          return
        }
      } catch {}
    }
    ElMessage.warning({
      message: L(
        '其他窗口已更新数据，请保留输入后刷新',
        'Data changed in another tab. Copy your input and reload.',
      ),
      duration: 0,
      showClose: true,
      grouping: true,
    })
  }
  async function load() {
    try {
      db.value = await snapshot()
      actor.value = auth.restore(raw.value)
      failure.value = undefined
      failed.value = false
    } catch (e) {
      failure.value = fault(e)
      failed.value = true
    } finally {
      ready.value = true
    }
  }
  async function run(action: string, payload: unknown = {}) {
    if (busy.value) return false
    busy.value = true
    try {
      db.value = await submit(action, actor.value, payload, raw.value.revision ?? '')
      if (['settings.reset', 'recover', 'restore', 'recoverBackup'].includes(action)) {
        clearTabs()
        actor.value = ''
        try {
          auth.persist('')
        } catch {
          ElMessage.warning(T('saveError'))
        }
        failed.value = false
      }
      ElMessage.success({ message: success(action, payload), duration: 1500, grouping: true })
      return true
    } catch (e) {
      const problem = fault(e),
        key = problem.key || problem.code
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
      ElMessage.error({ message: problem.text, grouping: true })
      return false
    } finally {
      busy.value = false
    }
  }
  async function reset() {
    if (
      await ElMessageBox.confirm(
        L(
          '将覆盖当前浏览器同源的商品、客户、供应商、各仓库存和流水、采购与销售订单、退货、审批、调拨、盘点、消息、日志、用户、角色及组织架构。保留主题与语言。请先备份，确认重置体验数据？',
          'Reset local sandbox products, customers, suppliers, warehouse balances and movements, purchases, sales, returns, approvals, transfers, counts, messages, logs, users, roles and organization for this origin? Theme and language stay. Back up first.',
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
    guide,actions: workflows(run),
    db,
    failure,
    epoch,
    synchronize,
    backupSource: () => (can('settings.reset') ? raw.value : undefined),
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

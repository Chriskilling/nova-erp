import { extras } from './v2/schema'
import { confirmDiscard } from './unsaved'
import { ElMessage } from 'element-plus'
import { T } from './locales'
import { watch } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { menus, paths, type Page } from './domain/model'
import type { useApp } from './store'
import Login from './views/Login.vue'
import Missing from './views/Missing.vue'
const offsets = new Map<string, number>()
export function forgetPosition(path: string) {
  offsets.delete(path)
}
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: Login },
    { path: '/:pathMatch(.*)*', component: Missing },
  ],
  scrollBehavior(to, from) {
    if (to.path === from.path) return false
    return { top: offsets.get(to.path) || 0 }
  },
})
export const available: Page[] = [...menus]
const view = (p: Page) =>
  extras.some((x) => x === p)
    ? () => import('./v2/Page.vue')
    : p === 'roles'
      ? () => import('./views/Roles.vue')
      : p === 'users'
        ? () => import('./views/Users.vue')
        : p === 'settings'
          ? () => import('./views/Settings.vue')
          : p === 'dashboard'
            ? () => import('./views/Dashboard.vue')
            : () => import('./views/Business.vue')
export function installRoutes(s: ReturnType<typeof useApp>) {
  let clear: Array<() => void> = []
  const home = () =>
    s.role?.id === 'warehouse' && s.can('inventory')
      ? paths.inventory
      : paths[available.find((p) => !extras.some((x) => x === p) && s.can(p)) ?? 'dashboard']
  watch(
    () => [s.user?.id, s.role?.id, s.role?.permissions.join(',')].join('|'),
    () => {
      offsets.clear()
      clear.forEach((fn) => fn())
      clear = []
      for (const name of available.filter((p) => s.can(p))) {
        clear.push(router.addRoute({ name, path: paths[name], component: view(name) }))
        if (name === 'customers' || name === 'orders')
          clear.push(
            router.addRoute({
              name: name + 'Detail',
              path: paths[name] + '/:id',
              component: () => import('./views/Detail.vue'),
              meta: { page: name },
            }),
          )
      }
      if (router.currentRoute.value.matched.length)
        void router.replace({
          path: router.currentRoute.value.path,
          query: {},
          force: true,
        })
    },
    { immediate: true, flush: 'sync' },
  )
  router.afterEach((to, _from, failure) => {
    if (!failure && to.path === '/showcase') location.reload()
  })
  router.beforeEach((to, from) => {
    if (s.user && to.fullPath !== from.fullPath && !confirmDiscard()) return false
    if (s.user && from.name && to.path !== from.path) offsets.set(from.path, window.scrollY)
    if (to.path === '/showcase') return true
    if(to.query.lang==='en'||to.query.lang==='zh')s.lang=to.query.lang
    if (!s.user) return to.path === '/login' || '/login'
    if (to.path === '/' || to.path === '/login') return '/home'
    if (
      menus.some(
        (p) =>
          !s.can(p) &&
          (to.path === paths[p] || (to.path.startsWith(paths[p] + '/') && p !== 'inventory')),
      )
    ) {
      ElMessage.warning(T('forbidden'))
      return home()
    }
    return true
  })
}

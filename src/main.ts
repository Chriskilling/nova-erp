import { createApp } from 'vue'
import { createPinia } from 'pinia'
import {
  ElButton,
  ElConfigProvider,
  ElDialog,
  ElDrawer,
  ElDivider,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElEmpty,
  ElIcon,
  ElInput,
  ElPagination,
  ElPopover,
  ElProgress,
  ElRadioButton,
  ElRadioGroup,
  ElSwitch,
  ElTimeline,
  ElTimelineItem,
} from 'element-plus'
import 'element-plus/es/components/button/style/css'
import 'element-plus/es/components/config-provider/style/css'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/drawer/style/css'
import 'element-plus/es/components/divider/style/css'
import 'element-plus/es/components/dropdown/style/css'
import 'element-plus/es/components/empty/style/css'
import 'element-plus/es/components/icon/style/css'
import 'element-plus/es/components/input/style/css'
import 'element-plus/es/components/pagination/style/css'
import 'element-plus/es/components/popover/style/css'
import 'element-plus/es/components/progress/style/css'
import 'element-plus/es/components/radio-button/style/css'
import 'element-plus/es/components/radio-group/style/css'
import 'element-plus/es/components/switch/style/css'
import 'element-plus/es/components/timeline/style/css'
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './style.scss'
import './business.scss'
import { i18n } from './locales'
import App from './App.vue'
import { useApp } from './store'
import { router, installRoutes } from './router'
import { dbKey } from './api'
import { credentials } from './auth'
import { sandbox } from './publicConfig'
export async function start(trial: boolean) {
  const app = createApp(App).use(createPinia()).use(i18n)
  for (const component of [
    ElButton,
    ElConfigProvider,
    ElDialog,
    ElDrawer,
    ElDivider,
    ElDropdown,
    ElDropdownItem,
    ElDropdownMenu,
    ElEmpty,
    ElIcon,
    ElInput,
    ElPagination,
    ElPopover,
    ElProgress,
    ElRadioButton,
    ElRadioGroup,
    ElSwitch,
    ElTimeline,
    ElTimelineItem,
  ])
    app.component(component.name!, component)
  const s = useApp()
  window.addEventListener('storage', (e) => {
    if (e.key === dbKey || e.key === null) void s.synchronize()
  })
  await s.load()
  if (sandbox && trial && !s.user && !s.failed) await s.login(credentials.name)
  installRoutes(s)
  app.use(router)
  await router.isReady()
  app.mount('#app')
}

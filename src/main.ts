import {createApp} from 'vue'
import {createPinia} from 'pinia'
import ElementPlus,{ElMessage} from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './style.scss'
import './business.scss'
import {i18n,L} from './locales'
import App from './App.vue'
import {useApp} from './store'
import {router,installRoutes} from './router'
import {dbKey} from './api'
const app=createApp(App).use(createPinia()).use(i18n).use(ElementPlus)
const s=useApp()
window.addEventListener('storage',e=>{if(e.key===dbKey)ElMessage.warning({message:L('数据已在其他窗口更新，请刷新','Data changed in another tab. Reload.'),duration:0,showClose:true})})
s.load().then(()=>{installRoutes(s);app.use(router);router.isReady().then(()=>app.mount('#app'))})

import { createApp } from 'vue'
import { sandbox, version } from './publicConfig'
document.title = 'Nova ERP ' + version
async function boot() {
  if (location.hash.split('?')[0] !== '#/showcase') {
    const { start } = await import('./main')
    return start(false)
  }
  const { default: Showcase } = await import('./showcase/Showcase.vue')
  const leave = () => {
    if (location.hash.split('?')[0] !== '#/showcase') location.reload()
  }
  window.addEventListener('hashchange', leave)
  const app = createApp(Showcase, {
    enter: async () => {
      // Vue Router captures the current hash when its module is first evaluated.
      const previous = location.href
      history.pushState(null, '', '#/login')
      const { start } = await import('./main').catch((error) => {
        history.replaceState(null, '', previous)
        throw error
      })
      window.removeEventListener('hashchange', leave)
      app.unmount()
      window.scrollTo(0, 0)
      await start(sandbox)
    },
  })
  app.mount('#app')
}
void boot()

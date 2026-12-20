import axios from 'axios'
import type { DB } from './domain/model'
import { read, save, fresh } from './v2/storage'
import { allowed } from './v2/access'
import { perform } from './v2/commands'
export { allowed }
export { dbKey } from './v2/storage'
const client = axios.create({
  baseURL: '/api',
  timeout: 8000,
  adapter: async (config) => {
    await new Promise((resolve) => setTimeout(resolve, 100))
    const action = config.url!,
      { actor, payload } = config.data ? JSON.parse(config.data) : {}
    let data =
      action === 'recover'
        ? fresh()
        : read(localStorage, (d) => config.method !== 'post' || allowed(d, actor, action))
    if (config.method === 'post') {
      if (action !== 'recover') {
        if (!allowed(data, actor, action)) throw Error('forbidden')
        if (action === 'settings.reset') data = fresh()
        else perform(data, action, payload, actor)
      }
      save(data)
    }
    return { data, config, status: 200, statusText: 'OK', headers: {} }
  },
})
export const snapshot = () => client.get<DB>('snapshot').then((r) => r.data)
export const submit = (action: string, actor: string, payload: unknown) =>
  client.post<DB>(action, { actor, payload }).then((r) => r.data)

import { valid } from './mock/validate'
import axios from 'axios'
import { seed } from './mock/seed'
import type { DB } from './domain/model'
import { mutate } from './domain/commands'
export const dbKey = 'nova.db.v1'
function read(): DB {
  const raw = localStorage.getItem(dbKey)
  if (raw === null) {
    const db = seed()
    save(db)
    return db
  }
  const db: DB = JSON.parse(raw)
  if (!valid(db)) throw Error('invalid')
  return db
}
function save(db: DB) {
  if (!valid(db)) throw Error('invalid')
  try {
    localStorage.setItem(dbKey, JSON.stringify(db))
  } catch {
    throw Error('saveError')
  }
}
export function allowed(db: DB, id: string, key: string) {
  const u = db.users.find((u) => u.id === id && u.active)
  const role = db.roles.find((r) => r.id === u?.roleId)
  return !!role && (role.id === 'admin' || key === 'settings' || role.permissions.includes(key))
}
const client = axios.create({
  baseURL: '/api',
  timeout: 8000,
  adapter: async (config) => {
    await new Promise((resolve) => setTimeout(resolve, 100))
    const action = config.url!,
      { actor, payload } = config.data ? JSON.parse(config.data) : {}
    let data = action === 'recover' ? seed() : read()
    if (config.method === 'post') {
      if (action !== 'recover') {
        if (!allowed(data, actor, action)) throw Error('forbidden')
        if (action === 'settings.reset') data = seed()
        else mutate(data, action, payload, actor)
      }
      save(data)
    }
    return { data, config, status: 200, statusText: 'OK', headers: {} }
  },
})
export const snapshot = () => client.get<DB>('snapshot').then((r) => r.data)
export const submit = (action: string, actor: string, payload: unknown) =>
  client.post<DB>(action, { actor, payload }).then((r) => r.data)

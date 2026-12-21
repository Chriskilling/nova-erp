import axios from 'axios'
import type { DB } from './domain/model'
import { read, save, fresh, transaction, originalData, validate } from './v2/storage'
import { allowed } from './v2/access'
import { perform, audit } from './v2/commands'
import { Fault } from './errors'
import { auth } from './auth'
export { allowed }
export { dbKey } from './v2/storage'
let damaged: string | null | undefined
const conflict = () => new Fault('VERSION_CONFLICT')
function commit(action: string, actor: string, payload: unknown, revision?: string) {
  const recovery = action === 'recover' || action === 'recoverBackup'
  const restoring = action === 'restore' || action === 'recoverBackup'
  let data: DB
  if (recovery) {
    if (damaged === undefined || damaged !== originalData()) throw conflict()
    data = restoring ? validate(payload as DB) : fresh()
  } else {
    if (revision !== undefined && originalData() === null) throw conflict()
    data = read(localStorage, (d) => allowed(d, actor, restoring ? 'settings.reset' : action))
    if (revision !== undefined && (data.revision ?? '') !== revision) throw conflict()
    if (restoring) data = validate(payload as DB)
    else if (action === 'settings.reset') data = fresh()
    else perform(data, action, payload, actor)
  }
  save(data)
  damaged = undefined
  return data
}
const client = axios.create({
  baseURL: '/api',
  timeout: 8000,
  adapter: async (config) => {
    const delay = import.meta.env.DEV ? Number(import.meta.env.VITE_LOCAL_DELAY) : 0
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
    const { actor, payload, revision } = config.data ? JSON.parse(config.data) : {}
    const reading = config.method === 'get'
    const data = await transaction(() => {
      if (!reading) return commit(config.url!, actor, payload, revision)
      try {
        const db = read()
        damaged = undefined
        return db
      } catch (e) {
        damaged = originalData()
        throw e
      }
    }, reading)
    return { data, config, status: 200, statusText: 'OK', headers: {} }
  },
})
export const snapshot = () => client.get<DB>('snapshot').then((r) => r.data)
export const submit = (action: string, actor: string, payload: unknown, revision?: string) =>
  client.post<DB>(action, { actor, payload, revision }).then((r) => r.data)
export function identify(id: string, previous: string) {
  return transaction(() => {
    const db = read()
    if (id) auth.require(db, id).last = Date.now()
    audit(db, id || previous, id ? (previous ? 'switchUser' : 'login') : 'logout')
    auth.persist(id)
    try {
      save(db)
    } catch (e) {
      auth.persist(previous)
      throw e
    }
    return db
  })
}

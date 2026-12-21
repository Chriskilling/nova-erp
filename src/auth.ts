import type { DB, User } from './domain/model'
import { L, T } from './locales'
import { Fault } from './errors'
const session = 'nova.session.v1'
export {version} from './publicConfig'
export const credentials = { name: 'admin', password: 'nova2026' }
const identities = ['admin', 'buyer', 'sales', 'warehouse', 'chief', 'observer']
export function enabled(db: DB, id: string) {
  return db.users.find((u) => u.id === id && u.active && db.roles.some((r) => r.id === u.roleId))
}
export const auth = {
  match: (account: string, pass: string) =>
    account.trim() !== credentials.name
      ? 'account'
      : pass !== credentials.password
        ? 'password'
        : undefined,
  restore: (db: DB) => enabled(db, localStorage.getItem(session) || '')?.id || '',
  persist(id: string) {
    if (id) localStorage.setItem(session, id)
    else localStorage.removeItem(session)
  },
  choices: (db: DB) => identities.flatMap((id) => enabled(db, id) ?? []),
  require(db: DB, id: string) {
    const u = enabled(db, id)
    if (!u) throw new Fault('FORBIDDEN', 'forbidden')
    return u
  },
}
export function position(db: DB, u: User) {
  const books = db.v2!.books
  return [
    books.departments.find((x) => x.id === u.dept)?.name,
    books.jobs.find((x) => x.id === u.job)?.name,
  ]
    .filter(Boolean)
    .join(' · ')
}
export function abilities(db: DB, u: User) {
  const keys = db.roles.find((x) => x.id === u.roleId)?.permissions ?? []
  return u.roleId === 'admin'
    ? L('业务全流程 · 系统配置', 'All workflows · Administration')
    : keys
        .filter((k) => !k.includes('.') && !['home', 'settings', 'inbox', 'bulletins'].includes(k))
        .slice(0, 3)
        .map(T)
        .join(' · ') || T('home')
}

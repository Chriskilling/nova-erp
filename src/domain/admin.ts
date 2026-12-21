import {businessError} from '../errors'
import { localId, menus, actions, type User, type Role, type DB } from './model'
export function adminCommand(db: DB, action: string, payload: unknown, actor: string) {
  const [scope, op] = action.split('.')
  if (action === 'settings') {
    const u = db.users.find((x) => x.id === actor),
      { name, avatar } = payload as User
    if (!u || !name.trim()) throw businessError('invalid')
    Object.assign(u, { name: name.trim(), avatar })
  } else if (scope === 'users') {
    const u = payload as User
    if (!u.name.trim() || !db.roles.some((r) => r.id === u.roleId)) throw businessError('invalid')
    if (op === 'create') db.users.push({ ...u, id: localId() })
    else {
      const old = db.users.find((x) => x.id === u.id)
      if (!old || u.id === 'admin' || u.id === actor) throw businessError('blocked')
      Object.assign(old, u)
    }
  } else if (scope === 'roles') {
    const r = payload as Role
    if (r.id === 'admin') throw businessError('blocked')
    if (op === 'delete') {
      if (['sales', 'warehouse'].includes(r.id) || db.users.some((u) => u.roleId === r.id))
        throw businessError('blocked')
      db.roles = db.roles.filter((x) => x.id !== r.id)
      return
    }
    if (!r.name.trim()) throw businessError('invalid')
    if (db.roles.some((x) => x.id !== r.id && x.name.toLowerCase() === r.name.trim().toLowerCase()))
      throw businessError('duplicate')
    r.permissions = menus.flatMap((p) =>
      r.permissions.includes(p) || p === 'settings'
        ? [
            p,
            ...actions[p]
              .map((a) => p + '.' + a)
              .filter((k) => r.permissions.includes(k) && k !== 'settings.reset'),
          ]
        : [],
    )
    if (op === 'create') db.roles.push({ ...r, id: localId() })
    else {
      const old = db.roles.find((x) => x.id === r.id)
      if (!old) throw businessError('conflict')
      Object.assign(old, r)
    }
  } else throw businessError('invalid')
}

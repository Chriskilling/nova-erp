import type { DB } from './domain/model'
import { parse, validate, upgrade, previousData } from './v2/storage'
import { Fault } from './errors'
import { version } from './auth'
export const limit = 8 * 1024 * 1024
export function counts(d: DB) {
  return [
    d.products.length,
    d.customers.length,
    d.v2!.books.suppliers.length,
    d.orders.length,
    d.v2!.docs.length,
    d.logs.length,
    d.v2!.receipts.length,
    d.users.length,
    d.v2!.messages.length,
    d.v2!.audit.length,
  ]
}
export function pack(db: DB) {
  const payload = JSON.parse(
    JSON.stringify(db, (key, value) =>
      /password|credential|token|secret|sessionId/i.test(key) ? undefined : value,
    ),
  ) as DB
  payload.users = payload.users.map(
    ({ id, name, avatar, roleId, active, dept, job, username, created }) => ({
      id,
      name,
      avatar,
      roleId,
      active,
      dept,
      job,
      username,
      created,
    }),
  )
  return JSON.stringify({
    schemaVersion: 2,
    applicationVersion: version,
    exportedAt: new Date().toISOString(),
    payload: validate(payload),
  })
}
export function unpack(text: string) {
  if (new Blob([text]).size > limit) throw new Fault('DATA_STRUCTURE')
  let archive
  try {
    archive = JSON.parse(text)
  } catch {
    throw new Fault('DATA_CORRUPTED')
  }
  if (archive?.schemaVersion !== 2 || archive.payload?.v2?.version !== 2)
    throw new Fault('DATA_VERSION_UNSUPPORTED')
  if (
    typeof archive.applicationVersion !== 'string' ||
    typeof archive.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(archive.exportedAt))
  )
    throw new Fault('DATA_STRUCTURE')
  return {
    version: archive.applicationVersion,
    time: Date.parse(archive.exportedAt),
    db: validate(archive.payload),
  }
}
export function legacy() {
  const raw = previousData()
  if (!raw) throw new Fault('NOT_FOUND')
  return { version: '1', time: 0, db: validate(upgrade(parse(raw))) }
}
export function download(raw: string | null, kind = 'backup') {
  if (raw === null) throw new Fault('NOT_FOUND')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  a.download = 'nova-' + kind + '-' + Date.now() + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

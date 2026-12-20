export type Pin = 'left' | 'right' | 'none'
export type Density = 'compact' | 'normal' | 'roomy'
export interface Column<T> {
  key: string
  label: string
  min?: number
  width?: number
  required?: boolean
  right?: boolean
  value: (row: T) => string | number
  format?: (row: T) => string
  sortable?: boolean
}
export interface Choice {
  key: string
  pin: Pin
  visible: boolean
  width?: number
}
export interface Preferences {
  density: Density
  columns: Choice[]
}
type Schema = { key: string; min?: number; required?: boolean }
export const storageKey = (user: string, page: string) =>
  'nova.table.v1.' + encodeURIComponent(user) + '.' + encodeURIComponent(page)
export function normalize(schema: Schema[], raw?: unknown): Preferences {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<Preferences>
  const columns: Choice[] = []
  const remaining = new Map(schema.map((c) => [c.key, c]))
  for (const v of Array.isArray(p.columns) ? p.columns : []) {
    const col = remaining.get(v?.key)
    if (!col) continue
    columns.push({
      key: v.key,
      visible: !!col.required || v.visible !== false,
      pin: v.pin === 'left' || v.pin === 'right' ? v.pin : 'none',
      width: Number.isFinite(v.width)
        ? Math.min(520, Math.max(col.min ?? 96, Math.round(v.width!)))
        : undefined,
    })
    remaining.delete(col.key)
  }
  for (const { key } of remaining.values()) columns.push({ key, pin: 'none', visible: true })
  if (columns.length && !columns.some((c) => c.visible)) columns[0].visible = true
  return { density: p.density === 'compact' || p.density === 'roomy' ? p.density : 'normal', columns }
}
export function restore(schema: Schema[], key: string) {
  try {
    return normalize(schema, JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return normalize(schema)
  }
}
export function persist(key: string, p: Preferences | null) {
  if (p) localStorage.setItem(key, JSON.stringify(p))
  else localStorage.removeItem(key)
}
export function ordered(columns: Choice[]) {
  const order = { left: 0, none: 1, right: 2 }
  return [...columns].sort((a, b) => order[a.pin] - order[b.pin])
}
export function move(columns: Choice[], source: string, target: string) {
  const a = columns.findIndex((c) => c.key === source),
    b = columns.findIndex((c) => c.key === target)
  if (a < 0 || b < 0 || a === b || columns[a].pin !== columns[b].pin) return false
  columns.splice(b, 0, columns.splice(a, 1)[0])
  return true
}

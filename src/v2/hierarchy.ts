import type { RecordRow } from './schema'

// Iterative traversal supports deep departments without recursive rendering.
export function hierarchy(rows: RecordRow[], root = '') {
  const children = new Map<string, RecordRow[]>()
  for (const row of [...rows].sort((a, b) => (a.sort || 0) - (b.sort || 0))) {
    const parent = row.parent || ''
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent)!.push(row)
  }
  const result: { x: RecordRow; depth: number }[] = []
  const seen = new Set<string>()
  const stack = (children.get(root) || []).map((x) => ({ x, depth: 0 })).reverse()
  while (stack.length) {
    const item = stack.pop()!
    const id = item.x.id
    if (seen.has(id)) continue
    seen.add(id)
    result.push(item)
    const next = children.get(id) || []
    for (let i = next.length - 1; i >= 0; i--) stack.push({ x: next[i], depth: item.depth + 1 })
  }
  return result
}

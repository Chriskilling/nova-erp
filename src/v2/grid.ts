import { ElMessage } from 'element-plus'
import { T, L } from '../locales'
import type { useApp } from '../store'
export interface Row {
  id: string
  cells: (string | number)[]
}
export async function exportRows(
  s: ReturnType<typeof useApp>,
  page: string,
  labels: string[],
  rows: Row[],
) {
  if (!s.can(page + '.export') || !rows.length) return
  try {
    const { default: write } = await import('write-excel-file/browser')
    await write([labels, ...rows.map((r) => r.cells)], {
      columns: labels.map(() => ({ width: 25 })),
    }).toFile(page + '.xlsx')
    await s.run(page + '.export', rows.length)
  } catch {
    ElMessage.error(L('导出失败', 'Export failed'))
  }
}
export function actionLabel(x: string) {
  return x
    .split(' · ')
    .map((part) => part.split('.').map(T).join(' · '))
    .join(' · ')
}
export const values = (a: string, b: string) => L(a, b).split('|')

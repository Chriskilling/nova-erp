import { L, T } from './locales'
const messages = {
  FORBIDDEN: ['当前用户无操作权限', 'Permission denied'],
  NOT_FOUND: ['找不到关联记录，请刷新', 'Record missing. Reload.'],
  VALIDATION_ERROR: ['请核对输入内容', 'Check your input'],
  STOCK_INSUFFICIENT: ['库存不足或商品已下架', 'Insufficient stock or inactive item'],
  VERSION_CONFLICT: [
    '其他窗口已更新数据。本次未写入，请复制输入后刷新核对。',
    'Another tab updated the data. Nothing saved. Copy your changes and reload.',
  ],
  STORAGE_UNAVAILABLE: [
    '存储或安全写入锁不可用，请检查浏览器权限并使用 HTTPS 或 localhost',
    'Storage or write locks unavailable. Check permissions and use HTTPS or localhost.',
  ],
  STORAGE_QUOTA: [
    '保存失败，请检查浏览器存储空间后重试',
    'Save failed. Check browser storage and retry',
  ],
  DATA_CORRUPTED: [
    '数据内容损坏，请保留原始数据并选择有效备份',
    'Corrupt data. Keep the original and select a valid backup.',
  ],
  DATA_STRUCTURE: ['数据结构错误，请检查文件字段', 'Invalid structure. Check the file fields.'],
  DATA_VERSION_UNSUPPORTED: [
    '版本不兼容，请使用匹配的版本打开',
    'Unsupported version. Open with a compatible release.',
  ],
  MIGRATION_FAILED: [
    '迁移失败，旧数据仍保留，请检查存储空间并重试',
    'Migration failed. Original retained. Check space and retry.',
  ],
  UNKNOWN: ['读取异常，请重试或保留原始数据', 'Unexpected error. Retry or retain the original.'],
} as const
export class Fault extends Error {
  constructor(
    readonly code: keyof typeof messages,
    readonly key?: string,
  ) {
    super(key || code)
  }
  get text() {
    const [zh, en] = messages[this.code]
    return this.key && this.key !== 'saveError' ? T(this.key) : L(zh, en)
  }
}
export function fault(e: unknown) {
  if (e instanceof Fault) return e
  if (e instanceof DOMException)
    return new Fault(e.name === 'QuotaExceededError' ? 'STORAGE_QUOTA' : 'STORAGE_UNAVAILABLE')
  return new Fault('UNKNOWN')
}
export function businessError(key: string) {
  return new Fault(
    key === 'forbidden'
      ? 'FORBIDDEN'
      : key === 'stockError'
        ? 'STOCK_INSUFFICIENT'
        : key === 'conflict' || key === 'stale'
          ? 'VERSION_CONFLICT'
          : key === 'missing'
            ? 'NOT_FOUND'
            : 'VALIDATION_ERROR',
    key,
  )
}

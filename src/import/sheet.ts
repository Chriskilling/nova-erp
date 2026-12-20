import type { Row, SheetData } from 'read-excel-file/browser'
import { unzipSync, strFromU8 } from 'fflate'
import { i18n, L, T, cats } from '../locales'
import { skuKey, maxQty, type Product } from '../domain/model'
import { batchLimit, priceInFen, codeValid } from '../domain/product'

export const columns = [
  ['商品名称', 'SKU编码', '商品分类', '商品单价', '初始库存', '库存预警阈值', '商品状态'],
  ['Product name', 'SKU', 'Category', 'Unit price', 'Opening stock', 'Alert threshold', 'Status'],
]
const additional = [
  ['期初仓库编码', '采购价', '单位', '商品编码', '规格', '品牌编码'],
  ['Opening site', 'Cost', 'Unit', 'Product code', 'Variant', 'Brand code'],
]
export function headers(extended = false) {
  const i = L('0', '1') === '0' ? 0 : 1
  return extended ? [...columns[i], ...additional[i]] : columns[i]
}
export const extras = [
  ['原始行号', '错误字段', '错误原因'],
  ['Source row', 'Fields', 'Correction'],
]
export const byteLimit = 2 * 1024 * 1024
export interface Review {
  row: number
  cells: string[]
  errors: string[]
  product?: Product
}
const categoryNames = cats.map((k) =>
  (['zh', 'en'] as const).map((locale) => i18n.global.t(k, {}, { locale }).toLowerCase()),
)
export function validateRows(
  data: SheetData,
  existing: Product[],
  books?: import('../v2/schema').Extension['books'],
): Review[] {
  const head = data[0]?.map((x) => String(x ?? '').trim()) ?? []
  const lang = columns.findIndex((t) => t.every((x, i) => head[i] === x))
  const extra = lang >= 0 && additional[lang].every((x, i) => head[i + 7] === x)
  const width = extra ? 13 : 7
  if (
    lang < 0 ||
    !(
      head.length === width ||
      (head.length === width + 3 && extras[lang].every((x, i) => head[i + width] === x))
    )
  )
    throw Error(
      L(
        '表头不匹配，请使用模板中的 7 或 13 列及原顺序',
        'Use the 7 or 13 template headers in their original order',
      ),
    )
  if (data.length < 2 || data.length > batchLimit + 1)
    throw Error(L('首张工作表需包含 1–1000 行商品', 'Provide 1–1000 products on the first sheet'))
  const keys = new Set(existing.map((p) => skuKey(p.sku)))
  const counts = new Map<string, number>()
  const records = data.slice(1)
  const values = (r: Row) => headers(extra).map((_, i) => String(r[i] ?? '').trim())
  for (const r of records) {
    const k = skuKey(values(r)[1])
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return records.map((raw, i) => {
    const cells = values(raw),
      [name, code, cat, price, initial, limit, status] = cells
    const errors = cells.map((v, j) => (v || j >= 7 ? '' : L('必填，请填写', 'Required')))
    const site = cells[7]?.toUpperCase() || 'SZ'
    const wh = books?.warehouses.find((w) => w.code.toUpperCase() === site && w.active)
    const brand = books?.brands.find((x) => x.code === cells[12] && x.active)
    if (extra && books && !wh) errors[7] = L('请填写启用的仓库编码', 'Use an active site code')
    if (extra && cells[8] && !priceInFen(cells[8]))
      errors[8] = L('正数，最多两位小数', 'Positive cost, two decimals')
    if (extra && cells[12] && !brand)
      errors[12] = L('请填写启用的品牌编码', 'Use an active brand code')
    const sku = skuKey(code),
      category = categoryNames.findIndex((pair) => pair.includes(cat.toLowerCase()))
    const priceFen = priceInFen(price),
      stock = Number(initial),
      threshold = Number(limit)
    const active = ['上架', 'active'].includes(status.toLowerCase())
    if (name.length > 60) errors[0] = L('不超过 60 个字符', 'Use at most 60 characters')
    if (code) {
      if (typeof raw[1] !== 'string')
        errors[1] = L(
          '请设为文本后重新填写，保留前导零',
          'Re-enter as text to retain leading zeros',
        )
      else if (!codeValid(sku)) errors[1] = T('invalidSku')
      else if (keys.has(sku))
        errors[1] = L('系统已有此编码，请更换', 'Already in catalog. Choose a new SKU')
      else if ((counts.get(sku) ?? 0) > 1)
        errors[1] = L('文件内重复，请保留唯一编码', 'Duplicate in file. Use a unique SKU')
    }
    if (cat && category < 0) errors[2] = L('可选 ', 'Choose ') + cats.map(T).join(' / ')
    if (price && !priceFen)
      errors[3] = L('填正数，最多两位小数', 'Positive price, up to two decimal places')
    if (initial && (!/^\d+$/.test(initial) || stock > maxQty))
      errors[4] = L('填写 0–9,999,999 的整数', 'Integer from 0 to 9,999,999')
    if (limit && (!/^\d+$/.test(limit) || !Number.isSafeInteger(threshold)))
      errors[5] = L('请填非负整数', 'Use a nonnegative integer')
    if (status && !active && !['下架', 'offline'].includes(status.toLowerCase()))
      errors[6] = L('填写上架或下架', 'Use Active or Offline')
    if (cells.every((x) => !x))
      errors[0] = L('空行，请删除或补全', 'Blank row. Remove or complete it')
    return {
      row: i + 2,
      cells,
      errors,
      product: errors.some(Boolean)
        ? undefined
        : {
            id: '',
            ...(extra
              ? {
                  openingSite: wh?.id || site,
                  buy: priceInFen(cells[8] || ''),
                  unit: cells[9],
                  code: cells[10],
                  spec: cells[11],
                  brand: brand?.id,
                }
              : {}),
            name,
            sku,
            category,
            image: category,
            priceFen,
            stock,
            threshold,
            active,
          },
    }
  })
}
export function guardWorkbook(bytes: Uint8Array) {
  if (bytes.length > byteLimit || bytes[0] !== 80 || bytes[1] !== 75) throw Error('xlsx')
  let total = 0,
    files = 0
  const xml = unzipSync(bytes, {
    filter(entry) {
      total += entry.originalSize
      if (total > 16 * 1024 * 1024 || ++files > 240 || /externalLinks|vbaProject/i.test(entry.name))
        throw Error('limits')
      return /\.xml$|\.rels$/i.test(entry.name)
    },
  })
  if (!xml['xl/workbook.xml']) throw Error('xlsx')
  if (/<externalReferences\b/.test(strFromU8(xml['xl/workbook.xml']))) throw Error('links')
  for (const [key, val] of Object.entries(xml)) {
    const body = strFromU8(val)
    if (/<!DOCTYPE|<(?:\w+:)?(?:f|hyperlink)\b|TargetMode\s*=\s*["']External/i.test(body))
      throw Error('links')
    if (key.startsWith('xl/worksheets/')) {
      for (const match of body.matchAll(/\br="([A-Z]*)(\d+)"/g)) {
        if (Number(match[2]) > batchLimit + 1 || match[1].length > 1 || match[1] > 'P')
          throw Error('limits')
      }
    }
  }
}
export async function parse(file: File) {
  if (!/\.xlsx$/i.test(file.name) || !file.size || file.size > byteLimit)
    throw Error(L('请选择不超过 2 MB 的 .xlsx 文件', 'Choose a nonempty .xlsx file up to 2 MB'))
  try {
    const buf = await file.arrayBuffer()
    guardWorkbook(new Uint8Array(buf))
    const { readSheet } = await import('read-excel-file/browser')
    return await readSheet(buf, 1)
  } catch (e) {
    const code = e instanceof Error ? e.message : ''
    throw Error(
      code === 'links'
        ? L('仅支持纯值，请移除公式、链接和宏', 'Values only. Remove formulas, links and macros')
        : code === 'limits'
          ? L(
              '超出 1000 行或模板范围，请分批上传',
              'Over 1,000 rows or template limits. Split the file',
            )
          : L(
              '无法读取工作表，请检查文件是否损坏或加密',
              'Cannot read sheet. Check for damage or encryption',
            ),
    )
  }
}
export function reason(r: Review) {
  return r.errors
    .map((msg, i) => (msg ? headers(r.cells.length === 13)[i] + ' · ' + msg : ''))
    .filter(Boolean)
    .join('；')
}

import { L, cats, T } from '../locales'
import { headers, extras, reason, type Review } from './sheet'
import type { Row } from 'write-excel-file/browser'
const title = (labels: string[]): Row =>
  labels.map((value) => ({
    value,
    fontWeight: 'bold',
    textColor: '#FFFFFF',
    backgroundColor: '#2457D6',
  }))
const widths = [28, 23, 20, 16, 19, 22, 16, 16, 28, 80].map((width) => ({ width }))
export async function template() {
  const { default: write } = await import('write-excel-file/browser')
  const sample: Row = [
    L('示例 · 无线耳机', 'Sample headphones'),
    { value: '000781', format: '@' },
    T('audio'),
    { value: 299.5, format: '0.00' },
    20,
    5,
    L('上架', 'Active'),
    'SZ',
    150,
    L('件', 'pc'),
    'SP-781',
    L('黑色', 'Black'),
    'BR-100',
  ]
  const rules = [
    L('1–60 字，导入前替换示例行', '1–60 characters. Replace sample row before importing'),
    L(
      '文本格式，字母或数字开头，最多 32 位，允许 . _ -，不可重复',
      'Text. Begin with letter or digit. Unique, max 32. Allow . _ -',
    ),
    cats.map(T).join(' / '),
    L('正数，最多两位小数，人民币', 'Positive CNY, up to two decimal places'),
    L(
      '整数 0 至 9999999，非零生成期初流水',
      'Integer 0 to 9999999. Nonzero posts an opening movement',
    ),
    L('非负整数，库存小于等于此值时预警', 'Nonnegative integer. Alert at or below threshold'),
    L('上架 / 下架', 'Active / Offline'),
  ]
  await write([
    {
      sheet: L('商品', 'Products'),
      columns: headers(true).map(() => ({ width: 22 })),
      data: [title(headers(true)), sample],
    },
    {
      sheet: L('填写说明', 'Instructions'),
      columns: [{ width: 25 }, { width: 85 }],
      data: [
        title([
          L('前七列必填', 'First 7 required'),
          L('仅首张表导入，禁止公式与链接', 'First sheet only. Values only, no formulas or links'),
        ]),
        ...rules.map((rule, i) => [headers()[i], rule]),
        [
          L('V2 分仓与规格', 'V2 sites and variants'),
          L(
            '每行一个 SKU，仓库编码默认 SZ。可填写采购价、单位、商品编码、规格和品牌编码。',
            'One SKU per row. Site defaults to SZ. Cost, unit, product code, variant and brand code are optional.',
          ),
        ],
      ],
    },
  ]).toFile('Nova-Products.xlsx')
}
export async function errorsFile(rows: Review[]) {
  const { default: write } = await import('write-excel-file/browser')
  const extra = extras[L('0', '1') === '0' ? 0 : 1]
  const head = headers(rows[0]?.cells.length === 13)
  const data: Row[] = [
    title([...head, ...extra]),
    ...rows.map((r) => [
      ...r.cells.map((value) => (value ? { value, format: '@' } : null)),
      r.row,
      head.filter((_, i) => r.errors[i]).join(', '),
      reason(r),
    ]),
  ]
  await write(data, {
    columns: head.length === 7 ? widths : [...head.map(() => ({ width: 24 })), ...widths.slice(-3)],
  }).toFile('Nova-Errors.xlsx')
}

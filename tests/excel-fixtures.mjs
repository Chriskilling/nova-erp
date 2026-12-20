import write from 'write-excel-file/node'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '.temp/phase8/'
mkdirSync(dir, { recursive: true })
const head = ['商品名称', 'SKU编码', '商品分类', '商品单价', '初始库存', '库存预警阈值', '商品状态']
const row = ['云杉旅行收纳包', '000781', '出行箱包', 168, 12, 5, '上架']
const good = [
  row,
  ['晨光护眼灯', 'LT-220', '智能照明', 259, 4, 6, '上架'],
  ['Aurora 桌面音箱', 'AU-802', '音频设备', 699, 30, 8, '上架'],
  ['澜系列无线鼠标', 'OF-503', '办公外设', 129, 0, 5, '下架'],
  ['织影快充线', 'CB-046', '数码配件', 59.9, 40, 10, '上架'],
]
const invalid = [
  ['石墨移动电源', 'NV-1001', '数码配件', 169, 20, 5, '上架'],
  ['旅行收纳盒', 'BOX-1', '出行箱包', -88, 6, 2, '上架'],
  ['', 'OX-35', '办公外设', 75, 3.5, 2, '上架'],
  ['感应夜灯', 'LT-220', '照明', 89, 15, -3, '使用中'],
]
const cases = {
  valid: good,
  duplicate: [row, row],
  missing: [invalid[2]],
  price: [invalid[1]],
  stock: [['包', 'PACK', '出行箱包', 89, -1, 1, '上架']],
  mixed: [...good, ...invalid],
  large: Array.from({ length: 1000 }, (_, i) => [
    '办公鼠标 ' + i,
    'BATCH-' + i,
    '办公外设',
    77,
    10,
    2,
    '上架',
  ]),
  blank: [row, [], good[2]],
  formula: [['包', 'PACK', '出行箱包', { type: 'Formula', value: '1+1' }, 1, 1, '上架']],
}
for (const [name, rows] of Object.entries(cases))
  await write([head, ...rows]).toFile(dir + name + '.xlsx')
await write([head.slice(1), row]).toFile(dir + 'header.xlsx')
writeFileSync(dir + 'broken.xlsx', 'bad')

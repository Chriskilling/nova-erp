import { chromium } from 'playwright-core'
import { writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const dir = '.temp/film/',
  dest = 'portfolio/video/'
mkdirSync(dir, { recursive: true })
execFileSync(process.execPath, ['tests/excel-fixtures.mjs'])
const b = await chromium.launch({ channel: 'chrome' }),
  p = await b.newPage({
    viewport: { width: 1440, height: 810 },
    deviceScaleFactor: 4 / 3,
    acceptDownloads: true,
  })
const base = process.env.BASE || 'http://127.0.0.1:4190/',
  a = (s) => p.locator(s),
  wait = (t) => p.waitForTimeout(t),
  click = (t) => p.getByText(t, { exact: true }).last().click()
const go = async (path) => {
  await p.goto(base + '#/' + path)
  await wait(750)
}
const db = () => p.evaluate(() => JSON.parse(localStorage['nova.db.v1']))
const errors = []
p.on('pageerror', (e) => errors.push(e)).on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
p.setDefaultTimeout(6000)
const frames = [],
  subs = [],
  cdp = await p.context().newCDPSession(p)
cdp.on('Page.screencastFrame', (e) => {
  cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {})
  frames.push(Date.now())
  writeFileSync(dir + frames.length + '.jpg', Buffer.from(e.data, 'base64'))
})
async function cap(s) {
  console.log(s)
  subs.push([Date.now(), s])
  await p.evaluate((s) => {
    let el = document.getElementById('novacap')
    if (!el) {
      el = document.createElement('div')
      el.id = 'novacap'
      document.body.append(el)
    }
    el.style.cssText =
      'position:fixed;z-index:100000;bottom:26px;left:50%;transform:translateX(-50%);padding:12px 26px;font:600 19px Microsoft YaHei;border-radius:12px;background:#0e2043ee;color:white;box-shadow:0 5px 18px #00174330;pointer-events:none;border-left:5px solid #548aff;white-space:nowrap'
    el.textContent = s
  }, s)
}
const save = async () => {
  await click('确认保存')
  await a('.fields:visible').waitFor({ state: 'hidden' })
  await wait(950)
}
try {
  await p.goto(base)
  await p.getByText('一键体验演示账号').waitFor()
  await wait(500)
  await cap('Nova ERP　 /　 企业进销存管理系统 · 个人演示作品')
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 95,
    maxWidth: 1920,
    maxHeight: 1080,
  })
  await wait(2800)
  await click('一键体验演示账号')
  await a('canvas').first().waitFor()
  await cap('数据概览　 /　 查看销售趋势、分类占比与库存预警')
  await wait(3100)
  await click('近 7 天')
  await wait(2600)
  await click('近 90 天')
  await wait(2300)
  await go('products')
  await cap('商品管理　 /　 按 SKU 查询，批量导入 Excel')
  await a('.filters input').first().pressSequentially('NV-100', { delay: 120 })
  await click('查询')
  await wait(1500)
  await click('批量导入')
  await wait(1600)
  await a('input[type=file]').last().setInputFiles('.temp/phase8/mixed.xlsx')
  await cap('逐行检查　 /　 跳过 5 条错误数据，导入 4 件商品')
  await wait(3000)
  await click('导入有效数据 (4)')
  await wait(1500)
  await click('确认写入')
  await wait(1700)
  await click('查看商品列表')
  await wait(900)
  const item = (await db()).products.find((x) => x.sku === '000781')
  await go('inventory?q=000781')
  await cap('库存管理　 /　 期初 12 件，补货 3 件')
  await wait(1400)
  await a('tbody').getByText('入库').first().click()
  await wait(850)
  await a('[name=qty]').fill('3')
  await a('[name=reason]').fill('到货验收')
  await wait(1550)
  await save()
  await go('inventory/logs?q=000781')
  await cap('库存流水　 /　 核对变动前后的数量')
  await wait(2600)
  await go('orders')
  await cap('创建销售订单　 /　 选择客户，添加两项商品')
  await wait(1100)
  await click('创建订单')
  await wait(850)
  await a('[name=customer]').selectOption('C1')
  await wait(800)
  await a('select[name=item]').selectOption(item.id)
  await wait(800)
  await a('[name=qty]').fill('10')
  await wait(950)
  await click('+ 添加商品')
  await wait(600)
  await a('select[name=item]').last().selectOption('P1')
  await wait(750)
  await a('[name=qty]').last().fill('2')
  await a('[name=note]').fill('按商品分类包装，请随货附单。')
  await cap('自动合计　 /　 待发货订单暂不扣减库存')
  await wait(2700)
  await save()
  const before = await db(),
    id = before.orders[0].id
  assert.equal(before.products.find((x) => x.id === item.id).stock, 15)
  await wait(1300)
  await cap('确认发货　 /　 再次校验库存，整单扣减')
  await a('tbody tr').filter({ hasText: id }).getByText('发货', { exact: true }).click()
  await wait(1800)
  await a('.el-message-box .el-button--primary').click()
  await wait(1800)
  assert.equal((await db()).products.find((x) => x.id === item.id).stock, 5)
  await go('inventory?status=low')
  await cap('库存预警　 /　 收纳包发出 10 件，余量 5 件触及阈值')
  await wait(3500)
  await go('orders/' + id)
  await cap('销售单据　 /　 查看明细，预览 A4 打印效果')
  await wait(2500)
  await click('打印预览')
  await wait(1500)
  for (let i = 0; i < 3; i++) {
    await a('.tools8 [aria-label=−]').click()
    await wait(350)
  }
  await cap('导出 PDF　 /　 本地生成中文销售订单')
  await wait(1600)
  const [dl] = await Promise.all([p.waitForEvent('download'), click('导出 PDF')])
  assert.equal(await dl.failure(), null)
  await wait(1500)
  await a('.paper8 .el-dialog__headerbtn').click()
  await wait(450)
  await go('products')
  await cap('个性化表格　 /　 选择需要展示的列')
  await a('[aria-label=列设置]').click()
  await wait(1600)
  await a('[data-choice=category] input').uncheck()
  await wait(1800)
  await go('system/roles')
  await cap('前端权限演示　 /　 查看销售员的菜单和操作范围')
  await a('button.pref').nth(1).click()
  await wait(3100)
  await go('dashboard')
  await cap('个人偏好　 /　 深色模式与中英文切换')
  await wait(1200)
  await a('header [aria-label=切换主题]').click()
  await wait(1800)
  await click('EN')
  await wait(2200)
  await cap('Nova ERP　 /　 Inventory & Sales Management　 ·　 Demo')
  await wait(2700)
  await cdp.send('Page.stopScreencast')
  assert.deepEqual(errors, [])
} catch (e) {
  console.log((await a('body').innerText()).slice(-500))
  throw e
} finally {
  await b.close()
}
const end = Date.now(),
  factor = Math.min(1, 86000 / (end - frames[0])),
  time = (t) =>
    new Date(Math.max(0, (t - frames[0]) * factor)).toISOString().slice(11, 23).replace('.', ',')
writeFileSync(
  dest + 'nova.srt',
  subs
    .map(
      ([t, s], i) =>
        i + 1 + '\n' + time(t) + ' --> ' + time(subs[i + 1]?.[0] || end) + '\n' + s + '\n',
    )
    .join('\n'),
)
writeFileSync(
  dir + 'frames.txt',
  frames
    .map(
      (t, i) =>
        'file ' + (i + 1) + '.jpg\nduration ' + (((frames[i + 1] || end) - t) * factor) / 1000,
    )
    .join('\n') +
    '\nfile ' +
    frames.length +
    '.jpg\n',
)
console.log(frames.length, (end - frames[0]) * factor)
execFileSync(
  process.env.FFMPEG || '.temp/media/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    dir + 'frames.txt',
    '-vf',
    'fps=25,scale=1920:1080:flags=lanczos,format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-movflags',
    '+faststart',
    dest + 'nova.mp4',
  ],
  { stdio: 'inherit' },
)

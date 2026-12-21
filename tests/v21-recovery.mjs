import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const base = process.env.BASE || 'http://localhost:5291/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', executablePath:process.env.BROWSER_PATH })
const p = await browser.newPage(),
  errors = []
p.setDefaultTimeout(8000)
p.on('pageerror', (e) => errors.push(e.message)).on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const raw = () => p.evaluate(() => localStorage.getItem('nova.db.v1'))
const button = (t) => p.getByText(t, { exact: true }).last()
const download = async (t) => {
  const [file] = await Promise.all([p.waitForEvent('download'), button(t).click()])
  return await file.path()
}
const restore = async () => {
  await button('确认恢复').click()
  await p.locator('.el-message-box .el-button--primary').click()
}
try {
  await p.goto(base)
  await button('立即体验系统').click()
  await p.locator('canvas').first().waitFor()
  await p.goto(base + '#/settings')
  const input = p.locator('.data-tools input[type=file]')
  const field = p.locator('[name=nickname]')
  await field.fill('保留修改')
  p.once('dialog', (dialog) => dialog.dismiss())
  await p.locator('.profile').click()
  await p.locator('.el-dropdown-menu__item:visible').filter({ hasText: '采购员' }).click()
  assert.equal(await field.inputValue(), '保留修改')
  await field.fill('林知远')
  const backup = await download('导出本地备份')
  const before = await raw()
  await input.setInputFiles(backup)
  await p.evaluate(() => {
    const old = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'nova.db.v1') {
        Storage.prototype.setItem = old
        throw new DOMException('quota', 'QuotaExceededError')
      }
      return old.call(this, k, v)
    }
  })
  await restore()
  await p.getByText(/保存失败，请检查浏览器存储空间后重试/).waitFor()
  assert.equal(await raw(), before)
  await p.evaluate(() => {
    localStorage['nova.db.v1'] = '{bad'
  })
  await p.reload()
  await p
    .getByText(/数据内容损坏/)
    .first()
    .waitFor()
  const original = await download('导出原始数据')
  assert.equal(readFileSync(original, 'utf8'), '{bad')
  await input.setInputFiles(backup)
  await restore()
  await button('选择体验角色').waitFor()
  assert.deepEqual(JSON.parse(await raw()).orders, JSON.parse(before).orders)
  const restored = await raw()
  await p.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
  await p.reload()
  await button('立即体验系统').click()
  await p.getByText(/安全写入锁不可用/).waitFor()
  assert.equal(await raw(), restored)
  assert.deepEqual(errors, [])
  console.log(
    'unsaved switch cancelled, quota rollback, raw export, recovery and no-lock refusal passed',
  )
} finally {
  await browser.close()
}

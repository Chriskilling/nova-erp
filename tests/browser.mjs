import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const p=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true})
p.setDefaultTimeout(5000)
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
const base=process.env.BASE||'http://127.0.0.1:5173/'
const at=s=>p.locator(s),tx=t=>p.getByText(t,{exact:true}).last(),click=async t=>tx(t).click(),wait=ms=>p.waitForTimeout(ms),shot=async name=>{await wait(950);await p.screenshot({path:'screenshots/'+name+'.png',fullPage:true})}
mkdirSync('screenshots',{recursive:true})
try{
await p.goto(base)
await tx('一键体验演示账号').waitFor({timeout:30000})
await shot('01-login')
await click('登录')
await tx('请填写正确的演示账号和密码').waitFor()
await click('一键体验演示账号')
await at('canvas').first().waitFor({timeout:15000})
await shot('02-dashboard')
await click('近 7 天')
await at('.is-active').getByText('近 7 天').waitFor()
await p.reload()
await at('canvas').first().waitFor()
await click('EN')
await p.getByText('Revenue trend').waitFor()
await click('中文')
await at('header [aria-label=切换主题]').click()
await shot('07-dark')
await at('header [aria-label=切换主题]').click()
for(const width of [768,1024,1440]){
await p.setViewportSize({width,height:1000});await wait(400)
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
await at('.profile').click()
await click('退出登录')
await tx('一键体验演示账号').waitFor()
assert.deepEqual(errors,[])
console.log('Dashboard, login, reload, locale, theme, widths, logout passed')
}finally{await browser.close()}

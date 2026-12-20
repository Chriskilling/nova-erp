import { chromium } from 'playwright-core'
import { readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { themes, zh, en } from '../templates/messages.mjs'
const b = await chromium.launch({ channel: 'chrome' }),
  p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
await p.goto(pathToFileURL('portfolio/').href)
for (const lang of ['zh-CN', 'en-US'])
  for (const [i, type] of themes.entries()) {
    const english = lang === 'en-US',
      [title, sub, extra] = (english ? en : zh)[i]
    function frame(n, x, y, w, l = 0, t = 0, cw = 1440, ch = 900, folder = lang) {
      const dir = 'screenshots/' + folder + '/',
        src = dir + readdirSync('portfolio/' + dir).find((f) => parseInt(f) === n),
        k = w / cw
      return (
        '<figure style="left:' +
        x +
        'px;top:' +
        y +
        'px;width:' +
        w +
        'px;height:' +
        k * ch +
        'px"><img src="' +
        src +
        '" style="width:' +
        1440 * k +
        'px;left:' +
        -l * k +
        'px;top:' +
        -t * k +
        'px"></figure>'
      )
    }
    const layouts = [
      () => frame(2, 660, 178, 1190),
      () => frame(2, 182, 300, 1556, 236, 136, 1190, 472),
      () => frame(3, 90, 343, 1050) + frame(5, 967, 444, 852, 161, 46, 1118, 588),
      () =>
        frame(7, 90, 341, 1050) +
        frame(7, 1050, 449, 770, 775, 319, 636, english ? 401 : 361),
      () => frame(11, 90, 321, 1050) + frame(12, 1150, 307, 678, 206, 28, 1028, 802),
      () => frame(15, 610, 162, 1240),
      () => frame(14, 393, 289, 1134, 232, 128, 1200, 765),
      () =>
        frame(2, 90, 331, 928, 0, 0, 1440, 615, 'en-US') +
        frame(2, 815, 519, 1015, 0, 0, 1440, 615, 'dark'),
    ]
    await p.setContent(
      '<!doctype html><style>' +
        readFileSync('portfolio/templates/poster.css') +
        '</style><body class="' +
        type +
        (english ? ' en' : '') +
        '"><header><img src="nova.svg">Nova ERP<small>PRODUCT DEMO　 /　0' +
        (i + 1) +
        '</small></header><article><h1>' +
        title +
        '</h1>' +
        (extra ? '<b>' + sub + '</b>' : '') +
        '<p>' +
        (extra || sub) +
        '</p></article>' +
        layouts[i]() +
        '<footer>' +
        (english ? 'PERSONAL PROJECT　 /　 SAMPLE DATA' : '个人演示作品　 /　 模拟数据') +
        '</footer>',
    )
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())))
    await p.screenshot({ path: 'portfolio/posters/' + lang + '/0' + (i + 1) + '-' + type + '.png' })
  }
await b.close()

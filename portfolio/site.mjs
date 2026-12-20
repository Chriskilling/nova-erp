import { zh, en } from './templates/messages.mjs'
const files = await (await fetch('./gallery.json')).json()
const $ = (s) => document.querySelector(s),
  modal = $('dialog')
const names = [
  '登录|Login',
  '数据概览|Overview',
  '商品管理|Products',
  '编辑商品|Product editor',
  'Excel 批量导入|Excel import',
  '逐行校验|Row validation',
  '库存管理|Inventory',
  '库存流水|Stock history',
  '订单管理|Orders',
  '创建订单|New order',
  '订单详情|Order details',
  '打印预览|Print preview',
  '客户管理|Customers',
  '角色权限|Role permissions',
  '列设置|Column settings',
  '系统设置|Settings',
]
let english = 0,
  mode = 'zh-CN',
  slides = [],
  position = 0
const local = (s) => s.split('|')[english]
function show(i) {
  position = (i + slides.length) % slides.length
  const [src, label] = slides[position]
  $('dialog img').src = src
  $('dialog img').alt = label
  $('dialog span').textContent = label + '　' + (position + 1) + ' / ' + slides.length
  if (!modal.open) modal.showModal()
}
function list(selector, data) {
  $(selector).replaceChildren(
    ...data.map(([src, title], i) => {
      const el = document.createElement('button'),
        image = new Image()
      image.alt = ''
      image.loading = 'lazy'
      image.src = src
      el.append(image, title)
      el.onclick = () => {
        slides = data
        show(i)
      }
      return el
    }),
  )
}
function gallery() {
  for (const tab of document.querySelectorAll('[data-mode]')) {
    tab.setAttribute('aria-pressed', tab.dataset.mode === mode)
    tab.onclick = () => {
      mode = tab.dataset.mode
      gallery()
    }
  }
  list(
    '#shots',
    files['screenshots/' + mode].map((src) => [
      src,
      local(names[parseInt(src.split('/').pop()) - 1]),
    ]),
  )
}
function render() {
  const lang = english ? 'en-US' : 'zh-CN'
  document.documentElement.lang = mode = lang
  $('#lang').textContent = english ? '中文' : 'English'
  document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = local(el.dataset.t)))
  const posters = files['posters/' + lang].map((src, i) => [src, (english ? en : zh)[i][0]])
  $('#hero img').src = files['screenshots/' + lang].find((f) => f.includes('02-dashboard'))
  $('#hero').onclick = () => {
    slides = posters
    show(0)
  }
  $('video').poster = posters[0][0]
  list('#cards', posters)
  gallery()
}
$('#lang').onclick = () => {
  english = 1 - english
  render()
}
$('#close').onclick = () => modal.close()
$('#prev').onclick = () => show(position - 1)
$('#next').onclick = () => show(position + 1)
modal.onclick = (e) => {
  if (e.target === modal) modal.close()
}
modal.onkeydown = (e) => {
  if (e.key === 'ArrowLeft') show(position - 1)
  if (e.key === 'ArrowRight') show(position + 1)
}
render()

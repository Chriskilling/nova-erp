<script setup lang="ts">
import { ref, computed, watchEffect, onMounted, onUnmounted } from 'vue'
import {
  Box,
  Goods,
  Tickets,
  Van,
  Lock,
  DataAnalysis,
  Sunny,
  Moon,
  Menu,
  Close,
  Right,
  ZoomIn,
} from '@element-plus/icons-vue'
import { prefs, repo, contact, version, publicLang, sandbox, site } from '../publicConfig'
const props = defineProps<{ enter: () => Promise<void> }>()
const english = ref(false),
  dark = ref(false),
  menu = ref(false),
  busy = ref(false),
  failed = ref(false)
function load() {
  if (location.hash.split('?')[0] !== '#/showcase') return
  let stored
  try {
    stored = JSON.parse(localStorage.getItem(prefs) || '{}')
  } catch {}
  english.value = (publicLang() ?? stored?.lang) === 'en'
  dark.value = !!stored?.dark
}
load()
const l = (zh: string, en: string) => (english.value ? en : zh)
function toggle() {
  english.value = !english.value
  const url = new URL(location.href)
  url.hash = '/showcase?lang=' + l('zh', 'en')
  history.replaceState(history.state, '', url)
}
watchEffect(() => {
  const lang = l('zh', 'en')
  document.documentElement.lang = l('zh-CN', 'en')
  document.documentElement.classList.toggle('dark', dark.value)
  document.title = 'Nova ERP ' + version + ' · ' + l('多仓进销存', 'Inventory & sales')
  try {
    localStorage.setItem(
      prefs,
      JSON.stringify({
        ...JSON.parse(localStorage.getItem(prefs) || '{}'),
        lang,
        dark: dark.value,
      }),
    )
  } catch {}
})
onMounted(() => window.addEventListener('hashchange', load))
onUnmounted(() => window.removeEventListener('hashchange', load))
async function enter() {
  if (busy.value) return
  busy.value = true
  try {
    await props.enter()
  } catch {
    failed.value = true
    busy.value = false
  }
}
const nav = computed(() => [
  l('产品概览', 'Overview'),
  l('核心功能', 'Features'),
  l('业务流程', 'Workflow'),
  l('技术实现', 'Technology'),
])
function jump(i: number) {
  menu.value = false
  document.getElementById('section' + i)?.scrollIntoView()
}
const gallery = computed(() =>
  l(
    '数据概览|工作台|商品管理|采购订单|销售订单|库存管理|审批中心|经营报表',
    'Overview|Workspace|Products|Purchases|Sales orders|Inventory|Approvals|Reports',
  ).split('|'),
)
const src = (i: number, large = false) =>
  './showcase/' + l('zh', 'en') + '-' + i + (large ? '-full' : '') + '.webp'
const candidates = (i: number) =>
  src(i).replace('.webp', '-small.webp') + ' 640w, ' + src(i) + ' 1120w'
const active = ref(0),
  step = ref(0),
  zoom = ref<number>(),
  dialog = ref<HTMLDialogElement>()
function open(i: number) {
  zoom.value = i
  dialog.value?.showModal()
}
const features = computed(
  () =>
    [
      [
        Goods,
        l('商品与供应商', 'Catalog & suppliers'),
        l(
          '按品牌和规格整理 SKU，在导入 Excel 前定位问题行。',
          'Organize SKUs by brand and variant. Catch invalid rows before importing Excel files.',
        ),
      ],
      [
        Tickets,
        l('采购与审批', 'Purchase approvals'),
        l(
          '从草稿到审批再到分批收货，随时核对未到数量。',
          'Follow requests through approval and partial receipts. See how many units are still due.',
        ),
      ],
      [
        Box,
        l('多仓库存', 'Warehouse control'),
        l(
          '逐仓核对可用数量，追踪调拨、盘点差异与库存预警。',
          'Check balances by site and trace transfers, count differences and low stock.',
        ),
      ],
      [
        Van,
        l('销售与发货', 'Order fulfillment'),
        l(
          '确认发货后扣减库存，按原单处理退货并打印 PDF 单据。',
          'Post stock on shipment, match returns to original orders and print PDF documents.',
        ),
      ],
      [
        Lock,
        l('角色与权限', 'Role-based views'),
        l(
          '按岗位展示操作、菜单和待办，分别体验采购、审批与仓储视角。',
          'Explore separate queues, menus and actions for buyers, reviewers and warehouse staff.',
        ),
      ],
      [
        DataAnalysis,
        l('经营分析', 'Business reports'),
        l(
          '按期间核对收货额、销售额、确认退货与净销售额。',
          'Reconcile receipts, completed sales, confirmed returns and net sales by period.',
        ),
      ],
    ] as const,
)
const steps = computed(
  () =>
    [
      [
        3,
        l('采购申请', 'Request'),
        l(
          '填写供应商、收货仓与商品数量，提交审批。',
          'Select a supplier and receiving site, add products and submit.',
        ),
      ],
      [
        6,
        l('主管审批', 'Approve'),
        l(
          '主管核对金额与明细，保留审批意见。',
          'Review quantities and prices and record the decision.',
        ),
      ],
      [
        3,
        l('分批入库', 'Receive'),
        l(
          '按实际到货数量入库，系统保留剩余应收。',
          'Record each delivery and keep the remaining quantity open.',
        ),
      ],
      [
        5,
        l('库存变化', 'Verify stock'),
        l(
          '按仓库与 SKU 查看余额，追溯每笔流水。',
          'Trace each movement and check balances by SKU and site.',
        ),
      ],
      [
        4,
        l('销售发货', 'Ship'),
        l(
          '仓管员发货出库，销售员确认订单完成。',
          'Ship from the warehouse, then confirm completion in Sales.',
        ),
      ],
      [
        7,
        l('报表更新', 'Reconcile'),
        l(
          '完成的销售计入销售额，已确认退货从净额扣除。',
          'Recognize completed sales and deduct confirmed returns from net sales.',
        ),
      ],
    ] as const,
)
</script>
<template>
  <div class="show22" @keydown.esc="menu = false">
    <div class="top22">
      <div class="wrap22">
        <button class="logo22" @click="jump(0)"><img src="/nova.svg" alt="" />Nova ERP</button>
        <div class="links22" :class="{ opened: menu }">
          <button v-for="(title, i) in nav" :key="i" @click="jump(i)">{{ title }}</button>
        </div>
        <button class="icon22" :aria-label="l('切换主题', 'Theme')" @click="dark = !dark">
          <component :is="dark ? Sunny : Moon" />
        </button>
        <button class="language22" @click="toggle">{{ l('EN', '中文') }}</button>
        <button class="action22" :disabled="busy" @click="enter">
          {{ sandbox ? l('在线体验', 'Try it') : l('登录', 'Sign in') }}
        </button>
        <button
          class="icon22 mobile22"
          :aria-expanded="menu"
          :aria-label="l('菜单', 'Menu')"
          @click="menu = !menu"
        >
          <component :is="menu ? Close : Menu" />
        </button>
      </div>
    </div>
    <div class="wrap22">
      <section id="section0" class="intro22">
        <div>
          <strong class="eyebrow22">Nova ERP　/　v{{ version }}</strong>
          <h1>
            {{ l('采购、销售、库存，', 'Purchasing, sales') }}<br />{{
              l('一个工作台', 'and inventory.')
            }}<br v-if="english" /><em>{{ l('协同完成', 'One workspace.') }}</em>
          </h1>
          <p>
            {{
              l(
                '为中小贸易企业设计的进销存前端方案。从采购审批到分批收货、跨仓调拨和销售发货，每笔业务都能追溯到原始单据。',
                'An inventory workspace for growing trading businesses. Trace purchases, partial deliveries, warehouse transfers and shipments back to the original order.',
              )
            }}
          </p>
          <div class="cta22">
            <button class="action22" :disabled="busy" @click="enter">
              {{
                busy
                  ? l('正在打开…', 'Opening…')
                  : sandbox
                    ? l('立即体验系统', 'Try Nova ERP')
                    : l('登录', 'Sign in')
              }}<Right /></button
            ><a :href="repo" target="_blank" rel="noopener"
              >{{ l('查看 GitHub 源码', 'View on GitHub') }} ↗</a
            >
          </div>
          <small>{{
            failed
              ? l(
                  '加载失败，请检查网络后重试。',
                  'Could not load. Check your connection and retry.',
                )
              : l(
                  '无需注册 · 数据仅保存在当前浏览器',
                  'No registration · Data stays in this browser',
                )
          }}</small>
        </div>
        <button class="preview22" @click="open(0)">
          <img
            :src="src(0)"
            :srcset="candidates(0)"
            sizes="(max-width: 640px) 94vw, 1120px"
            :alt="gallery[0]"
            fetchpriority="high"
          /><ZoomIn />
        </button>
      </section>
      <section class="gallery22">
        <h2>{{ l('浏览产品界面', 'Explore the workspace') }}</h2>
        <div class="tabs22">
          <button
            v-for="(name, i) in gallery"
            :key="i"
            :aria-pressed="active === i"
            @click="active = i"
          >
            {{ name }}
          </button>
        </div>
        <button class="preview22" @click="open(active)">
          <img
            loading="lazy"
            :src="src(active)"
            :srcset="candidates(active)"
            sizes="(max-width: 640px) 94vw, 1120px"
            :alt="gallery[active]"
          /><ZoomIn />
        </button>
      </section>
      <section id="section1">
        <h2>{{ l('从采购到销售的六项能力', 'From purchasing to fulfillment') }}</h2>
        <div class="features22">
          <article v-for="[icon, name, detail] in features" :key="name">
            <component :is="icon" />
            <h3>{{ name }}</h3>
            <p>{{ detail }}</p>
          </article>
        </div>
      </section>
      <section id="section2">
        <h2>{{ l('一笔订单如何流转', 'Follow an order') }}</h2>
        <div class="flow22">
          <div>
            <button
              v-for="([, name, detail], i) in steps"
              :key="i"
              :aria-pressed="step === i"
              @click="step = i"
            >
              0{{ i + 1 }}　{{ name }}<span v-if="step === i">{{ detail }}</span>
            </button>
          </div>
          <button class="preview22" @click="open(steps[step][0])">
            <img
              loading="lazy"
              :src="src(steps[step][0])"
              :srcset="candidates(steps[step][0])"
              sizes="(max-width: 640px) 94vw, 1120px"
              :alt="steps[step][1]"
            /><ZoomIn />
          </button>
        </div>
      </section>
      <section id="section3">
        <h2>{{ l('技术实现', 'Engineering') }}</h2>
        <p>
          {{
            l(
              '使用 Vue 3 与 TypeScript 构建，支持按角色展示菜单、个性化表格、Excel 导入导出和 PDF 打印。业务数据在浏览器内校验与持久化，核心流程经过自动化测试。',
              'Built with Vue 3 and TypeScript, with role-based navigation, configurable tables, Excel import and export, and PDF printing. Local data validation and persistence are covered by automated workflow tests.',
            )
          }}
        </p>
        <div class="stack22">
          <span
            v-for="t in [
              'Vue 3',
              'TypeScript',
              'Vite',
              'Pinia',
              'Element Plus',
              'ECharts',
              'Vue I18n',
              'Axios',
              'Vitest',
              'Playwright',
            ]"
            :key="t"
            >{{ t }}</span
          >
        </div>
      </section>
      <section class="service22">
        <h2>{{ l('需要定制自己的管理系统？', 'Need a custom admin workspace?') }}</h2>
        <p>
          {{
            l(
              '我是 Chris，提供 Vue 2 / Vue 3 后台前端开发、现有系统扩展与界面重构、API 对接、复杂表格与表单、Excel、数据看板和多角色权限界面开发。',
              'I’m Chris. I build and extend Vue 2 and Vue 3 admin interfaces, connect APIs and design complex forms, configurable tables, Excel workflows, dashboards and role-based navigation.',
            )
          }}
        </p>
        <div class="cta22">
          <a class="action22" :href="contact" target="_blank" rel="noopener"
            >{{ l('联系开发者', 'Contact Chris') }} ↗</a
          ><button @click="enter">
            {{ sandbox ? l('立即体验系统', 'Try Nova ERP') : l('登录', 'Sign in') }}</button
          ><a :href="repo">GitHub ↗</a>
        </div>
      </section>
      <footer>
        Nova ERP v{{ version }}　·　{{
          l(
            '个人前端作品，使用虚构数据与本地模拟权限，无服务端认证。请勿录入敏感信息。',
            'Independent front-end project with fictional records and simulated permissions. No server authentication. Avoid sensitive data.',
          )
        }}
        <a v-if="site" :href="site">Nova ERP</a>
        <button @click="toggle">{{ l('English', '中文') }}</button>
      </footer>
    </div>
    <dialog ref="dialog" @close="zoom = undefined" @click.self="dialog?.close()">
      <button @click="dialog?.close()" :aria-label="l('关闭', 'Close')"><Close /></button
      ><img v-if="zoom !== undefined" :src="src(zoom, true)" :alt="gallery[zoom]" />
    </dialog>
  </div>
</template>
<style lang="scss" src="./showcase.scss"></style>

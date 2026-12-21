<script setup lang="ts">
import {queries} from '../services'
import { ref, computed, watch, onDeactivated } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useApp } from '../store'
import { T, L } from '../locales'
import { date, money, actions, type Page } from '../domain/model'
import { total } from './flow'
import { hierarchy } from './hierarchy'
import { sections } from './sections'
import { values } from './grid'
import type { Book, RecordRow } from './schema'
import Ledger from './Ledger.vue'
import BusinessDialog from '../components/BusinessDialog.vue'
const props = defineProps<{ page: Book }>()
const b = props.page,
  s = useApp(),
  route = useRoute()
const vendor = b === 'suppliers',
  tree = b === 'departments' || b === 'categories',
  news = b === 'bulletins',
  nav = b === 'navigation',
  dict = b === 'dictionary'
function group(id: string) {
  return sections.findIndex((g) => g[2].split(' ').includes(id))
}
function section(id: string) {
  const x = sections[group(id)]
  return x && x[0] ? L(x[0], x[1]) : L('工作台', 'Workspace')
}
const v = computed(() => s.db.v2!),
  rows = computed(() => vendor?queries.suppliers(s.db):v.value.books[b]),
  detail = ref(''),
  open = ref(false),
  entry = ref<RecordRow>(),
  type = ref(''),
  initial = ref('')
const get = (id: string) => rows.value.find((x) => x.id === id)!
const selected = computed(() => get(detail.value))
const related = computed(() =>
  v.value.docs.filter(
    (d) => d.vendor === detail.value && d.kind === 'purchase' && s.can('purchase'),
  ),
)
const defaults = ['origin', 'level', 'via', 'carrier', 'kind']
const custom = computed(() => s.db.v2!.books.dictionary.filter((r) => r.parent === 'type'))
const types = computed(() => [...defaults, ...custom.value.map((x) => x.id), 'type'])
const names = computed(() => [
  ...values(
    '客户来源|客户及供应商等级|联系方式|物流公司|业务类型',
    'Lead source|Tier|Contact method|Carrier|Business type',
  ),
  ...custom.value.map((x) => x.name),
  L('自定义字典类型', 'Custom type'),
])
const sorted = computed(() => {
  const source = rows.value
    .filter(
      (x) => (!news || s.can(b + '.edit') || x.active) && (!type.value || x.parent === type.value),
    )
    .sort((a, b) => (a.sort || 0) - (b.sort || 0))
  if (nav) source.sort((a, b) => group(a.id) - group(b.id))
  const result = tree ? hierarchy(source) : source.map((x) => ({ x, depth: 0 }))
  return result.map(({ x, depth }) => ({
    id: x.id,
    cells: [
      x.code,
      '　'.repeat(depth) +
        (depth ? '↳ ' : '') +
        (nav ? (s.lang === 'zh' ? x.name : x.en) || T(x.id) : x.name),
      ...(dict ? [names.value[types.value.indexOf(x.parent!)]] : []),
      ...(tree || nav || b === 'jobs' ? [x.sort || 0] : []),
      ...(b === 'categories' ? [s.db.products.filter((p) => p.group === x.id).length] : []),
      ...(vendor || b === 'warehouses' || b === 'departments' ? [x.contact || '—'] : []),
      ...(vendor ? [x.level || '—', x.phone || '—'] : []),
      ...(news ? [date(x.created!)] : []),
      ...(nav
        ? [section(x.id), actions[x.id as Page].map((a) => x.id + '.' + a).join(', ') || '—']
        : []),
      ...(b === 'specs' ? [x.note || '—'] : []),
      x.active
        ? news
          ? L('已发布', 'Published')
          : L('启用', 'Active')
        : news
          ? T('draft')
          : L('停用', 'Disabled'),
    ],
  }))
})
const labels = computed(() => [
  ...values('编码|名称', 'Code|Name'),
  ...(dict ? [L('字典类型', 'Type')] : []),
  ...(tree || nav || b === 'jobs' ? [L('排序', 'Order')] : []),
  ...(b === 'categories' ? [L('商品数', 'Products')] : []),
  ...(vendor || b === 'warehouses' || b === 'departments' ? [L('负责人', 'Contact')] : []),
  ...(vendor ? values('等级|电话', 'Tier|Phone') : []),
  ...(news ? [L('发布时间', 'Published')] : []),
  ...(nav ? [L('上级菜单', 'Group'), L('权限标识', 'Permission keys')] : []),
  ...(b === 'specs' ? [L('规格值', 'Options')] : []),
  L('状态', 'Status'),
])
function edit(id = '', parent = '') {
  entry.value = id
    ? { ...get(id) }
    : {
        id: '',
        name: '',
        active: !news,
        code: '',
        parent: dict ? type.value || 'origin' : parent,
        sort: 0,
      }
  open.value = true
}
async function save() {
  if (entry.value && (await s.run(b + (entry.value.id ? '.edit' : '.create'), entry.value)))
    open.value = false
}
async function remove(id: string) {
  if (
    await ElMessageBox.confirm(get(id).name + ' ?', T('delete')).then(
      () => true,
      () => false,
    )
  )
    await s.run(b + '.delete', get(id))
}
function view(id: string) {
  detail.value = id
  const msg = v.value.messages.find((m) => m.source === id && !m.read)
  if (news && msg && s.can('inbox.read')) s.run('inbox.read', msg.id)
}
function init() {
  if (route.name !== b) return
  initial.value = String(route.query.q || '')
  if (route.query.id && sorted.value.some((x) => x.id === route.query.id))
    view(String(route.query.id))
}
init()
watch(() => route.fullPath, init)
onDeactivated(() => {
  open.value = false
  detail.value = ''
})
</script>
<template>
  <div class="title">
    <h1>{{ T(b) }}</h1>
    <el-button v-if="s.can(b + '.create') && !nav" type="primary" @click="edit()"
      >＋ {{ L('新增', 'New') }}</el-button
    >
  </div>
  <div v-if="nav" class="panel vbar">
    <details v-for="(g, i) in sections" :key="i">
      <summary style="cursor: pointer">{{ g[0] ? L(g[0], g[1]) : T('home') }}</summary>
      <details v-for="key in g[2].split(' ')" :key="key" style="margin-inline-start: 14px">
        <summary style="cursor: pointer">{{ T(key) }} · {{ key }}</summary>
        <button class="vbtn" @click="view(key)">{{ L('查看配置', 'View configuration') }}</button>
        <div v-for="op in actions[key as Page]" :key="op">{{ T(op) }} · {{ key }}.{{ op }}</div>
      </details>
    </details>
  </div>
  <Ledger
    :initial="initial"
    :name="b"
    :rows="sorted"
    :labels="labels"
    :width="tree ? 290 : 210"
    @reset="type = ''"
  >
    <template #filters
      ><select v-if="dict" v-model="type">
        <option value="">{{ L('全部', 'All') }}</option>
        <option v-for="(t, i) in types" :key="t" :value="t">{{ names[i] }}</option>
      </select></template
    >
    <template #cell="{ k, value }">
      <span v-if="b === 'brands' && k === 'field1'" class="brand-mark" aria-hidden="true">{{
        String(value).slice(0, 1)
      }}</span>
      {{ value }}
    </template>
    <template #default="{ id }"
      ><button class="vbtn" @click="view(id)">{{ L('详情', 'Details') }}</button
      ><button class="vbtn" v-if="tree && s.can(b + '.create')" @click="edit('', id)">
        ＋ {{ L('下级', 'Child') }}</button
      ><button class="vbtn" v-if="s.can(b + '.edit')" @click="edit(id)">{{ T('edit') }}</button
      ><button v-if="!nav && s.can(b + '.delete')" class="vbtn" @click="remove(id)">
        {{ T('delete') }}
      </button></template
    ></Ledger
  >
  <BusinessDialog v-model="open" :title="T(b)" :draft="entry" @save="save">
    <template v-if="entry"
      ><label
        >{{ L('编码', 'Code')
        }}<input name="code" v-model.trim="entry.code" :disabled="nav" /></label
      ><label>{{ L('名称', 'Name') }}<input name="name" v-model.trim="entry.name" /></label>
      <template v-if="nav"
        ><label>English<input v-model="entry.en" /></label
        ><label
          >{{ L('图标', 'Icon')
          }}<select v-model="entry.icon">
            <option value="">—</option>
            <option
              v-for="i in ['Grid', 'Box', 'Goods', 'Document', 'Setting', 'User', 'Lock']"
              :key="i"
            >
              {{ i }}
            </option>
          </select></label
        ></template
      >
      <label v-if="tree"
        >{{ L('上级', 'Parent')
        }}<select v-model="entry.parent">
          <option value="">—</option>
          <option
            v-for="x in rows.filter((x) => x.id !== entry?.id && x.active)"
            :key="x.id"
            :value="x.id"
          >
            {{ x.name }}
          </option>
        </select></label
      >
      <label v-if="dict"
        >{{ L('字典类型', 'Type')
        }}<select v-model="entry.parent">
          <option v-for="(t, i) in types" :key="t" :value="t">{{ names[i] }}</option>
        </select></label
      >
      <label v-if="tree || b === 'jobs' || nav"
        >{{ L('排序', 'Order') }}<input type="number" v-model.number="entry.sort"
      /></label>
      <label v-if="vendor || b === 'departments' || b === 'warehouses'"
        >{{ L('负责人', 'Contact') }}<input v-model="entry.contact"
      /></label>
      <template v-if="vendor || b === 'warehouses'"
        ><label>{{ L('电话', 'Phone') }}<input v-model="entry.phone" /></label
        ><label>{{ L('地址', 'Address') }}<input v-model="entry.address" /></label
      ></template>
      <template v-if="vendor"
        ><label>Email<input v-model="entry.email" type="email" /></label
        ><label
          >{{ L('等级', 'Tier')
          }}<select v-model="entry.level">
            <option
              v-for="x in v.books.dictionary.filter((x) => x.parent === 'level' && x.active)"
              :key="x.id"
            >
              {{ x.name }}
            </option>
          </select></label
        ></template
      >
      <label
        >{{ news ? L('发布状态', 'Publication') : L('状态', 'Status')
        }}<select v-model="entry.active">
          <option :value="true">{{ news ? L('发布', 'Publish') : L('启用', 'Active') }}</option>
          <option :value="false">
            {{ news ? L('草稿 / 撤回', 'Draft / Withdraw') : L('停用', 'Inactive') }}
          </option>
        </select></label
      >
      <label
        >{{
          b === 'specs'
            ? L('规格值（逗号分隔）', 'Comma-separated values')
            : news
              ? L('公告正文', 'Body')
              : L('备注', 'Notes')
        }}<textarea v-model="entry.note" rows="4" /></label
    ></template>
  </BusinessDialog>
  <el-drawer
    v-if="selected"
    :model-value="true"
    @close="detail = ''"
    :title="selected.name || T(selected.id)"
    size="min(650px,100vw)"
  >
    <div class="vdoc">
      <div v-if="nav">
        <h2>{{ section(detail) }} / {{ T(detail) }}</h2>
        <div class="vline" v-for="a in actions[detail as Page]" :key="a">
          ↳ {{ T(a) }}<small>{{ detail }}.{{ a }}</small>
        </div>
      </div>
      <div v-for="(h, i) in labels" class="vline" :key="h">
        {{ h }}<b>{{ sorted.find((x) => x.id === detail)?.cells[i] }}</b>
      </div>
      <p>{{ selected.email }}　{{ selected.address }}　{{ selected.phone }}</p>
      <p>{{ selected.note }}</p>
      <template v-if="vendor && s.can('purchase')"
        ><h2>
          {{ L('有效采购合计', 'Approved orders') }} ·
          {{
            money(
              related
                .filter((d) => d.approval === 'approved' && d.state !== 'cancelled')
                .reduce((n, d) => n + total(d.lines), 0),
            )
          }}
        </h2>
        <p v-if="related.length">
          {{ L('最近采购单', 'Latest order') }} ·
          {{ date(Math.max(...related.map((d) => d.created))) }}
        </p>
        <router-link v-for="d in related" :key="d.id" :to="'/purchase?id=' + d.id" class="vline"
          >{{ d.id }}　{{ date(d.created) }}<b>{{ money(total(d.lines)) }}</b></router-link
        ></template
      >
    </div>
  </el-drawer>
</template>

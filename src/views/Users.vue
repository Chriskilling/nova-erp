<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessageBox } from 'element-plus'
import { hierarchy } from '../v2/hierarchy'
import { menus, date } from '../domain/model'
import DataTable from '../components/DataTable.vue'
import { useApp } from '../store'
import { L, T } from '../locales'
import type { User } from '../domain/model'
import PB from '../components/PermissionButton.vue'
import BusinessDialog from '../components/BusinessDialog.vue'
const s = useApp(),
  visible = ref(false),
  user = ref<User>()
const name = (id: string) =>
  ['admin', 'sales', 'warehouse', 'buyer', 'chief', 'observer'].includes(id)
    ? T(id)
    : s.db.roles.find((r) => r.id === id)?.name
const dept = ref(''),
  selected = ref<string[]>([])
const q = ref(''),
  role = ref(''),
  status = ref(''),
  page = ref(1),
  size = ref(10)
const departments = computed(() => hierarchy(s.db.v2!.books.departments))
const branch = computed(
  () =>
    new Set([
      dept.value,
      ...hierarchy(s.db.v2!.books.departments, dept.value).map(({ x }) => x.id),
    ]),
)
const filtered = computed(() =>
  s.db.users.filter(
    (u) =>
      (!dept.value || branch.value.has(u.dept || '')) &&
      (u.name + ' ' + (u.username || '')).toLowerCase().includes(q.value.trim().toLowerCase()) &&
      (!role.value || role.value === u.roleId) &&
      (!status.value || status.value === (u.active ? 'active' : 'off')),
  ),
)
const rows = computed(() =>
  filtered.value.slice((page.value - 1) * size.value, page.value * size.value),
)
watch([q, role, status, dept], () => {
  page.value = 1
  selected.value = []
})
watch(filtered, (v) => (page.value = Math.min(page.value, Math.ceil(v.length / size.value) || 1)))
function reset() {
  dept.value = q.value = role.value = status.value = ''
  page.value = 1
}
const summary = computed(() => [
  [L('用户总数', 'Total users'), s.db.users.length],
  [L('已启用', 'Enabled'), s.db.users.filter((u) => u.active).length],
  [L('已禁用', 'Disabled'), s.db.users.filter((u) => !u.active).length],
  [L('角色总数', 'Roles'), s.db.roles.length],
])
const latest = computed(() => {
  const times = new Map<string, number>()
  const track = (e: { actor: string; time: number }) =>
    times.set(e.actor, Math.max(times.get(e.actor) ?? 0, e.time))
  if (s.can('logs')) s.db.logs.forEach(track)
  if (s.can('orders')) s.db.orders.forEach((o) => o.events.forEach(track))
  return times
})
function count(id: string) {
  return id === 'admin'
    ? menus.length
    : menus.filter((p) => s.db.roles.find((r) => r.id === id)?.permissions.includes(p)).length
}
async function persist(u: User) {
  if (u.id && !u.active && s.db.users.find((v) => v.id === u.id)?.active) {
    const ok = await ElMessageBox.confirm(
      L('禁用后该用户将无法切换登录。', 'This user will no longer be available for sign-in.'),
      L('禁用用户', 'Disable user') + ' · ' + u.name,
      { type: 'warning' },
    ).then(
      () => true,
      () => false,
    )
    if (!ok) return false
  }
  return s.run(u.id ? 'users.edit' : 'users.create', u)
}
function open(u?: User) {
  user.value = u
    ? { ...u }
    : {
        name: '',
        active: true,
        id: '',
        roleId: 'sales',
        avatar: 1,
        dept: 'departments1',
        job: 'jobs1',
      }
  visible.value = true
}
async function save() {
  if (user.value && (await persist(user.value))) {
    visible.value = false
    if (!user.value.id) {
      reset()
      page.value = Math.ceil(s.db.users.length / size.value)
    }
  }
}
async function batch() {
  if (
    !(await ElMessageBox.confirm(
      L('逐一反转选中用户的启用状态？', 'Toggle status for selected users?'),
    ).then(
      () => true,
      () => false,
    ))
  )
    return
  if (await s.run('users.edit', selected.value)) selected.value = []
}
async function download() {
  const { exportRows } = await import('../v2/grid')
  await exportRows(
    s,
    'users',
    ['ID', L('姓名', 'Name'), T('roles'), T('departments')],
    filtered.value.map((u) => ({
      id: u.id,
      cells: [
        u.username || u.id,
        u.name,
        name(u.roleId) || '',
        s.db.v2!.books.departments.find((x) => x.id === u.dept)?.name || '',
      ],
    })),
  )
}
</script>
<template>
  <div class="title">
    <h1>{{ T('users') }}</h1>
    <div>
      <PB code="users.export" @click="download">{{ T('export') }}</PB><PB
        code="users.edit"
        v-if="selected.length"
        @click="batch"
        >{{ L('批量切换状态', 'Toggle selected') }}</PB
      >
    </div>
    <PB code="users.create" type="primary" @click="open()">+ {{ L('新增用户', 'New user') }}</PB>
  </div>
  <section class="panel users-panel">
    <div class="user-summary">
      <div v-for="[label, value] in summary" :key="label">
        <small>{{ label }}</small><b>{{ value }}</b>
      </div>
    </div>
  </section>
  <div class="orgV">
    <section class="panel">
      <button class="hit" :class="{ chosen: !dept }" @click="dept = ''">
        {{ L('所有部门', 'All teams') }}</button><button
        v-for="{ x, depth } in departments"
        :key="x.id"
        class="hit"
        :class="{ chosen: dept === x.id }"
        @click="dept = x.id"
      >
        {{ depth ? '　'.repeat(depth) + '↳ ' : '' }}{{ x.name }}
      </button>
    </section>
    <section class="panel users-panel" style="min-width: 0">
      <h2>{{ L('演示用户 · 仅前端模拟权限', 'Demo users · Simulated permissions only') }}</h2>
      <div class="filters">
        <el-input clearable v-model="q" :placeholder="L('搜索用户姓名', 'Search by name')" />
        <select v-model="role" aria-label="role">
          <option value="">{{ L('全部角色', 'All roles') }}</option>
          <option v-for="r in s.db.roles" :key="r.id" :value="r.id">{{ name(r.id) }}</option>
        </select>
        <select v-model="status" aria-label="status">
          <option value="">{{ L('全部状态', 'All statuses') }}</option>
          <option value="active">{{ L('启用', 'Active') }}</option>
          <option value="off">{{ L('禁用', 'Disabled') }}</option>
        </select>
        <el-button @click="reset">{{ L('重置', 'Clear') }}</el-button>
      </div>
      <DataTable :total="filtered.length" v-model:page="page" v-model:size="size" @reset="reset">
        <template #head>
          <th
            v-for="h in L(
              '用户,部门 / 岗位,联系方式,创建 / 最近登录,角色,可用菜单,最近订单或库存操作,状态,操作',
              'User,Team / Position,Contact,Created / Login,Role,Menus,Last order or stock action,Status,Actions',
            ).split(',')"
            :key="h"
          >
            {{ h }}
          </th>
        </template>
        <tr v-for="u in rows" :key="u.id">
          <td>
            <div class="cell">
              <input
                type="checkbox"
                v-if="s.can('users.edit') && u.id !== 'admin' && u.id !== s.actor"
                v-model="selected"
                :value="u.id"
              /><b :class="'avatar a' + u.avatar">{{ u.name.slice(0, 1) }}</b
              ><span
                >{{ u.name }}<small>{{ u.username || u.id }}</small></span
              >
            </div>
          </td>
          <td>
            {{ s.db.v2!.books.departments.find((x) => x.id === u.dept)?.name
            }}<small>{{ s.db.v2!.books.jobs.find((x) => x.id === u.job)?.name }}</small>
          </td>
          <td>{{ u.phone || '—' }}</td>
          <td>
            {{ u.created ? date(u.created) : '—' }}<small>{{ u.last ? date(u.last) : '—' }}</small>
          </td>
          <td>
            <span class="pill shipped">{{ name(u.roleId) }}</span>
          </td>
          <td>{{ count(u.roleId) }} / {{ menus.length }}</td>
          <td>{{ latest.has(u.id) ? date(latest.get(u.id)!) : '—' }}</td>
          <td>
            <span class="pill" :class="{ done: u.active }">{{
              u.active ? L('启用', 'Active') : L('禁用', 'Disabled')
            }}</span>
          </td>
          <td>
            <span v-if="u.id === s.actor || u.id === 'admin'">{{
              u.id === s.actor ? L('当前身份', 'Current user') : L('受保护', 'Protected')
            }}</span><PB v-else code="users.edit" link type="primary" @click="open(u)">{{
              T('edit')
            }}</PB
            ><PB
              v-if="u.id !== s.actor && u.id !== 'admin'"
              code="users.edit"
              link
              type="primary"
              @click="persist({ ...u, active: !u.active })"
              >{{ u.active ? L('禁用', 'Disable') : L('启用', 'Enable') }}</PB
            >
          </td>
        </tr>
      </DataTable>
    </section>
  </div>
  <BusinessDialog
    v-model="visible"
    :draft="user"
    :disabled="!user?.name.trim()"
    :title="T('users')"
    @save="save"
    ><template v-if="user"
      ><label
        >{{ L('昵称', 'Name') }}<input v-model.trim="user.name" name="name" maxlength="24" /></label
      ><label
        >{{ L('角色', 'Role')
        }}<select name="role" v-model="user.roleId">
          <option v-for="r in s.db.roles" :key="r.id" :value="r.id">{{ name(r.id) }}</option>
        </select></label
      ><label>{{ L('用户名', 'Username') }}<input v-model.trim="user.username" /></label
      ><label>{{ L('演示电话', 'Demo phone') }}<input v-model="user.phone" /></label>
      <label
        >{{ T('departments')
        }}<select v-model="user.dept">
          <option
            v-for="x in s.db.v2!.books.departments.filter((x) => x.active)"
            :key="x.id"
            :value="x.id"
          >
            {{ x.name }}
          </option>
        </select></label
      >
      <label
        >{{ T('jobs')
        }}<select v-model="user.job">
          <option
            v-for="x in s.db.v2!.books.jobs.filter((x) => x.active)"
            :key="x.id"
            :value="x.id"
          >
            {{ x.name }}
          </option>
        </select></label
      >
      <el-switch v-model="user.active" :active-text="L('启用', 'Active')" /></template
  ></BusinessDialog>
</template>

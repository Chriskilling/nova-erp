<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessageBox } from 'element-plus'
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
  ['admin', 'sales', 'warehouse'].includes(id) ? T(id) : s.db.roles.find((r) => r.id === id)?.name
const q = ref(''),
  role = ref(''),
  status = ref(''),
  page = ref(1),
  size = ref(10)
const filtered = computed(() =>
  s.db.users.filter(
    (u) =>
      u.name.toLowerCase().includes(q.value.trim().toLowerCase()) &&
      (!role.value || role.value === u.roleId) &&
      (!status.value || status.value === (u.active ? 'active' : 'off')),
  ),
)
const rows = computed(() => filtered.value.slice((page.value - 1) * size.value, page.value * size.value))
watch([q, role, status], () => (page.value = 1))
watch(filtered, (v) => (page.value = Math.min(page.value, Math.ceil(v.length / size.value) || 1)))
function reset() {
  q.value = role.value = status.value = ''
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
  user.value = u ? { ...u } : { name: '', active: true, id: '', roleId: 'sales', avatar: 1 }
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
</script>
<template>
  <div class="title">
    <h1>{{ T('users') }}</h1>
    <PB code="users.create" type="primary" @click="open()">+ {{ L('新增用户', 'New user') }}</PB>
  </div>
  <section class="panel users-panel">
    <div class="user-summary">
      <div v-for="[label, value] in summary" :key="label">
        <small>{{ label }}</small
        ><b>{{ value }}</b>
      </div>
    </div>
  </section>
  <section class="panel users-panel">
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
            '用户,角色,可用菜单,最近订单或库存操作,状态,操作',
            'User,Role,Menus,Last order or stock action,Status,Actions',
          ).split(',')"
          :key="h"
        >
          {{ h }}
        </th>
      </template>
      <tr v-for="u in rows" :key="u.id">
        <td>
          <div class="cell">
            <b :class="'avatar a' + u.avatar">{{ u.name.slice(0, 1) }}</b>{{ u.name }}
          </div>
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
          }}</span><PB v-else code="users.edit" link type="primary" @click="open(u)">{{ T('edit') }}</PB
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
  <BusinessDialog
    v-model="visible"
    :draft="user"
    :disabled="!user?.name.trim()"
    :title="T('users')"
    @save="save"
    ><template v-if="user"
      ><label>{{ L('昵称', 'Name') }}<input v-model.trim="user.name" name="name" maxlength="24" /></label
      ><label
        >{{ L('角色', 'Role')
        }}<select name="role" v-model="user.roleId">
          <option v-for="r in s.db.roles" :key="r.id" :value="r.id">{{ name(r.id) }}</option>
        </select></label
      ><el-switch v-model="user.active" :active-text="L('启用', 'Active')" /></template
  ></BusinessDialog>
</template>

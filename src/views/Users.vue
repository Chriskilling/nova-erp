<script setup lang="ts">
import { ref } from 'vue'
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
function open(u?: User) {
  user.value = u ? { ...u } : { name: '', active: true, id: '', roleId: 'sales', avatar: 1 }
  visible.value = true
}
async function save() {
  if (await s.run(user.value?.id ? 'users.edit' : 'users.create', user.value)) visible.value = false
}
</script>
<template>
  <div class="title">
    <h1>{{ T('users') }}</h1>
    <PB code="users.create" type="primary" @click="open()">+ {{ L('新增用户', 'New user') }}</PB>
  </div>
  <section class="panel">
    <h2>{{ L('演示用户 · 仅前端模拟权限', 'Demo users · Simulated permissions only') }}</h2>
    <div class="scroll">
      <table class="data">
        <thead>
          <tr>
            <th v-for="h in L('用户,角色,状态,操作', 'User,Role,Status,Actions').split(',')" :key="h">
              {{ h }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in s.db.users" :key="u.id">
            <td>
              <div class="cell">
                <b :class="'avatar a' + u.avatar">{{ u.name.slice(0, 1) }}</b
                >{{ u.name }}
              </div>
            </td>
            <td>{{ name(u.roleId) }}</td>
            <td>
              <span class="pill" :class="{ done: u.active }">{{
                u.active ? L('启用', 'Active') : L('禁用', 'Disabled')
              }}</span>
            </td>
            <td>
              <span v-if="u.id === s.actor || u.id === 'admin'">{{ L('受保护', 'Protected') }}</span
              ><PB v-else code="users.edit" link type="primary" @click="open(u)">{{ T('edit') }}</PB
              ><PB
                v-if="u.id !== s.actor && u.id !== 'admin'"
                code="users.edit"
                link
                type="primary"
                @click="s.run('users.edit', { ...u, active: !u.active })"
                >{{ u.active ? L('禁用', 'Disable') : L('启用', 'Enable') }}</PB
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
  <BusinessDialog v-model="visible" :title="T('users')" @save="save"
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

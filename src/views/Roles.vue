<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useApp } from '../store'
import { L, T } from '../locales'
import { menus, actions, type Role, type Page } from '../domain/model'
import PB from '../components/PermissionButton.vue'
const s = useApp()
const display = (r: Role) => (['admin', 'sales', 'warehouse'].includes(r.id) ? T(r.id) : r.name)
function copy(r: Role) {
  return { ...r, permissions: [...r.permissions] }
}
const active = ref(copy(s.db.roles.find((r) => r.id === 'sales') ?? s.db.roles[0]))
const locked = computed(
  () => active.value.id === 'admin' || !s.can(active.value.id ? 'roles.edit' : 'roles.create'),
)
const dirty = computed(
  () =>
    JSON.stringify(active.value) !== JSON.stringify(s.db.roles.find((r) => r.id === active.value.id)),
)
function ask() {
  return !dirty.value || window.confirm(L('放弃未保存的修改？', 'Discard unsaved changes?'))
}
onBeforeRouteLeave(ask)
function before(e: BeforeUnloadEvent) {
  if (dirty.value) e.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', before))
onUnmounted(() => window.removeEventListener('beforeunload', before))
function choose(r?: Role) {
  if (ask()) active.value = r ? copy(r) : { name: '', id: '', permissions: ['settings'] }
}
function has(k: string) {
  return active.value.id === 'admin' || active.value.permissions.includes(k)
}
function toggle(p: Page, a?: string) {
  const k = a ? p + '.' + a : p
  const perms = new Set(active.value.permissions)
  if (!perms.has(k)) {
    perms.add(p)
    perms.add(k)
  } else {
    perms.delete(k)
    if (!a) for (const act of actions[p]) perms.delete(p + '.' + act)
  }
  active.value.permissions = [...perms]
}
async function save() {
  if (await s.run(active.value.id ? 'roles.edit' : 'roles.create', active.value)) {
    active.value = copy(s.db.roles.find((r) => r.id === active.value.id) ?? s.db.roles.at(-1)!)
  }
}
async function remove() {
  if (
    (await ElMessageBox.confirm(active.value.name + ' ?', T('delete'), { type: 'warning' }).then(
      () => true,
      () => false,
    )) &&
    (await s.run('roles.delete', active.value))
  )
    active.value = copy(s.db.roles[0])
}
</script>
<template>
  <div class="title">
    <h1>{{ T('roles') }}</h1>
    <PB code="roles.create" type="primary" @click="choose()">+ {{ L('新增角色', 'New role') }}</PB>
  </div>
  <div class="roles">
    <section class="panel">
      <h2>
        {{ L('角色列表', 'Roles') }} <small>{{ s.db.roles.length }}</small>
      </h2>
      <button
        v-for="r in s.db.roles"
        :key="r.id"
        class="hit pref"
        :class="{ active: r.id === active.id }"
        @click="choose(r)"
      >
        {{ display(r) }}
        <small
          >{{ s.db.users.filter((u) => u.roleId === r.id).length }}
          {{
            L('人', s.db.users.filter((u) => u.roleId === r.id).length === 1 ? 'user' : 'users')
          }}</small
        >
      </button>
    </section>
    <section class="panel">
      <h2>
        {{ L('菜单与操作权限', 'Menu & action permissions')
        }}<small>{{
          L('仅前端演示，不提供安全控制', 'Front-end demo only. No security enforcement.')
        }}</small>
      </h2>
      <div class="fields" v-if="!['admin', 'sales', 'warehouse'].includes(active.id)">
        <label
          >{{ L('角色名称', 'Role name')
          }}<input name="roleName" maxlength="24" v-model.trim="active.name" :disabled="locked"
        /></label>
      </div>
      <div class="tree" v-for="p in menus" :key="p">
        <label
          ><input
            type="checkbox"
            :checked="has(p)"
            :disabled="locked || p === 'settings'"
            @change="toggle(p)"
          />{{ T(p) }}</label
        >
        <div>
          <label v-for="a in actions[p]" :key="a"
            ><input
              type="checkbox"
              :checked="has(p + '.' + a)"
              :disabled="locked || p === 'settings'"
              @change="toggle(p, a)"
            />{{ T(a) }}</label
          >
        </div>
      </div>
      <div class="pref">
        <small>{{ display(active) }} {{ dirty ? ' · ' + L('未保存', 'Unsaved') : '' }}</small>
        <div>
          <PB
            v-if="active.id && !['admin', 'sales', 'warehouse'].includes(active.id)"
            code="roles.delete"
            type="danger"
            plain
            @click="remove"
            >{{ T('delete') }}</PB
          ><el-button v-if="!locked" type="primary" :disabled="!dirty" :loading="s.busy" @click="save">{{
            L('保存权限', 'Save permissions')
          }}</el-button>
        </div>
      </div>
    </section>
  </div>
</template>
<style lang="scss">
.roles {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  .active {
    color: var(--accent);
    background: var(--tint);
  }
}
.tree {
  display: grid;
  grid-template-columns: 30% 1fr;
  align-items: center;
  border-top: 1px solid var(--line);
  min-height: 60px;
  > label {
    font-weight: 600;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
    border-left: 2px solid var(--line);
    padding-left: 22px;
    color: var(--sub);
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
  }
  input {
    accent-color: var(--accent);
    width: 16px;
    height: 16px;
  }
}
@media (max-width: 1023px) {
  .roles {
    grid-template-columns: 100%;
  }
  .tree div {
    gap: 8px;
    padding-left: 8px;
  }
}
</style>

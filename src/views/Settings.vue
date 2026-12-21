<script setup lang="ts">
import DataManagement from '../components/DataManagement.vue'
import { date } from '../domain/model'
import { actionLabel } from '../v2/grid'
import { useUnsaved } from '../unsaved'
import { computed, ref, onDeactivated } from 'vue'
import { useApp } from '../store'
import { L, T } from '../locales'
import PB from '../components/PermissionButton.vue'
const s = useApp(),
  user = ref({ ...s.user! })
const changed = computed(
  () => user.value.avatar !== s.user?.avatar || user.value.name !== s.user?.name,
)
useUnsaved(() => changed.value)
onDeactivated(() => (user.value = { ...s.user! }))
</script>
<template>
  <div class="title">
    <h1>{{ T('settings') }}</h1>
  </div>
  <div class="stack">
    <section class="panel">
      <h2>{{ L('个人资料', 'Profile') }}</h2>
      <p>
        {{ s.db.v2?.books.departments.find((x) => x.id === user.dept)?.name }} ·
        {{ s.db.v2?.books.jobs.find((x) => x.id === user.job)?.name }} ·
        {{ T(user.roleId) === user.roleId ? s.role?.name : T(user.roleId) }}　{{
          L('上次登录', 'Last login')
        }}
        {{ user.last ? date(user.last) : '—' }}
      </p>
      <details>
        <summary>{{ L('我的活动', 'My activity') }}</summary>
        <div
          class="vline"
          v-for="x in s.db.v2?.audit.filter((x) => x.actor === user.id).slice(0, 12)"
          :key="x.id"
        >
          {{ actionLabel(x.action) }} {{ date(x.time) }}
        </div>
      </details>
      <form class="fields" @submit.prevent="s.actions.profile(user)">
        <label
          >{{ L('用户昵称', 'Display name')
          }}<input v-model.trim="user.name" maxlength="24" required name="nickname"
        /></label>
        <div>
          {{ L('选择头像', 'Choose avatar') }}
          <div class="wide">
            <button
              v-for="i in [0, 1, 2]"
              :key="i"
              type="button"
              :class="{ chosen: i === user.avatar }"
              @click="user.avatar = i"
            >
              <b :class="'avatar a' + i">{{ user.name.slice(0, 1) }}</b>
            </button>
          </div>
        </div>
        <div>
          <el-button
            type="primary"
            :loading="s.busy"
            native-type="submit"
            :disabled="!changed || !user.name"
            >{{ L('保存资料', 'Save profile') }}</el-button
          >
        </div>
      </form>
    </section>
    <section class="panel">
      <h2>{{ L('外观与语言', 'Appearance & language') }}</h2>
      <div class="pref">{{ L('深色模式', 'Dark theme') }}<el-switch v-model="s.dark" /></div>
      <div class="pref">
        {{ L('品牌色', 'Accent')
        }}<el-radio-group v-model="s.brand"
          ><el-radio-button
            v-for="(name, i) in L('科技蓝,青绿,紫罗兰', 'Blue,Teal,Violet').split(',')"
            :key="i"
            :value="i"
            >{{ name }}</el-radio-button
          ></el-radio-group
        >
      </div>
      <div class="pref">
        {{ L('语言', 'Language')
        }}<el-radio-group v-model="s.lang"
          ><el-radio-button value="zh">简体中文</el-radio-button
          ><el-radio-button value="en">English</el-radio-button></el-radio-group
        >
      </div>
    </section>
    <DataManagement v-if="s.can('settings.reset')" />
    <section class="panel" v-if="s.can('settings.reset')">
      <h2>{{ T('reset') }}</h2>
      <div class="pref">
        {{
          L(
            '仅操作当前浏览器中的体验数据，覆盖后无法撤销。',
            'Local sandbox only. Overwrites changes permanently.',
          )
        }}<PB code="settings.reset" type="danger" plain @click="s.reset">{{ T('reset') }}</PB>
      </div>
    </section>
  </div>
</template>

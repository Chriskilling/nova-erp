<script setup lang="ts">
import { useUnsaved } from '../unsaved'
import { computed, ref } from 'vue'
import { useApp } from '../store'
import { L, T } from '../locales'
import PB from '../components/PermissionButton.vue'
const s = useApp(),
  user = ref({ ...s.user! })
const changed = computed(() => user.value.avatar !== s.user?.avatar || user.value.name !== s.user?.name)
useUnsaved(() => changed.value)
</script>
<template>
  <div class="title">
    <h1>{{ T('settings') }}</h1>
  </div>
  <div class="stack">
    <section class="panel">
      <h2>{{ L('个人资料', 'Profile') }}</h2>
      <form class="fields" @submit.prevent="s.run('settings', user)">
        <label
          >{{ L('演示昵称', 'Demo nickname')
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
    <section class="panel" v-if="s.can('settings.reset')">
      <h2>{{ T('reset') }}</h2>
      <div class="pref">
        {{
          L(
            '仅操作当前浏览器中的演示数据，覆盖后无法撤销。',
            'Local demo only. Overwrites changes permanently.',
          )
        }}<PB code="settings.reset" type="danger" plain @click="s.reset">{{ T('reset') }}</PB>
      </div>
    </section>
  </div>
</template>

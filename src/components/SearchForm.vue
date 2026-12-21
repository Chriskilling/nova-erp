<script setup lang="ts">
import {ref} from 'vue'
const expanded=ref(false)
import { L } from '../locales'
import { Search } from '@element-plus/icons-vue'
defineProps<{ placeholder: string }>()
const q = defineModel<string>({ required: true })
defineEmits(['reset', 'query'])
</script>
<template>
  <form class="filters collapsible" :class="{expanded}" @submit.prevent="$emit('query')">
    <el-input
      :prefix-icon="Search"
      :placeholder="placeholder"
      clearable
      v-model="q"
      @clear="$emit('query')"
    /><button class="mobile-filters vbtn" type="button" :aria-expanded="expanded" @click="expanded=!expanded">{{L('筛选','Filters')}} {{expanded?'−':'+'}}</button><slot />
    <div>
      <el-button native-type="submit" type="primary">{{ L('查询', 'Apply') }}</el-button
      ><el-button @click="$emit('reset')">{{ L('重置', 'Clear') }}</el-button>
    </div>
  </form>
</template>

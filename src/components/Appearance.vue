<script setup lang="ts">
import { Moon, Sunny } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { L } from '../locales'
const s = useApp()
</script>
<template>
  <button class="icon" :aria-label="L('切换主题', 'Theme')" @click="s.dark = !s.dark">
    <el-icon><component :is="s.dark ? Sunny : Moon" /></el-icon></button
  ><button class="icon lang" @click="s.lang = s.lang === 'zh' ? 'en' : 'zh'">
    {{ L('EN', '中文') }}
  </button>
</template>

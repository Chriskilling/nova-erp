<script setup lang="ts">
import { useApp } from '../store'
defineProps<{ code: string }>()
const s = useApp()
</script>
<template>
  <el-button v-if="s.can(code)" :disabled="s.busy"><slot /></el-button>
</template>

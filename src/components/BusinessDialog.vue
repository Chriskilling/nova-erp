<script setup lang="ts">
import { useApp } from '../store'
import { L } from '../locales'
const s = useApp()
defineProps<{ title: string; drawer?: boolean; disabled?: boolean }>()
const open = defineModel<boolean>()
defineEmits(['save'])
</script>
<template>
  <component
    :is="drawer ? 'el-drawer' : 'el-dialog'"
    v-model="open"
    :title="title"
    :close-on-click-modal="false"
    width="560"
    size="min(780px, 100vw)"
    destroy-on-close
    ><form class="fields" @submit.prevent="$emit('save')">
      <slot /><button hidden :disabled="disabled"></button>
    </form>
    <template #footer
      ><slot name="summary" /><el-button @click="open = false">{{ L('返回', 'Back') }}</el-button
      ><el-button type="primary" :loading="s.busy" :disabled="disabled" @click="$emit('save')">{{
        L('确认保存', 'Save')
      }}</el-button></template
    ></component
  >
</template>

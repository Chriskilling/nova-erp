<script setup lang="ts">
import { useUnsaved, confirmDiscard } from '../unsaved'
import { ref, watch } from 'vue'
import { useApp } from '../store'
import { L } from '../locales'
const s = useApp()
const props = defineProps<{ title: string; drawer?: boolean; disabled?: boolean; draft: unknown }>()
const open = defineModel<boolean>()
const emit = defineEmits(['save'])
const initial = ref('')
watch(
  open,
  (value) => {
    if (value) initial.value = JSON.stringify(props.draft)
  },
  { immediate: true },
)
useUnsaved(() => !!open.value && initial.value !== JSON.stringify(props.draft))
function focusFirst() {
  document
    .querySelector<HTMLElement>(
      '.el-overlay .fields input:not([disabled]),.el-overlay .fields select:not([disabled])',
    )
    ?.focus({ preventScroll: true })
}
function close() {
  if (!s.busy && confirmDiscard()) open.value = false
}
function save() {
  if (!props.disabled && !s.busy) emit('save')
}
</script>
<template>
  <component
    :is="drawer ? 'el-drawer' : 'el-dialog'"
    v-model="open"
    :title="title"
    :close-on-click-modal="false"
    :before-close="close"
    width="560"
    size="min(780px, 100vw)"
    @opened="focusFirst"
    destroy-on-close
    ><form class="fields" @submit.prevent="save">
      <slot /><button hidden :disabled="disabled"></button>
    </form>
    <template #footer
      ><slot name="summary" /><el-button @click="close" :disabled="s.busy">{{
        L('返回', 'Back')
      }}</el-button
      ><el-button type="primary" :loading="s.busy" :disabled="disabled" @click="save">{{
        L('确认保存', 'Save')
      }}</el-button></template
    ></component
  >
</template>

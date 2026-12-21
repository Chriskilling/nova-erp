<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import DataTable from '../components/DataTable.vue'
import { useApp } from '../store'
import { L, T } from '../locales'
import { snapshot } from '../api'
import { ElMessage } from 'element-plus'
import { exportRows, type Row } from './grid'
const s = useApp(),
  props = defineProps<{
    name: string
    labels: string[]
    rows: Row[]
    width?: number
    initial?: string
  }>()
const expanded = ref(false)
const segment = ref('')
const groups = computed(() =>
  props.name.endsWith('Report') || props.name === 'analysis'
    ? [...new Set(props.rows.map((x) => x.cells[0]))]
    : [],
)
const page = ref(1),
  size = ref(10),
  q = ref(props.initial || ''),
  busy = ref(false)
const filtered = computed(() =>
  props.rows.filter(
    (r) =>
      (!segment.value || !groups.value.includes(segment.value) || segment.value === r.cells[0]) &&
      r.cells.join(' ').toLowerCase().includes(q.value.trim().toLowerCase()),
  ),
)
watch(
  () => props.initial,
  (x) => (q.value = x || ''),
)
watch([q, segment], () => (page.value = 1))
watch(filtered, () => (page.value = 1))
const columns = computed(() =>
  props.labels.map((label, i) => ({
    key: 'field' + i,
    label,
    required: i === 0,
    min: i === 0 ? 172 : 114,
    value: (r: Row) => r.cells[i],
  })),
)
async function reload() {
  busy.value = true
  try {
    s.db = await snapshot()
    ElMessage.success(L('已刷新', 'Refreshed'))
  } catch {
    ElMessage.error(T('invalid'))
  } finally {
    busy.value = false
  }
}
const emit = defineEmits(['reset'])
function reset() {
  segment.value = q.value = ''
  page.value = 1
  emit('reset')
}
</script>
<template>
  <section class="panel">
    <div class="vbar">
      <input
        type="search"
        @keydown.enter.prevent="page = 1"
        :aria-label="L('搜索', 'Search')"
        v-model="q"
        :placeholder="L('搜索单号、名称等', 'Search records')"
      /><select v-if="groups.length" v-model="segment">
        <option value="">{{ L('全部维度', 'All dimensions') }}</option>
        <option v-for="g in groups" :key="g">{{ g }}</option></select
      ><el-button
        v-if="$slots.filters"
        class="ledger-toggle"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
        >{{ expanded ? L('收起', 'Less') : L('筛选', 'Filters') }}</el-button
      >
      <div class="ledger-fields" :class="{ expanded }"><slot name="filters" /></div>
      <el-button @click="reset">{{ L('重置', 'Reset') }}</el-button>
      <el-button
        v-if="s.can(name + '.export')"
        :disabled="!filtered.length"
        @click="exportRows(s, name, labels, filtered)"
        >{{ T('export') }} Excel</el-button
      ><small v-if="q || segment">{{ filtered.length }} {{ L('条', 'records') }}</small>
    </div>
    <DataTable
      :rows="filtered"
      :columns="columns"
      :table-key="name"
      :total="filtered.length"
      :action-width="width || 0"
      :loading="busy"
      v-model:page="page"
      v-model:size="size"
      @refresh="reload"
      @reset="reset"
    >
      <template #cell="{ row, column, value }"
        ><slot name="cell" :id="row.id" :k="column.key" :value="value">{{ value }}</slot></template
      >
      <template #actions="{ row }"><slot :id="row.id" /></template
    ></DataTable>
  </section>
</template>

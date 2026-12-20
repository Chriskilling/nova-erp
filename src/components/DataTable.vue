<script setup lang="ts" generic="T extends { id: string }">
import { ref, computed, watch, onMounted, onUnmounted, shallowRef } from 'vue'
import { ElMessage } from 'element-plus'
import { L, T as translate } from '../locales'
import { useApp } from '../store'
import TableTools from '../table/TableTools.vue'
import { type Column, type Pin, normalize, ordered, storageKey, persist, restore } from '../table/config'
import '../table/table.scss'
const props = defineProps<{
  total: number
  rows?: T[]
  columns?: Column<T>[]
  tableKey?: string
  selectable?: boolean
  actionWidth?: number
  loading?: boolean
}>()
const s = useApp()
const page = defineModel<number>('page', { required: true }),
  size = defineModel<number>('size', { required: true }),
  selected = defineModel<string[]>('selected', { default: () => [] })
const emit = defineEmits<{ reset: []; refresh: []; sort: [key: string, direction: number] }>()
const viewport = ref<HTMLElement>(),
  full = ref(false),
  available = ref(0)
const storage = computed(() => storageKey(s.actor, props.tableKey || ''))
const schema = computed(() => props.columns ?? [])
const prefs = ref(normalize(schema.value))
watch(
  () => [storage.value, schema.value.map((c) => c.key).join('|')].join(':'),
  () => {
    if (props.tableKey) prefs.value = restore(schema.value, storage.value)
  },
  { immediate: true },
)
function save(reset = false) {
  try {
    persist(storage.value, reset ? null : prefs.value)
  } catch {
    ElMessage.error(translate('saveError'))
  }
}
function reset() {
  prefs.value = normalize(schema.value)
  save(true)
  sortKey.value = ''
  direction.value = 0
  selected.value = []
  viewport.value?.scrollTo(0, 0)
}
const sortKey = ref(''),
  direction = ref(0)
function sort(c: Column<T>) {
  if (c.sortable === false) return
  direction.value =
    sortKey.value !== c.key ? 1 : direction.value === 1 ? -1 : direction.value === -1 ? 0 : 1
  sortKey.value = direction.value ? c.key : ''
  page.value = 1
  selected.value = []
  emit('sort', sortKey.value, direction.value)
}
const sorted = computed(() => {
  const rows = props.rows ?? []
  const col = schema.value.find((c) => c.key === sortKey.value)
  if (!col || !direction.value) return rows
  const collator = new Intl.Collator(s.lang, { numeric: true })
  return [...rows].sort((a, b) => {
    const x = col.value(a),
      y = col.value(b)
    return (
      direction.value *
      (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)))
    )
  })
})
const entries = computed(() =>
  sorted.value.slice((page.value - 1) * size.value, page.value * size.value),
)
const checked = computed(
  () => !!entries.value.length && entries.value.every((r) => selected.value.includes(r.id)),
)
function selectAll() {
  selected.value = checked.value ? [] : entries.value.map((r) => r.id)
}
const side = computed(() => (props.selectable ? 46 : 0))
const action = computed(() => props.actionWidth ?? 0)
const keepActions = computed(() => action.value > 0 && available.value >= 880)
const fields = computed(() => new Map(schema.value.map((c) => [c.key, c])))
const visible = computed(() =>
  ordered(prefs.value.columns)
    .filter((c) => c.visible && fields.value.has(c.key))
    .map((c) => {
      const meta = fields.value.get(c.key)!
      return { ...c, meta, base: c.width ?? meta.width ?? meta.min ?? 110 }
    }),
)
const pinSpace = computed(() =>
  Math.max(0, Math.floor(available.value * 0.63) - side.value - (keepActions.value ? action.value : 0)),
)
function canPin(key: string, pin: Pin) {
  return (
    pin === 'none' ||
    visible.value.reduce((n, c) => n + (c.pin !== 'none' || c.key === key ? c.base : 0), 0) <=
      pinSpace.value
  )
}
function setPin(key: string, pin: Pin) {
  const item = prefs.value.columns.find((c) => c.key === key)
  if (item && canPin(key, pin)) {
    item.pin = pin
    save()
  }
}
const cells = computed(() => {
  let left = side.value,
    right = keepActions.value ? action.value : 0,
    space = pinSpace.value
  const extra = Math.max(
    0,
    available.value - side.value - action.value - visible.value.reduce((sum, c) => sum + c.base, 0),
  )
  const stretch = visible.value.filter((c) => c.pin === 'none' && !c.width)
  const spare = stretch.length ? Math.floor(extra / stretch.length) : 0
  const prepared = visible.value.map((c) => {
    const pin = c.pin !== 'none' && space >= c.base ? c.pin : 'none'
    if (pin !== 'none') space -= c.base
    return { ...c, pin, px: c.base + (stretch.includes(c) ? spare : 0), offset: 0 }
  })
  for (const c of prepared)
    if (c.pin === 'left') {
      c.offset = left
      left += c.px
    }
  for (const c of [...prepared].reverse())
    if (c.pin === 'right') {
      c.offset = right
      right += c.px
    }
  return prepared
})
const tableWidth = computed(() => cells.value.reduce((n, c) => n + c.px, side.value + action.value))
const drag = shallowRef<{ key: string; x: number; px: number; min: number; start: number }>()
const guide = ref(0)
function startResize(event: PointerEvent, key: string, px: number, min: number) {
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
  drag.value = { key, x: event.clientX, px, min, start: handle.getBoundingClientRect().right }
  guide.value = drag.value.start
}
function resize(event: PointerEvent, done = false) {
  const d = drag.value
  if (!d) return
  const width = Math.max(d.min, Math.min(520, d.px + event.clientX - d.x))
  guide.value = d.start + width - d.px
  if (done) {
    const item = prefs.value.columns.find((c) => c.key === d.key)
    if (item) {
      item.width = Math.round(width)
      save()
    }
    drag.value = undefined
  }
}
function keydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && !document.querySelector('.el-overlay .el-dialog[aria-modal=true]'))
    full.value = false
}
const observer = new ResizeObserver(() => (available.value = viewport.value?.clientWidth ?? 0))
onMounted(() => {
  if (viewport.value) observer.observe(viewport.value)
  window.addEventListener('keydown', keydown)
})
onUnmounted(() => {
  observer.disconnect()
  window.removeEventListener('keydown', keydown)
})
watch([page, size], () => {
  selected.value = []
  viewport.value?.scrollTo(0, 0)
})
</script>
<template>
  <div v-if="columns" class="tablebar8" :class="{ expanded8: full }">
    <span
      >{{ translate(tableKey || '') }}
      <small>{{
        selected.length
          ? L('已选 ' + selected.length, selected.length + ' selected')
          : L('共 ' + total + ' 条', total + ' records')
      }}</small></span
    >
    <TableTools
      :prefs="prefs"
      :columns="schema"
      :full="full"
      :loading="!!loading"
      :can-pin="canPin"
      @save="save()"
      @reset="reset"
      @pin="setPin"
      @refresh="emit('refresh')"
      @full="full = !full"
    />
  </div>
  <div class="scroll" ref="viewport" :aria-busy="loading">
    <table
      v-if="columns"
      :class="['data', 'grid8', prefs.density]"
      :style="{ width: tableWidth + 'px' }"
    >
      <colgroup>
        <col v-if="selectable" :style="{ width: side + 'px' }" />
        <col v-for="c in cells" :key="c.key" :style="{ width: c.px + 'px' }" />
        <col v-if="action" :style="{ width: action + 'px' }" />
      </colgroup>
      <thead>
        <tr>
          <th v-if="selectable" class="lock8" style="left: 0">
            <input
              type="checkbox"
              aria-label="all"
              :checked="checked"
              :indeterminate="!!selected.length && !checked"
              @change="selectAll"
            />
          </th>
          <th
            v-for="c in cells"
            :key="c.key"
            :data-col="c.key"
            :class="{ lock8: c.pin !== 'none', numeric: c.meta.right }"
            :style="c.pin === 'none' ? {} : { [c.pin]: c.offset + 'px' }"
            :aria-sort="sortKey !== c.key ? 'none' : direction > 0 ? 'ascending' : 'descending'"
          >
            <button :disabled="c.meta.sortable === false" @click="sort(c.meta)">
              <span style="opacity: 1">{{ c.meta.label }}</span>
              <span v-if="c.meta.sortable !== false">{{
                sortKey !== c.key ? '↕' : direction > 0 ? '↑' : '↓'
              }}</span>
            </button>
            <i
              class="sizer8"
              @pointerdown.prevent="startResize($event, c.key, c.px, c.meta.min ?? 96)"
              @pointermove="resize($event)"
              @pointerup="resize($event, true)"
              @pointercancel="drag = undefined"
            />
          </th>
          <th v-if="action" :class="{ lock8: keepActions }" style="right: 0">
            {{ L('操作', 'Actions') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in entries" :key="row.id" :class="{ picked: selected.includes(row.id) }">
          <td v-if="selectable" class="lock8" style="left: 0">
            <input type="checkbox" v-model="selected" :value="row.id" :aria-label="row.id" />
          </td>
          <td
            v-for="c in cells"
            :key="c.key"
            :data-col="c.key"
            :class="{ lock8: c.pin !== 'none', numeric: c.meta.right }"
            :style="c.pin === 'none' ? {} : { [c.pin]: c.offset + 'px' }"
          >
            <slot
              name="cell"
              :row="row"
              :column="c.meta"
              :value="c.meta.format ? c.meta.format(row) : c.meta.value(row)"
              >{{ c.meta.format ? c.meta.format(row) : c.meta.value(row) }}</slot
            >
          </td>
          <td v-if="action" :class="{ lock8: keepActions }" style="right: 0">
            <slot name="actions" :row="row" />
          </td>
        </tr>
      </tbody>
    </table>
    <table v-else class="data">
      <thead>
        <tr>
          <slot name="head" />
        </tr>
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
  </div>
  <i v-if="drag" class="guide8" :style="{ left: guide + 'px' }" />
  <el-empty
    v-if="!total && !loading"
    :image-size="100"
    :description="L('没有匹配的记录，请调整筛选条件', 'No results. Try changing the filters.')"
    ><el-button @click="emit('reset')">{{ L('清空筛选', 'Clear filters') }}</el-button
    ><slot name="empty"
  /></el-empty>
  <div class="scroll pager" v-else>
    <el-pagination
      v-model:current-page="page"
      v-model:page-size="size"
      :page-sizes="[10, 20, 50]"
      :pager-count="5"
      layout="total, sizes, prev, pager, next"
      :total="total"
      background
      @size-change="page = 1"
    />
  </div>
</template>

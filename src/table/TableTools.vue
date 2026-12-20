<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElTooltip } from 'element-plus'
import {
  Refresh,
  FullScreen,
  Grid,
  Rank,
  Sort,
  RefreshLeft,
  Close,
  ArrowUp,
  ArrowDown,
} from '@element-plus/icons-vue'
import { L } from '../locales'
import { move, ordered, type Preferences, type Pin } from './config'
const props = defineProps<{
  columns: { key: string; label: string; required?: boolean }[]
  prefs: Preferences
  full: boolean
  loading: boolean
  canPin: (key: string, pin: Pin) => boolean
}>()
const emit = defineEmits(['refresh', 'full', 'reset', 'save', 'pin'])
const density = ref(false),
  settings = ref(false),
  drag = ref(''),
  target = ref('')
const choices = computed(() => ordered(props.prefs.columns))
const labels = computed(() => new Map(props.columns.map((c) => [c.key, c])))
const modes = ['compact', 'normal', 'roomy'] as const
function all(show: boolean) {
  choices.value.forEach((c, i) => {
    c.visible =
      show || !!labels.value.get(c.key)?.required || (!i && !props.columns.some((x) => x.required))
  })
  emit('save')
}
function drop(a: string, b: string) {
  if (move(props.prefs.columns, a, b)) emit('save')
  drag.value = target.value = ''
}
function visibility(key: string) {
  const c = choices.value.find((v) => v.key === key)!
  if (!c.visible || choices.value.filter((v) => v.visible).length > 1) c.visible = !c.visible
  emit('save')
}
function setDensity(mode:Preferences['density']) {
  props.prefs.density=mode
  emit('save')
  density.value=false
}
function dragStart(event:DragEvent,key:string){
 drag.value=key
 event.dataTransfer?.setData('text/plain',key)
}
</script>
<template>
  <div class="tools-table">
    <el-tooltip :content="L('刷新', 'Reload')"
      ><button
        class="icon"
        :aria-label="L('刷新', 'Reload')"
        :disabled="loading"
        @click="emit('refresh')"
      >
        <el-icon :class="{ 'is-loading': loading }"><Refresh /></el-icon></button
    ></el-tooltip>
    <el-popover
      :persistent="false"
      v-model:visible="density"
      width="175"
      placement="bottom-end"
      trigger="click"
    >
      <template #reference
        ><button class="icon" :title="L('表格密度', 'Density')" :aria-label="L('表格密度', 'Density')">
          <el-icon><Sort /></el-icon></button
      ></template>
      <button
        v-for="(mode, i) in modes"
        :key="mode"
        class="hit"
        :class="{ chosen8: prefs.density === mode }"
        @click="setDensity(mode)"
      >
        {{ L('紧凑,默认,宽松', 'Compact,Default,Relaxed').split(',')[i] }}
      </button>
    </el-popover>
    <el-popover
      :persistent="false"
      v-model:visible="settings"
      popper-class="column-panel"
      :width="384"
      placement="left"
      trigger="click"
    >
      <template #reference
        ><button class="icon" :title="L('列设置', 'Columns')" :aria-label="L('列设置', 'Columns')">
          <el-icon><Grid /></el-icon></button
      ></template>
      <h2>
        {{ L('列设置', 'Columns') }}
        <button class="icon" @click="settings = false">
          <el-icon><Close /></el-icon>
        </button>
      </h2>
      <div class="options8">
        <el-button link type="primary" @click="all(true)">{{ L('全选', 'Select all') }}</el-button
        ><el-button link @click="all(false)">{{ L('取消选择', 'Clear optional') }}</el-button
        ><el-button link @click="emit('reset')">{{ L('恢复默认', 'Restore') }}</el-button>
      </div>
      <div
        v-for="(c, i) in settings ? choices : []"
        :key="c.key"
        :data-choice="c.key"
        class="choice8"
        :class="{ target8: target === c.key, drag8: drag === c.key }"
        @dragover.prevent="target = c.key"
        @drop.prevent="drop(drag, c.key)"
      >
        <span
          draggable="true"
          @dragstart="dragStart($event,c.key)"
          @dragend="target = drag = ''"
          ><el-icon><Rank /></el-icon
        ></span>
        <label
          ><input
            type="checkbox"
            :checked="c.visible"
            :disabled="
              labels.get(c.key)?.required || (c.visible && choices.filter((x) => x.visible).length === 1)
            "
            @change="visibility(c.key)"
          />{{ labels.get(c.key)?.label }}</label
        >
        <button
          :aria-label="L('上移', 'Move up')"
          :disabled="choices[i - 1]?.pin !== c.pin"
          @click="drop(c.key, choices[i - 1].key)"
        >
          <el-icon><ArrowUp /></el-icon>
        </button>
        <button
          :aria-label="L('下移', 'Move down')"
          :disabled="choices[i + 1]?.pin !== c.pin"
          @click="drop(c.key, choices[i + 1].key)"
        >
          <el-icon><ArrowDown /></el-icon>
        </button>
        <select
          :value="c.pin"
          :disabled="!c.visible"
          :aria-label="labels.get(c.key)?.label"
          @change="emit('pin', c.key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="none">{{ L('不固定', 'Unpin') }}</option>
          <option value="left" :disabled="!canPin(c.key, 'left')">{{ L('固定左侧', 'Left') }}</option>
          <option value="right" :disabled="!canPin(c.key, 'right')">{{ L('固定右侧', 'Right') }}</option>
        </select>
      </div>
      <small>{{
        L(
          '同组拖拽排序，拖动表头右侧调整宽度。窄屏自动释放固定列。',
          'Drag within groups. Resize at header edges. Pins adapt to available width.',
        )
      }}</small>
    </el-popover>
    <el-tooltip :content="L('恢复默认配置', 'Reset table')"
      ><button class="icon" :aria-label="L('恢复默认配置', 'Reset table')" @click="emit('reset')">
        <el-icon><RefreshLeft /></el-icon></button
    ></el-tooltip>
    <el-tooltip :content="full ? L('退出全屏', 'Exit fullscreen') : L('全屏查看', 'Fullscreen')"
      ><button
        class="icon"
        :aria-label="full ? L('退出全屏', 'Exit fullscreen') : L('全屏查看', 'Fullscreen')"
        @click="emit('full')"
      >
        <el-icon><component :is="full ? Close : FullScreen" /></el-icon></button
    ></el-tooltip>
  </div>
</template>

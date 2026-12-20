<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Printer, Download, Plus, Minus } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { T, L } from '../locales'
import { layout } from './layout'
import type { Order } from '../domain/model'
import fontUrl from '@expo-google-fonts/noto-sans-sc/400Regular/NotoSansSC_400Regular.ttf?url'
const props = defineProps<{ order: Order }>()
const emit = defineEmits(['close'])
const s = useApp(),
  busy = ref(false),
  zoom = ref(85)
const measure = document.createElement('canvas').getContext('2d')!
function fit(text: string, size: number, limit: number) {
  measure.font = size + 'px Arial, "Microsoft YaHei", sans-serif'
  return measure.measureText(text).width > limit ? limit : undefined
}
const sheets = computed(() => layout(props.order, s.db, s.can('customers')))
function print() {
  if (!s.can('orders.print')) return
  document.body.classList.add('printing8')
  try {
    window.print()
  } finally {
    document.body.classList.remove('printing8')
  }
}
onUnmounted(() => document.body.classList.remove('printing8'))
async function download() {
  if (!s.can('orders.pdf') || busy.value) return
  busy.value = true
  try {
    const [{ createPdf }, res] = await Promise.all([import('./pdf'), fetch(fontUrl)])
    if (!res.ok) throw Error('Font unavailable')
    const data = await createPdf(sheets.value, new Uint8Array(await res.arrayBuffer()))
    const a = document.createElement('a')
    a.download = L('销售订单', 'SalesOrder') + '_' + props.order.id + '.pdf'
    a.href = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'application/pdf' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  } catch (e) {
    console.error(e)
    ElMessage.error(
      L('PDF 生成失败，请检查静态资源后重试', 'PDF creation failed. Check static assets and retry.'),
    )
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <el-dialog
    append-to-body
    class="paper8"
    :model-value="true"
    :title="L('打印预览', 'Print preview') + ' · ' + order.id"
    top="3vh"
    width="min(1030px,96vw)"
    :close-on-click-modal="false"
    @update:model-value="emit('close')"
  >
    <div class="tools8">
      <span>A4　·　{{ sheets.length }} {{ L('页', 'page(s)') }}</span>
      <div>
        <el-button :icon="Minus" :disabled="zoom <= 45" @click="zoom -= 10" aria-label="−" /><strong
          >{{ zoom }}%</strong
        ><el-button :icon="Plus" :disabled="zoom >= 145" @click="zoom += 10" aria-label="+" />
      </div>
      <div>
        <el-button v-if="s.can('orders.print')" :icon="Printer" @click="print">{{
          T('print')
        }}</el-button
        ><el-button
          v-if="s.can('orders.pdf')"
          type="primary"
          :loading="busy"
          :icon="Download"
          @click="download"
          >{{ T('pdf') }}</el-button
        >
      </div>
    </div>
    <div class="papers8">
      <svg
        v-for="(sheet, i) in sheets"
        :key="i"
        viewBox="0 0 595.28 841.89"
        :style="{ width: 7.94 * zoom + 'px' }"
        role="img"
        :aria-label="order.id + ' · ' + (i + 1)"
      >
        <template v-for="(m, j) in sheet.marks" :key="j">
          <rect v-if="m.kind === 'box'" :x="m.x" :y="m.y" :width="m.w" :height="m.h" :fill="m.color" />
          <text
            v-else
            :x="m.x"
            :y="m.y"
            :fill="m.color"
            :font-size="m.size"
            :text-anchor="m.right ? 'end' : 'start'"
            :textLength="fit(m.text, m.size, m.limit)"
            lengthAdjust="spacingAndGlyphs"
          >
            {{ m.text }}
          </text>
        </template>
      </svg>
    </div>
  </el-dialog>
</template>
<style lang="scss">
.paper8.el-dialog {
  margin-bottom: 0;
  padding-bottom: 0;
  overflow: hidden;
}
.paper8 .el-dialog__body {
  padding: 0;
}
.tools8 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 0 14px;
  strong {
    display: inline-block;
    min-width: 64px;
    text-align: center;
  }
}
.papers8 {
  background: var(--bg);
  overflow: auto;
  max-height: calc(92dvh - 150px);
  padding: 20px;
  svg {
    background: white;
    display: block;
    margin: auto;
    box-shadow: 0 2px 16px #17203c18;
    font-family: Arial, 'Microsoft YaHei', sans-serif;
    color-scheme: light;
  }
  svg + svg {
    margin-top: 18px;
  }
}
@media print {
  @page {
    size: A4 portrait;
    margin: 0;
  }
  html:has(.paper8),
  body:has(.paper8) {
    background: white !important;
    overflow: visible !important;
    width: 210mm !important;
    height: auto !important;
    margin: 0 !important;
  }
  body:has(.paper8) {
    > *:not(:has(.paper8)) {
      display: none !important;
    }
    .el-overlay,
    .el-overlay-dialog,
    .paper8,
    .paper8 .el-dialog__body,
    .papers8 {
      position: static !important;
      overflow: visible !important;
      max-height: none !important;
      height: auto !important;
      width: 210mm !important;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      background: white !important;
      border: none !important;
      box-shadow: none !important;
      transform: none !important;
      display: block !important;
    }
    .el-dialog__header,
    .tools8 {
      display: none !important;
    }
    .papers8 svg {
      width: 210mm !important;
      height: 296.8mm !important;
      margin: 0 !important;
      box-shadow: none;
      break-inside: avoid;
      break-after: page;
    }
    .papers8 svg:last-child {
      break-after: auto;
    }
  }
}
</style>

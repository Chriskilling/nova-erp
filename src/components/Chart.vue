<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { init, use, type ECharts, type EChartsCoreOption } from 'echarts/core'
import { LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
use([LineChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer])
const props = defineProps<{ option: EChartsCoreOption }>(),
  el = ref<HTMLDivElement>()
let chart: ECharts
const ro = new ResizeObserver(() => chart?.resize())
onMounted(() => {
  chart = init(el.value!)
  ro.observe(el.value!)
  chart.setOption(props.option)
})
watch(
  () => props.option,
  (v) => chart.setOption(v, true),
)
onBeforeUnmount(() => {
  ro.disconnect()
  chart.dispose()
})
</script>
<template><div class="chart" ref="el" /></template>

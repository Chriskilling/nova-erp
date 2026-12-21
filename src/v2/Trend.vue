<script setup lang="ts">
import { money } from '../domain/model'
import { computed } from 'vue'
import Chart from '../components/Chart.vue'
import { useApp } from '../store'
const s = useApp(),
  props = defineProps<{ currency?: boolean; days: string[]; series: number[][]; names: string[] }>()
const option = computed(() => ({
  color: [s.color, '#15ae9c'],
  animationDuration: 350,
  tooltip: {
    trigger: 'axis' as const,
    confine: true,
    valueFormatter: (n: unknown) =>
      props.currency ? money(Math.round(Number(n) * 100)) : Number(n).toLocaleString(),
  },
  grid: { left: 55, right: 22, bottom: 32, top: 20 },
  xAxis: {
    type: 'category' as const,
    data: props.days,
    axisLabel: { color: s.dark ? '#a9b8d3' : '#60708c' },
  },
  yAxis: {
    type: 'value' as const,
    splitLine: { lineStyle: { color: s.dark ? '#2b3952' : '#edf0f6' } },
    axisLabel: { color: s.dark ? '#a9b8d3' : '#60708c' },
  },
  series: props.series.map((data, i) => ({
    type: 'line' as const,
    name: props.names[i],
    smooth: 0.3,
    data,
    showSymbol: data.length <= 7,
    areaStyle: { opacity: 0.08 },
  })),
}))
</script>
<template><Chart :option="option" /></template>

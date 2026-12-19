<script setup lang="ts">
import { L } from '../locales'
defineProps<{ total: number }>()
const page = defineModel<number>('page', { required: true }),
  size = defineModel<number>('size', { required: true })
defineEmits(['reset'])
</script>
<template>
  <div class="scroll">
    <table class="data">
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
  <el-empty v-if="!total"
    ><el-button @click="$emit('reset')">{{ L('清空筛选', 'Clear filters') }}</el-button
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

# Nova ERP · DataTable 使用指南

公共入口为 src/components/DataTable.vue。用户页和库存流水沿用原先的表头及行插槽。商品、库存、订单、客户传入 columns 和全量筛选结果，由表格先排序再分页。领域数据查询、权限、导出和写入保留在业务层。

## 接口

| Prop 或 v-model | 类型 | 用法 |
| --- | --- | --- |
| total | number | 过滤后总条数 |
| page / size | number | 两个双向绑定，页码从 1 开始，页容量 10、20、50 |
| tableKey | string | 增强模式使用唯一、稳定的业务标识，例如 products |
| rows | T[] | 已筛选且未分页。每行有唯一的字符串 id |
| columns | Column<T>[] | 配置后启用工具栏和动态列。传授权可见的列，禁止使用配置代替授权 |
| selectable / selected | boolean / string[] | 启用选择列后双向绑定本页已选 id，翻页或重新排序时清空 |
| actionWidth | number | 正数表示附加操作列的像素宽度，适应窄屏时不强制固定 |
| loading | boolean | 刷新中锁定交互并提供忙碌反馈 |

事件 refresh 由页面执行真实刷新，reset 对应空状态下清空筛选。sort 传字段 key 和方向 1、-1、0。update:page、update:size、update:selected 由 v-model 自动处理。工具栏恢复配置与清空筛选互不影响。

```ts
interface Column<T> {
  key: string
  label: string
  min?: number
  width?: number
  required?: boolean
  right?: boolean
  value: (row: T) => string | number
  format?: (row: T) => string
  sortable?: boolean
}
```

value 返回排序原值，金额应使用整数分，时间应使用时间戳。format 提供展示文本。required 表示不可隐藏，不等于固定。right 仅控制对齐。每张表至少设置一个业务标识为必显。可用 sortable: false 禁用不适合比较的列。完整类型见 [config.ts](../src/table/config.ts)。

## 基础示例

```vue
<script setup lang="ts">
import { ref } from 'vue'
import DataTable from '../components/DataTable.vue'
import type { Column } from '../table/config'
type Item = { id: string; title: string; cents: number }
const page = ref(1), size = ref(20)
const rows = ref<Item[]>([{id:'1',title:'Nova',cents:1500}])
const columns: Column<Item>[] = [
  {key:'title',label:'名称',required:true,min:160,value:r=>r.title},
  {key:'amount',label:'金额',right:true,value:r=>r.cents,format:r=>(r.cents/100).toFixed(2)}
]
function refresh(){ rows.value = [...rows.value] }
</script>
<template>
  <DataTable table-key="sample" :columns="columns" :rows="rows" :total="rows.length"
    v-model:page="page" v-model:size="size" @refresh="refresh"/>
</template>
```

## 组合插槽

新增操作时设置 action-width 并在 actions 中校验具体操作权限。cell 替换单元格内容，需要为其余字段保留 value 回退。empty 添加空列表引导。旧版 head 和默认插槽只在未传 columns 时启用，此时页面自己分页和渲染 tr。

```vue
<DataTable table-key="sample" :columns="columns" :rows="rows" :total="rows.length"
  :action-width="120" v-model:page="page" v-model:size="size"
  :selectable="canDelete" v-model:selected="ids" :loading="busy"
  @refresh="reload" @reset="clearFilters">
  <template #cell="{column,row,value}">
    <strong v-if="column.key==='title'">{{row.title}}</strong>
    <template v-else>{{value}}</template>
  </template>
  <template #actions="{row}">
    <PermissionButton code="products.edit" link @click="edit(row.id)">编辑</PermissionButton>
  </template>
</DataTable>
```

## 配置与接入

1. 新页面参照 [businessColumns.ts](../src/table/businessColumns.ts) 定义列。标识保持稳定，标题通过 computed 响应语言变化。页面管理筛选、刷新失败提示和操作按钮。
2. 容器使用 panel business 类。列在同一固定区内拖拽或按上下箭头排序，选择列和操作列不参与。固定列总宽控制在可视宽度的约 63% 内，过窄自动降级。通过表头分隔线调整列宽，移动时只绘制辅助线，释放后保存宽度。
3. 使用 nova.table.v1.<用户ID>.<页面标识> 单独保存密度与 columns 配置。仅序列化 key、visible、pin、width。读取时删除未知或重复字段，补齐新增字段，保护必显列并约束宽度。异常 JSON 回退默认配置。重置删除当前键，不清理其他用户配置。
4. 新增页面应测试跨用户刷新、隐藏、排序、选择与翻页、无权限操作、窄屏固定列和 Escape。示例见 tests/phase8-table.mjs 和 tests/table.test.ts。

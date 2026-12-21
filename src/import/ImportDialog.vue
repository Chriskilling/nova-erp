<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { UploadFilled, Document, Download, Check, Delete, Warning } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { L, T } from '../locales'
import { headers, parse, validateRows, reason, type Review } from './sheet'
import { template, errorsFile } from './download'
const emit = defineEmits(['close', 'done']),
  s = useApp()
const input = ref<HTMLInputElement>(),
  file = ref<File>(),
  step = ref(0),
  page = ref(1),
  only = ref(false),
  error = ref(''),
  drag = ref(false),
  lock = ref(false)
const rows = shallowRef<Review[]>([])
const bad = computed(() => rows.value.filter((r) => !r.product)),
  good = computed(() => rows.value.flatMap((r) => (r.product ? [r.product] : [])))
const shown = computed(() => (only.value ? bad.value : rows.value))
const saved = ref(0),
  failed = ref(0)
const steps = computed(() =>
  L(
    '上传文件,数据解析,字段校验,数据预览,确认导入,导入结果',
    'Upload,Parse,Validate,Preview,Confirm,Result',
  ).split(','),
)
function reset() {
  step.value = 0
  error.value = ''
  rows.value = []
  page.value = 1
  only.value = false
  file.value = undefined
  failed.value = saved.value = 0
}
async function choose(f?: File) {
  drag.value = false
  if (!f || lock.value) return
  reset()
  file.value = f
  lock.value = true
  step.value = 1
  try {
    const data = await parse(f)
    step.value = 2
    await new Promise((resolve) => setTimeout(resolve, 25))
    rows.value = validateRows(data, s.db.products, s.db.v2?.books)
    step.value = 3
  } catch (e) {
    step.value = 0
    error.value = e instanceof Error ? e.message : T('invalid')
  } finally {
    lock.value = false
  }
}
async function download(errors = false) {
  if (lock.value) return
  lock.value = true
  try {
    if (errors) await errorsFile(bad.value)
    else await template()
  } catch (e) {
    console.error(e)
    ElMessage.error(L('下载失败，请重试', 'Download failed. Retry.'))
  } finally {
    lock.value = false
  }
}
async function confirm() {
  if (lock.value || !good.value.length) return
  lock.value = true
  step.value = 4
  const n = good.value.length,
    m = bad.value.length,
    count = good.value.filter((p) => p.stock).length
  const ok = await ElMessageBox.confirm(
    L(
      '将导入 ' +
        n +
        ' 件商品，跳过 ' +
        m +
        ' 行错误，新增 ' +
        count +
        ' 条期初库存流水。库存预警和概览将同步更新。',
      'Import ' +
        n +
        ' products, skip ' +
        m +
        ' invalid rows and create ' +
        count +
        ' opening movements. Alerts and totals will update.',
    ),
    steps.value[4],
    { confirmButtonText: L('确认写入', 'Import now'), type: 'warning' },
  ).then(
    () => true,
    () => false,
  )
  if (ok) {
    const success = await s.run('products.import', good.value)
    saved.value = success ? n : 0
    failed.value = success ? 0 : n
    step.value = 5
  } else step.value = 3
  lock.value = false
}
function fromPicker() {
  void choose(input.value?.files?.[0])
  if (input.value) input.value.value = ''
}
</script>
<template>
  <el-dialog
    :model-value="true"
    :title="L('批量导入商品', 'Import products')"
    width="min(1120px,94vw)"
    top="5vh"
    class="import-ui"
    :close-on-click-modal="false"
    :show-close="!lock"
    :close-on-press-escape="!lock"
    @closed="emit('close')"
    @update:model-value="!lock && emit('close')"
  >
    <p>{{L('文件仅在当前浏览器处理，请勿导入真实或敏感资料。','Files are processed in this browser. Do not import real or sensitive data.')}}</p><div class="progress8">
      <div
        v-for="(label, i) in steps"
        :key="label"
        :class="{ current: i === step, past: i < step }"
      >
        <b
          ><el-icon v-if="i < step"><Check /></el-icon><template v-else>{{ i + 1 }}</template></b
        >{{ label }}
      </div>
    </div>
    <input ref="input" hidden type="file" accept=".xlsx" @change="fromPicker" />
    <template v-if="step === 0">
      <div class="template8">
        <el-icon><Document /></el-icon>
        <div>
          <strong>{{ L('标准商品模板', 'Product template') }}</strong><small>{{
            L(
              '含 7 个必填字段、示例商品与填写规则。请替换示例行。',
              'Seven required fields, examples and rules. Replace the example row.',
            )
          }}</small>
        </div>
        <el-button :icon="Download" @click="download()" :loading="lock">{{
          L('下载模板', 'Download template')
        }}</el-button>
      </div>
      <button
        class="drop8"
        :class="{ over: drag }"
        @click="input?.click()"
        @dragover.prevent="drag = true"
        @dragleave="drag = false"
        @drop.prevent="choose($event.dataTransfer?.files[0])"
      >
        <el-icon><UploadFilled /></el-icon
        ><strong>{{
          L('拖放 Excel 文件到此处，或点击选择', 'Drop an Excel file here or click to browse')
        }}</strong
        ><small
          >.xlsx · ≤ 2 MB ·
          {{
            L(
              '首张表最多 1,000 行商品，仅限纯值，不含公式和链接',
              'First sheet, up to 1,000 rows. No formulas or links.',
            )
          }}</small
        >
      </button>
      <p class="privacy8">
        {{
          L(
            '文件仅在本机解析。SKU 请使用文本格式，保留前导零。',
            'Processed locally. Format SKUs as text to preserve leading zeros.',
          )
        }}
      </p>
    </template>
    <div class="file8" v-if="file && step !== 5">
      <el-icon><Document /></el-icon>{{ file.name }} · {{ (file.size / 1024).toFixed(1) }} KB
      <el-button v-if="!lock" link type="primary" @click="input?.click()">{{
        L('重新选择', 'Replace')
      }}</el-button><el-button v-if="!lock" link type="danger" :icon="Delete" @click="reset">{{
        L('移除', 'Remove')
      }}</el-button>
    </div>
    <p v-if="error" role="alert" class="danger">{{ error }}</p>
    <div v-if="step === 1 || step === 2" class="processing8">{{ steps[step] }}…</div>
    <template v-if="step === 3 || step === 4">
      <div class="summary8">
        <b>{{ L('全部', 'Total') }} {{ rows.length }}</b
        ><span class="pill done">{{ L('有效', 'Valid') }} {{ good.length }}</span
        ><span class="pill" :class="{ danger: bad.length }"
          >{{ L('错误', 'Invalid') }} {{ bad.length }}</span
        >
        <el-radio-group v-model="only" @change="page = 1"
          ><el-radio-button :value="false">{{ L('全部数据', 'All rows') }}</el-radio-button
          ><el-radio-button :value="true">{{
            L('仅看错误', 'Errors only')
          }}</el-radio-button></el-radio-group
        >
      </div>
      <div class="review8" :key="page + '-' + only">
        <table>
          <thead>
            <tr>
              <th>{{ L('行号', 'Row') }}</th>
              <th v-for="h in headers(rows[0]?.cells.length === 13)" :key="h">{{ h }}</th>
              <th>{{ L('校验结果', 'Validation') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in shown.slice((page - 1) * 10, page * 10)"
              :key="r.row"
              :class="{ invalid8: !r.product }"
            >
              <td>{{ r.row }}</td>
              <td
                v-for="(value, j) in r.cells"
                :key="j"
                :class="{ bad8: r.errors[j] }"
                :title="r.errors[j]"
              >
                {{ value || '—' }}
              </td>
              <td>
                <span v-if="r.product" class="pill done">{{ L('通过', 'Valid') }}</span><span
                  v-else
                  >{{ reason(r) }}</span
                >
              </td>
            </tr>
          </tbody>
        </table>
        <el-empty
          v-if="!shown.length"
          :image-size="60"
          :description="L('没有错误行', 'No errors')"
        />
      </div>
      <el-pagination
        v-model:current-page="page"
        :total="shown.length"
        :page-size="10"
        layout="total,prev,pager,next"
        background
      />
    </template>
    <div v-if="step === 5" class="outcome8">
      <el-icon :class="failed ? 'danger' : 'done'"
        ><component :is="failed ? Warning : Check"
      /></el-icon>
      <h2>
        {{
          failed
            ? L('写入失败，本次未修改数据', 'Import failed. Nothing was written.')
            : L('商品导入完成', 'Import complete')
        }}
      </h2>
      <p>
        {{ L('成功', 'Imported') }} {{ saved }}　·　{{ L('失败', 'Failed') }} {{ failed }}　·　{{
          L('跳过', 'Skipped')
        }}
        {{ bad.length }}
      </p>
      <p v-if="failed">
        {{
          L(
            '请刷新检查 SKU 冲突或存储空间后重试。',
            'Check catalog conflicts or browser storage and retry.',
          )
        }}
      </p>
    </div>
    <template #footer
      ><el-button v-if="bad.length" :disabled="lock" @click="download(true)" :icon="Download">{{
        L('导出错误数据', 'Export errors')
      }}</el-button>
      <template v-if="step === 5"
        ><el-button @click="reset">{{ L('继续导入', 'Import more') }}</el-button
        ><el-button type="primary" @click="emit('done')">{{
          L('查看商品列表', 'View products')
        }}</el-button></template
      >
      <template v-else
        ><el-button @click="emit('close')" :disabled="lock">{{ L('关闭', 'Close') }}</el-button
        ><el-button
          v-if="step >= 3"
          type="primary"
          :disabled="!good.length"
          :loading="lock"
          @click="confirm"
          >{{ L('导入有效数据', 'Import valid rows') }} ({{ good.length }})</el-button
        ></template
      >
    </template>
  </el-dialog>
</template>
<style lang="scss">
.import-ui {
  .el-dialog__body {
    max-height: calc(90dvh - 155px);
    overflow: auto;
    color: var(--ink);
  }
  .el-pagination {
    margin-top: 14px;
    justify-content: flex-end;
  }
  .progress8,
  .template8,
  .file8,
  .summary8 {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 18px 0;
    flex-wrap: wrap;
  }
  .progress8 {
    justify-content: space-between;
    margin: 8px 0 24px;
    color: var(--sub);
    div {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    b {
      border-radius: 50%;
      width: 28px;
      height: 28px;
      background: var(--bg);
      display: grid;
      place-items: center;
    }
    .current,
    .past {
      color: var(--accent);
      b {
        background: var(--tint);
      }
    }
    .current b {
      background: var(--accent);
      color: var(--card);
    }
  }
  .template8,
  .file8 {
    background: var(--bg);
    padding: 16px;
    border-radius: 10px;
    overflow-wrap: anywhere;
    .el-button:first-of-type {
      margin-left: auto;
    }
    > .el-icon {
      font-size: 28px;
      color: var(--accent);
    }
  }
  .drop8 {
    width: 100%;
    border: 1.5px dashed var(--accent);
    background: var(--tint);
    border-radius: 12px;
    display: grid;
    justify-items: center;
    gap: 12px;
    padding: 52px 12px;
    font-size: 17px;
    > .el-icon {
      font-size: 48px;
      color: var(--accent);
    }
    &.over,
    &:hover {
      box-shadow: inset 0 0 0 2px var(--accent);
    }
  }
  .privacy8,
  .processing8,
  .outcome8 {
    text-align: center;
    margin: 20px;
    color: var(--sub);
  }
  .summary8 .el-radio-group {
    margin-left: auto;
  }
  .summary8 .pill {
    font-size: 14px;
  }
  .review8 {
    max-height: 38dvh;
    overflow: auto;
    td,
    th {
      height: 42px;
      text-align: left;
      white-space: normal;
      overflow-wrap: anywhere;
      min-width: 76px;
      max-width: 160px;
    }
    th {
      position: sticky;
      top: 0;
      white-space: nowrap;
    }
    td:last-child {
      min-width: 210px;
    }
    td:first-child,
    th:first-child {
      min-width: 50px;
    }
    .invalid8 {
      background: color-mix(in srgb, #ed5555 6%, transparent);
      td:last-child {
        color: var(--ink);
        font-size: 12px;
      }
    }
    .bad8 {
      font-weight: 650;
      text-decoration: underline dotted var(--el-color-danger);
      text-underline-offset: 4px;
    }
  }
  .outcome8 {
    padding: 50px 0;
    h2 {
      justify-content: center;
      margin: 20px 0 10px;
      color: var(--ink);
    }
    > .el-icon {
      font-size: 36px;
      border-radius: 50%;
      height: 72px;
      width: 72px;
    }
  }
}
</style>

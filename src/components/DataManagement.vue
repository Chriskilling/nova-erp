<script setup lang="ts">
import { computed, shallowRef, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useApp } from '../store'
import { L, T } from '../locales'
import { date } from '../domain/model'
import { originalData } from '../v2/storage'
import { pack, unpack, legacy, limit, counts, download } from '../backup'
import { Fault, fault } from '../errors'
import { confirmDiscard } from '../unsaved'
const s = useApp(),
  current = computed(() => s.backupSource()),
  file = ref<HTMLInputElement>(),
  preview = shallowRef<ReturnType<typeof unpack>>(),
  reading = ref(false)
const labels = computed(() =>
  L(
    '商品|客户|供应商|销售订单|采购及其他单据|库存流水|入库单|用户|消息|日志',
    'Products|Customers|Suppliers|Sales orders|Purchases & other documents|Movements|Receipts|Users|Messages|Activity',
  ).split('|'),
)
const before = computed(() => (current.value ? counts(current.value) : [])),
  after = computed(() => (preview.value ? counts(preview.value.db) : []))
function exportData() {
  try {
    if (s.failed) download(originalData(), 'raw')
    else if (current.value) download(pack(current.value))
  } catch (e) {
    ElMessage.error(fault(e).text)
  }
}
async function inspect(previous = false) {
  const input = file.value?.files?.[0]
  if (!previous && !input) return
  reading.value = true
  try {
    if (input && input.size > limit) throw new Fault('DATA_STRUCTURE')
    preview.value = previous ? legacy() : unpack(await input!.text())
  } catch (e) {
    ElMessage.error(fault(e).text)
  } finally {
    reading.value = false
    if (file.value) file.value.value = ''
  }
}
async function restore() {
  const data = preview.value
  if (!data || !confirmDiscard()) return
  if (
    !(await ElMessageBox.confirm(
      L(
        '确认覆盖此浏览器同源的全部业务、组织、用户、权限、消息与日志并退出？无法撤销。',
        'Replace all business records, organization, users, permissions, messages and logs for this origin and sign out? This cannot be undone.',
      ),
      L('恢复备份', 'Restore backup'),
      { type: 'warning' },
    ).then(
      () => true,
      () => false,
    ))
  )
    return
  if (await s.run(s.failed ? 'recoverBackup' : 'restore', data.db)) preview.value = undefined
}
</script>
<template>
  <section class="panel data-tools">
    <h2>{{ L('数据管理', 'Data management') }}</h2>
    <template v-if="current && !s.failed">
      <p>
        {{ L('数据版本', 'Schema') }} {{ current.v2?.version }}　·　{{
          ((JSON.stringify(current).length * 2) / 1024).toFixed(0)
        }}
        KiB {{ L('估算', 'estimated') }}　·　{{ L('最近写入', 'Last write') }}
        {{ current.updatedAt ? date(current.updatedAt) : '—' }}
      </p>
      <div class="record-counts">
        <span v-for="(n, i) in before" :key="i"
          >{{ labels[i] }} <b>{{ n }}</b></span
        >
      </div>
    </template>
    <p>
      {{
        L(
          '本地体验数据仅在此浏览器同源共享。备份含业务记录，请妥善保管，勿导入敏感信息。仅接受 Nova JSON 备份，最大 8 MiB。',
          'Local sandbox data is shared within this browser origin. Keep business backups private. Never import sensitive data. Nova JSON only, up to 8 MiB.',
        )
      }}
    </p>
    <div class="vbar">
      <el-button type="primary" plain @click="exportData">{{
        s.failed ? L('导出原始数据', 'Export raw data') : L('导出本地备份', 'Export backup')
      }}</el-button>
      <input hidden ref="file" type="file" accept=".json" @change="inspect()" />
      <el-button :loading="reading" @click="file?.click()">{{
        L('导入备份', 'Import backup')
      }}</el-button>
      <el-button v-if="s.failed" @click="inspect(true)">{{
        L('检查迁移前备份', 'Check migration backup')
      }}</el-button>
    </div>
    <template v-if="s.failed">
      <p>{{ s.failure?.text }}</p>
      <details>
        <summary>{{ L('恢复帮助', 'Recovery help') }}</summary>
        {{
          L(
            '先导出原始数据。允许站点存储、释放空间后重试。版本不兼容时请使用对应版本。仅在无需保留数据时重置。',
            'Export raw data first. Allow storage and free space, then retry. Use a compatible release for newer files. Reset only if the records can be discarded.',
          )
        }}
      </details>
      <el-button @click="s.load">{{ L('重试', 'Retry') }}</el-button><el-button
        type="danger"
        @click="s.reset"
        >{{ T('reset') }}</el-button
      >
    </template>
    <el-dialog
      class="backup-review"
      top="6vh"
      :model-value="!!preview"
      :title="L('恢复前核对', 'Review backup')"
      width="min(540px,94vw)"
      @close="preview = undefined"
    >
      <template v-if="preview">
        <b
          >Nova ERP v{{ preview.version }} · {{ L('数据版本', 'Schema') }}
          {{ preview.db.v2?.version }} · {{ preview.time ? date(preview.time) : '—' }}</b
        >
        <p>
          {{
            L(
              '当前 → 备份。恢复将替换所有本地业务和系统记录，保留外观与语言。常规备份不含员工电话与上次登录时间。',
              'Current → Backup. All local business and system records will be replaced. Appearance and language stay. Standard backups omit staff phone numbers and last login times.',
            )
          }}
        </p>
        <div class="vline" v-for="(n, i) in after" :key="i">
          {{ labels[i] }}<b>{{ before[i] ?? '—' }} → {{ n }}</b>
        </div>
      </template>
      <template #footer
        ><el-button @click="exportData">{{ L('先备份当前数据', 'Export current data') }}</el-button
        ><el-button type="danger" :loading="s.busy" @click="restore">{{
          L('确认恢复', 'Restore')
        }}</el-button></template
      >
    </el-dialog>
  </section>
</template>
<style scoped>
.data-tools p,
.data-tools details {
  color: var(--sub);
  margin: 12px 0;
}
.record-counts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: 8px;
}
.record-counts span {
  background: var(--bg);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
</style>

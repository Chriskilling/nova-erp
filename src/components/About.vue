<script setup lang="ts">
import { version } from '../auth'
import { L, T } from '../locales'
import { useApp } from '../store'
const open = defineModel<boolean>()
const s = useApp()
</script>
<template>
  <el-dialog v-model="open" width="min(532px,94vw)" :title="L('关于系统', 'About')" class="about">
    <h2 class="brand"><img src="/nova.svg" alt="" />Nova ERP · v{{ version }}</h2>
    <p>
      {{
        L(
          '星澜商贸 · 采购、销售与多仓库存协同工作台，支持审批、退货、盘点、经营报表、Excel 导入导出与 PDF 打印。',
          'Starwave Trading · Purchasing, sales and multi-site inventory with approvals, returns, stocktakes, analytics, Excel and PDF printing.',
        )
      }}
    </p>
    <p>
      {{
        L(
          '纯前端体验环境。数据仅保存在当前浏览器的本地存储，同源窗口共享。清除站点数据会丢失记录，无远程备份。',
          'Local browser sandbox using localStorage. Same-origin tabs share data. Clearing site data removes records. No remote backup.',
        )
      }}
    </p>
    <p>
      {{
        L(
          '体验身份与权限为本地模拟，无服务端认证、授权、租户隔离或多人并发保障。请勿输入真实密码或敏感资料。',
          'Identities and permissions are simulated locally. No server authentication, authorization, tenant isolation or multi-user guarantees. Avoid real credentials and sensitive data.',
        )
      }}
    </p>
    <a href="https://github.com/Chriskilling/nova-erp" target="_blank" rel="noopener noreferrer"
      >GitHub ↗</a
    >
    <template #footer
      ><el-button v-if="s.can('settings.reset')" plain type="danger" @click="s.reset">{{
        T('reset')
      }}</el-button
      ><el-button type="primary" @click="open = false">{{
        L('关闭', 'Close')
      }}</el-button></template
    >
  </el-dialog>
</template>
<style scoped>
.brand {
  justify-content: flex-start;
  height: auto;
  margin: 12px 0;
}
p {
  margin: 16px 0;
  line-height: 1.8;
}
</style>

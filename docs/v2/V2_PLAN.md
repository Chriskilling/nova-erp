# V2 工作分解
01 数据层迁移及审计历史问题 → 02 导航页签 → 03 工作台与个人资料 → 04 组织、权限与范围 → 05 商品与 SKU → 06 多仓余额流水 → 07 单级审批 → 08 采购与供应商 → 09 销售退货与客户 → 10 消息与审计 → 11 报表 → 12 样本和响应式 → 13 回归 → 14 独立素材与交付。按依赖先做 01、06–09 的事务模型，再接页面。每阶段用领域或浏览器用例核验，原测试保留。禁改旧素材和远程发布。

## 接续与验收

- 开发目录为 projects/nova-erp。保留原有未提交工作，禁止清库、上传、推送和公网部署。演示回归使用 Playwright 的独立浏览器上下文。
- 01 先核对 storage、validate 和 v2/transactions.test.ts。02–05 看 Workspace、Home、Directory、views 与 import。06–10 核对 flow、commands、access 和 DocumentSheet。11 复核 Reports 中时区与金额。12 的样本在 mock/seed 和 v2/demo。
- 13 按 V2_ACCEPTANCE 执行。14 更新 portfolio/v2，禁止覆盖 V1 截图。优先查 V2_PROGRESS 末尾的最新矩阵和 V2_FINAL_REPORT 的限制。更新后以实测为准。

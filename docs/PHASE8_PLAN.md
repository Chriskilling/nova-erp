# Nova ERP 第八阶段实施计划

基线 eac8c8f。沿用现有 Vue、严格 TypeScript、Element Plus、Axios 模拟命令、单仓业务快照。统一以本机独立浏览器上下文验收，不改写用户数据。阶段结果按执行顺序追加。无远程提交、后端或公网部署。

| 阶段 | 需求和实现方式 | 主要文件 | 验收条件 |
| --- | --- | --- | --- |
| 8.1 | 本地 XLSX 模板、选择与拖入、解析、逐字段校验、分页预览、错误回写、有效行确认、事务提交与结果。复用现有 Excel 库，重新核验 SKU 后一次保存 | src/import、domain/commands.ts、views/Business.vue、tests/excel* | 真实文件正常、异常和 1000 行，前导零、失败回滚、库存流水与权限均可核对 |
| 8.2 | 列表及详情共用订单快照与 A4 分页版面，提供缩放、原生打印与本地 PDF | src/print、views/BusinessForm.vue、Detail.vue、domain/model.ts | 1/10/30/100 行及中英文、暗色、大额、取消和长名称，下载后检查页数及渲染 |
| 8.3 | 在 DataTable 上增加泛型列、插槽、排序、选择、列宽顺序与固定、全屏和密度，四个业务列表共用，按用户及页面持久化 | src/components/DataTable.vue、src/table、views/Business.vue、docs/TABLE_COMPONENT.md | 隐藏保护、拖动、固定、刷新、还原和配置隔离通过，原权限与选择不回归 |
| 8.4 | Chrome 实测、类型检查、单元测试、构建与预览，测量大文件、首屏和滚动区域 | tests、docs/screenshots/phase8、docs/PHASE8_REPORT.md | 三档分辨率、双语与主题、新旧用例通过，保留实测结果及限制 |

## 执行记录

起始状态为 8.1 进行中，8.2–8.4 待执行。第七阶段基线构建 dist/assets 合计 1,598,865 B，入口 565.96 kB，gzip 201.54 kB。

### Phase 8.1 · 已完成

复用 write-excel-file、read-excel-file 和 fflate 实现双语模板、错误回写、预览与批量期初记账。测试发现空字段格式与列表路由重挂载问题，已修复。npm run typecheck、13 项独立测试、tests/phase8-excel.mjs 通过。Chrome 实测 1000 行预览约 166 ms，16 ms 采样最大间隔 29.2 ms。4 条混合有效行与另 1000 条均在刷新后核对商品及流水。

### Phase 8.2 · 已完成

src/print 共用分页坐标，SVG 预览、打印 CSS、按需生成可搜索 PDF。新增订单备注、制单人与联系方式快照，限制客户信息及打印下载权限。发现 Noto Sans SC 短偏移缺字并修复单次子集字节对齐。类型检查及 18 项测试通过。实际下载 1/10/30/100 行分别为 1/1/2/7 页，用 PDF.js 核对商品编号、重复表头、总金额、签收与取消状态，Poppler 检查中文与长名渲染，另核对 10/100 行原生打印输出。

### Phase 8.3 · 已完成

DataTable 在保留旧插槽模式的基础上接入四页泛型表格，列定义、工具栏、配置恢复与样式分离，文档见 docs/TABLE_COMPONENT.md。类型检查和 21 项独立 Vitest 通过。Chrome 实测列拖动、隐藏、右固定、宽度、多选保持、排序、分页、全屏、Esc、刷新、用户与页面隔离、恢复默认。

### Phase 8.4 · 已完成

生产构建及预览完成。类型检查、项目 22 项 Vitest、原端到端与第七阶段回归、第八阶段四组 Chrome 用例、子目录刷新通过。1000 行预览 228 ms，错误表修正后 5 行重导成功。三档中英文和明暗布局通过。10 张实机图见 docs/screenshots/phase8/，测量口径、限制和复验步骤见 docs/PHASE8_REPORT.md。

# V2 进度
01 进行中。已查阅文档、model、commands、validate、store、router 和历史测试。F01 合并数量、F02 状态链和 SKU、F03 会话异常在现有源码已有保护，待回归。已建 docs/v2；尚未写入业务模块。无已运行失败用例。下一步实现迁移、库存与单据事务。已知限制为 V1 用例依赖固定数量和首屏概览。

01 数据层初版、06–09 事务内核完成。src/v2/{schema,access,storage,flow,demo,commands}.ts、domain、api、store、validate、tests/v2/transactions.test.ts 已写。Vitest 4/4 通过，修复种子流水时间交叉。第一次类型检查图标与未使用导入已改，待复验。当前开发 02–03 导航、首页及 06–09 页面；未接入的模块见 V2_PLAN。下一步接入单据大抽屉和审批台。已知问题为缓存与旧路由行为待回归。

02–03、04 组织表单、06–11 首轮页面已接入。Workspace、Home、Orders、DocumentSheet、Directory、Events、Reports、Ledger、ui.scss 及 App、Users、Roles、Settings 已写。smoke 在 dev 5192 打开九页，修复 defineProps 宏使用和图标后无控制台错误；类型通过。当前 05/09 接入 V1 表单、分仓与客户。下一步开发商品详情与库存筛选，再用 Playwright 走审批收货。未验收部分包括浏览器回归、权限隔离与报表复算。

05–12 已接通商品、销售、收货、退货、资料、消息和报表。BusinessForm、Business、ProductInfo、Detail、v2/validate.ts、mock/seed.ts、tests/v2/{business,visual,smoke}.mjs 已写。开发 Chrome 跨五角色建单分收和销售发货通过，原 e2e、phase7、phase8 UI 及四组事务测试通过。已修复迁移前鉴权、配额错误与低高度列设置。新数据 150 SKU / 320 销售单 / 100 采购单，旧回归样本数量断言按新基数精确更新。当前做 13 生产与数据边界回归，14 截图、README 和报告待交付。已知需加强审批可见性与快照异常测试。

13 回归进行中，14 已首拍 portfolio/v2/screenshots。前轮实测列设置在 1280×720 越界，调整 src/table 后 test:phase8 三档通过。扩展导入已加 tests/v2/transactions.test.ts 并验证广州期初。采购打印发现提示遮挡及合计缺失，审批标签被隐藏但仍在 DOM，跟进前误选了隐藏的通知按钮。已修 DocumentSheet、ui.scss、Orders、details 脚本、身份切换和未保存保护。下一步重跑完整 V2、旧流程、生产子目录与截图；报告和作品说明尚未完成。

## 最终回归与交付矩阵

交接检查确认上次停在 13 回归与 14 整理。已读取 V2 文档及工作树，未清理既有未提交内容。下表路径默认相对 src/v2。已完成 01–12，13 在复核最新构建，14 的作品、双语 README 和图库已落盘。下一步核对最终六档输出及报告。

|阶段|任务与已完成文件|验证结果|余项或后续维护|
|---|---|---|---|
|01|storage、access、validate、api、store、mock 迁移备份和快照复验|损坏、写失败保留原值和重试通过|多窗口写入需要服务端并发控制|
|02|App、Workspace、router、sections 页签菜单与全局搜索|角色换页、关闭其他、刷新缓存、滚动恢复 144px 通过|新增路由同步注册权限|
|03|Home、Trend、views/Settings 个人与工作台|Chrome 角色切换、首屏图表、快捷入口检查通过|新增待办沿用投影|
|04|Users、Roles、Directory、hierarchy 组织与菜单字典|跨部门范围、直属及深层分支、循环检测、菜单权限树通过|自定义角色组合未穷举|
|05|BusinessForm、ProductInfo、import 组合和分仓模板|组合生成、13 列广州期初和旧 Excel 通过|旧统计大类继续兼容|
|06|domain/commands、flow、Business 多仓操作|三仓 150 SKU 逐一对账，C、D 通过|实盘冲突须重核|
|07|flow、Orders、DocumentSheet 和 validate 审批轮次|自审、重复审批、驳回重提、撤回、历史损坏通过|单级规则|
|08|Directory、Orders、Events 供应商采购及退供|B、退供上限、采购打印检查通过|纸质输出未实测|
|09|Detail、Business、domain、flow 销售履约与跟进|A、E、F 及报表差额通过|无资金流|
|10|commands、store、Events 消息审计|用户已读隔离、失败摘要、成功收货追踪通过|失败事件仅当前运行会话|
|11|Reports、Ledger、grid 四报表|reconcile.mjs 独立复算 16 个指标通过|未穷举所有日期筛选组合|
|12|demo、mock/seed、ui.scss、table 样本与视觉|修正仓库误标与低屏列设置，旧 UI 三档通过|演示记录名称保留原语言|
|13|tests/v2、tests/browser、recovery、phase7、phase8|类型、构建、33 项项目单测、旧浏览器及静态子目录通过|最终矩阵见下文|
|14|portfolio/v2、README.md、README.en.md、docs/v2|图库切换、浏览器加载、键盘查看通过|补齐最终验收结论|

已修复的失败包括初次类型检查、错误销售基线、隐藏的审批入口、消息定位、列面板越界、采购打印缺合计与提示遮挡。新增审批历史重放、非调拨单目的仓清理、跟进和收货未保存提醒。现有工作区含前序审查和作品素材，禁止对目录整体还原。

## 13–14 验收结束

01–14 的本地演示开发、测试和交付整理已结束。最新工作是 src/v2/hierarchy.ts、Directory、Users 递归部门筛选及菜单树、页签滚动留白、tests/v2/reconcile.mjs 复算、tests/v2/gallery.mjs 图库校验与报告。原工作区未提交改动仍保留，未推送、未部署。没有待补的本地交付文件。

类型和生产构建通过，npm run test 41/41，限定 tests 33/33，含 V2 11 项。test:e2e、test:phase8、test:v2、phase7、smoke、subpath 和独立复算通过。最后一次样式调整后重跑六档四模式，192 次核心页访问及活动页签遮挡检查均通过。修复图库默认图标 404 后复测 24 张 2880×1800 图、键盘与语言切换，控制台无错误。无尚未修复的失败用例。详见 [最终报告](V2_FINAL_REPORT.md)。

复现入口为 V2_ACCEPTANCE.md。本地服务使用 5192、4192、4290。待后续商业项目接入的内容包括真实身份、服务端事务、并发隔离及持久审计。未验证真实打印机和非 Chrome 浏览器。新增需求从本次交付状态继续，不要重建数据或覆盖历史素材。

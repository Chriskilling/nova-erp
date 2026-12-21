# 复审记录
main 725e1c1，原未跟踪 PROJECT_AUDIT.md、audit-screenshots/ 保留。Node v22.23.4 / npm 10.9.9。历史审计以单仓为主，V2 已有状态链、迁移备份、库存守恒及分角色路由。原脚本见 package.json。
|优先级|位置与发现|处置及验证|
|---|---|---|
|P1|api.ts、store.ts、main.ts 整库写入无锁，登录审计另写|同源锁与修订检测，双页重复提交|
|P1|storage.ts、App.vue 读取异常无法区分，重置范围不足|错误分类、保留原文、校验预览与确认，故障注入|
|P1|validate.ts 未校验消息接收者、部分关联与字段|补强结构和引用，损坏备份拒绝|
|P2|Login、Users、Roles、Settings、App、locales 文案分散、固定身份|身份服务、角色面板、环境说明，双语验收|
|P2|demo.ts 采购到货时间偏早，commands.ts 分仓预警与首页总量混用|调整新库日期、统一总量，核对列表|
|P2|api 固定等待、access 和 validate 重复查找、Business 查询耦合|抽取查询、索引化、计时复测|
|P2|README 历史混排、缺 CI 和许可证|归档、最小权限工作流，许可保留待定|

## 实施中补充
- P1 · v2/storage.ts 旧客户 ID 不一定为 C 加数字。迁移时保留原联系人，单测加入非数字 ID 和重复读取。
- P1 · v2/demo.ts 移动已部分收货采购时间会破坏余额顺序。恢复已执行记录的时间关系，构造新库再逐仓回放。
- P2 · main.ts 按需加载时遗漏 radio-button 与 radio-group，引入专用 CSS。About.vue 与 DataManagement.vue 调整品牌间距和预览高度，复看截图 03、16、17、18。
- P2 · vite.config.ts 整组 Element Plus 拆包增大初始传输。撤回该实验，对比入口及依赖合计。剩余体积警告和正式验证结果见 FINAL_REPORT.md。

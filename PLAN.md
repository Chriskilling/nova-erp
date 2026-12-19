# Nova ERP 开发计划与技术方案

当前为方案评审稿。以 [PRD](PRD.md) 的 R1–R8 为验收索引。第一阶段结束后暂停，用户确认后才初始化应用。

## 分层与技术选择

Vue 3 单文件组件与 Composition API，TypeScript strict，Vite，Vue Router 哈希路由，Pinia，Element Plus，SCSS，Axios，ECharts 按需加载。哈希路由便于在普通静态主机刷新深层链接。Vite base 随部署子路径配置。使用 npm 锁文件固定依赖，实施时记录实际 Node 与 npm 版本。

| 拟建目录（src 下） | 职责与约束 |
| --- | --- |
| layouts、router | 导航框架、静态公共路由、按菜单权限注册业务路由、403 和 404 |
| views、components | 按业务域组织页面。SearchForm 统一查询和重置，DataTable 处理分页与选择，BusinessDialog 负责校验与提交状态，PermissionButton 接收权限码。业务字段由插槽和具体表单管理 |
| composables、stores | useList 管理筛选、分页和过期请求。Pinia 保存会话、权限与偏好，业务数据以接口返回为准 |
| api、types | Axios 实例、分域请求和共享 DTO。统一超时、错误码、语言映射，页面不访问存储 |
| mock、domain | Axios 自定义 adapter 分派请求，模拟延迟和错误。纯函数处理金额、状态、库存及统计，仓储负责持久化和种子数据 |
| styles、locales、utils | 主题变量、中英文词条、日期货币格式与按需加载的导出工具 |

中英文建议使用 vue-i18n，同步 Element Plus locale。枚举存稳定编码，切换语言更新导航、校验、图表与导出列头，用户输入保持原文。Excel 模块仅在第三阶段评估浏览器兼容性、许可与包体后选用支持写入真实 XLSX 的库，暂选 ExcelJS。

## 数据与接口契约

| 实体 | 核心字段与关系 |
| --- | --- |
| Product | id、sku、name、categoryId、imageKey、priceFen、stock、threshold、status |
| Customer | id、name、phone、email、createdAt。通过 customerId 反查订单 |
| Order / OrderLine | id、number、customerId、customerName、status、events、lines、totalFen。行含 productId、sku、name、categoryId、priceFen、qty |
| StockMovement | id、productId、type、delta、before、after、orderId?、source、reason、actorId、createdAt |
| User / Role | id、昵称、头像键、启用状态、roleId。角色保存 id、名称、菜单码及操作码，无密码字段 |

- 列表 GET /api/products、/customers、/orders、/inventory、/movements 接收 page、pageSize 和模块筛选，返回 items、total。详情按 id 获取，新增 POST、编辑 PATCH、删除 DELETE。商品批删 POST /api/products/batch-delete。用户与角色沿用相同约定。
- POST /api/inventory/movements 处理手工出入库，POST /api/orders/:id/ship、/complete、/cancel 表达状态变更。GET /api/dashboard?days=30 读取同一数据源聚合。POST /api/demo/session 只传演示身份标识，POST /api/demo/reset 重建数据。
- 模拟 403、404、409（库存、状态或引用冲突）、422（字段错误）和存储失败。返回 code、messageKey、可选字段明细。写入不自动重试。后续替换 adapter 与 baseURL 即可对接同契约服务，认证授权、幂等与事务需服务端重新落实。
- LocalStorage 分 nova.db.v1、nova.session.v1 和 nova.prefs.v1。首次以当天为基准生成覆盖 90 天的虚构样本，目标 60 个 SKU、40 位客户、180 笔订单，含取消、缺货及边界数据。用期初与流水推导库存，避免独立随机总数。
- 单标签页写入为首版范围。串行读取最新业务快照，在副本上检查权限、状态、数量和关联，一次 setItem 写入含流水的整份业务数据，成功后刷新受影响的列表、详情及概览。写入失败保留原数据与表单。结构损坏或版本未知时提示并提供确认重置，禁止静默覆盖。多标签页监听 storage 提醒刷新，不承诺并发一致性。
- 路由表维护菜单码和懒加载映射。登录、刷新、切换角色或保存权限时移除旧动态路由，按新权限 addRoute，重新校验当前地址并清除越权缓存。无权时跳首个可访问页，空角色保留个人设置。操作码如 orders.ship，按钮和 Mock 处理器共同校验。树选操作自动补选页面，取消页面同时清除子操作。

## 资产核验与复用决策

启动时仅有根目录 AGENTS.md，已采用其目录、技术偏好、只读约束与验收流程。本阶段补建工作区 TECH_ASSETS.md。未发现 reference-projects，无法核实旧项目具体实现、许可和兼容性。当前确认可直接移植的旧代码为零。以下为候选检索清单，不能视为已有资产清单。

| 优先级与候选 | 核验要点 | 通过后采用方式 / 缺失时方案 |
| --- | --- | --- |
| P0 请求封装 | Axios 版本、拦截器、取消请求、真实域名或令牌耦合 | 提取错误映射思路，独立实现 adapter 和 DTO |
| P0 列表与表单 | Vue 3、严格类型、分页回退、插槽、加载和校验 | 用商品页验证后推广到客户和订单。缺失时轻封装 Element Plus |
| P1 主题、布局与国际化 | 暗色变量、缩放、键盘操作、中英文长度 | 采用兼容的变量映射和折叠逻辑，按 DESIGN 自建视觉与词条 |
| P1 图表 | resize、销毁、空数据与暗色响应 | 复用生命周期处理模式，自写聚合及 ECharts 配置 |
| P1 权限 | 动态路由注销、刷新恢复、操作码粒度 | 参考路由过滤逻辑，自建角色矩阵与守卫 |
| P2 导出 | XLSX 格式、文本安全、许可和体积 | 通过样表回读后接入独立工具，否则用已评估的写入库 |

取得清单后先读索引，再只读定位相关文件。逐项记录来源路径、使用授权、依赖差异、验证用例和采纳结论至 PROGRESS。授权不明时不复制源码、素材或数据。库存事务、订单规则、虚构样本和品牌视觉独立设计，不拼接旧项目。

## 实施顺序与退出条件

| 阶段 | 范围 | 阶段验证 |
| --- | --- | --- |
| 1 方案 | 四份文档、业务假设与复用决策 | 检查 R1–R8 覆盖和引用，提交评审，等待确认 |
| 2 基础与首页 | R1、R2，脚手架、主题、语言、布局、数据仓储和聚合 | npm install、npm run dev、类型检查与构建。浏览器验证登录退出、刷新、图表筛选及平板布局 |
| 3 核心业务 | 依次 R3、R4、R6、R5，补齐首页跳转与联动 | 执行 PRD 示例、缺货整单回滚、重复发货、取消、删除保护、分页及 Excel 回读 |
| 4 权限与设置 | R7、R8，接通各模块权限 | 三角色逐一验证菜单、直达、按钮、刷新、切换、偏好和重置 |
| 5 回归与优化 | 全模块，补自动化测试和界面修正 | 用 Vitest 验证领域规则，真实浏览器操作检查控制台、双语、明暗、768/1024/1440 宽度、空态与失败恢复 |
| 6 交付 | README、项目展示路径、截图、静态部署配置 | 干净安装后运行 npm run typecheck、npm run test、npm run build 和 npm run preview，验证 dist 子路径刷新与资源加载。未经确认不外部发布 |

每阶段更新 [进度](PROGRESS.md)，记录实际命令、结果、问题与 Git 提交。发现跨阶段依赖时先完成最小可验证闭环，重大架构变更另行确认。

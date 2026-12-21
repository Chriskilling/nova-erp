# Nova ERP 2.2

[English](README.en.md) · [验收记录](docs/v2.2/ACCEPTANCE.md) · [交付报告](docs/v2.2/FINAL_REPORT.md) · [更新日志](CHANGELOG.md)

一套可以在浏览器里走完采购、仓储、销售和退货流程的多仓进销存前端。以虚构的星澜商贸为例，用六种岗位核对同一笔业务从申请到报表的变化。

![Nova ERP 工作台](docs/screenshots/v2.2/04-workbench.png)

[本地商业介绍页](http://127.0.0.1:5291/#/showcase) · [操作视频](portfolio/video/nova-v2.2.mp4) · [部署手册](docs/v2.2/DEPLOYMENT.md) · [Spring Boot 接入](docs/v2.2/BACKEND_INTEGRATION.md)

本地链接需先按下文启动。尚未发布公网。进入工作台后点击**体验指南**，可任选一分钟概览、采购入库或销售发货。英文直达在 #/showcase 或 #/login 后添加 ?lang=en。上线后通过 VITE_PUBLIC_SITE_URL 配置实际地址，其他公开配置见 .env.example。自定义 Chrome 路径可设置 BROWSER_PATH。

## 业务与交互

- 商品、规格、供应商与客户档案，支持 Excel 预检、错误行修正和批量导入。
- 采购分批收货、销售发货与完成、双向退货、跨仓调拨、盘点差异和审批记录。
- 岗位待办与消息直达筛选列表。库存预警默认按 SKU 总库存计算，选仓后按分仓余额计算。
- 可保存列宽、排序布局和密度，支持全屏、多页 PDF、打印及中英文和明暗主题。[查看界面](docs/screenshots/v2.2/)

~~~mermaid
flowchart LR
  A[采购申请] --> B[主管审批] --> C[分批收货] --> D[仓库库存]
  D --> E[销售发货] --> F[确认完成] --> G[销售报表]
  F --> H[退货审批] --> I[确认退货] --> D
  I --> G
~~~

## 架构

Vue 3、严格 TypeScript、Vite、Pinia、Vue Router、Element Plus、ECharts 和 Axios。动态路由和本地权限投影控制可见内容，校验通过后写入完整快照。

~~~mermaid
flowchart LR
  UI[Vue 页面] --> S[Pinia 与类型化查询]
  S --> A[Axios 本地适配器]
  A --> L[Web Locks 与修订检查]
  L --> C[领域命令与校验] --> DB[(localStorage)]
  DB --> P[按身份投影] --> UI
~~~

## 快速开始

使用 Node 22.23+ 的 22.x、npm 10 和现代 Chrome。进入仓库根目录运行以下命令。

~~~sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5291 --strictPort
~~~

打开 [本地应用](http://127.0.0.1:5291/)。公开体验账号为 **admin / nova2026**。可一键进入管理员工作台，或选择采购员、审批主管、仓管员、销售员和观察员。头像菜单可切换用户。

建议用采购员建单，主管审批，仓管员分两次收货。销售员创建订单，仓管员发货，销售员确认完成并申请退货。用管理员对照库存流水与净销售额，观察员可查看授权范围内的指标。

## 数据边界

**仅限虚构资料。请勿输入真实凭证或敏感业务信息。** 登录和权限均为本地模拟，没有服务端认证授权、租户隔离、多人并发保障或远程备份。记录保存在当前浏览器配置文件，同协议、域名和端口的页面共享，切换端口或清理站点数据会影响可见记录。

首次打开空库或确认重置时按当前日期生成样本。V1 先备份再升级，V2 可直接读取。管理员在系统设置导出 JSON、核对数量后恢复或重置，覆盖前请自行保管备份。标准备份不含员工电话、上次登录或会话。无 Web Locks 时禁止业务写入。大体量数据受浏览器配额和同步读写限制。

## 测试和静态部署

停止同端口的开发服务后运行以下命令。

~~~sh
npm run typecheck
npm test
npm run build
npm run benchmark
npm run preview -- --host 127.0.0.1 --port 5291 --strictPort
~~~

保持预览运行，在另一 PowerShell 终端运行浏览器回归。测试创建临时上下文。

~~~powershell
$env:BASE = 'http://127.0.0.1:5291/'
npm run test:e2e
npm run test:phase8
npm run test:v2
npm run test:v21
npm run test:v22
npm run shots:v22
~~~

部署时完整保留 dist 目录内的相对路径、字体与动态模块，将其内容放入 HTTPS 站点根目录或 /nova/。使用 Hash 路由，例如 /nova/#/orders/SO-260918。使用本地 HTTP 预览时请用回环地址。

## 目录与后续计划

- src/views、src/components 和 src/table 包含业务页面、表单和表格。
- src/domain、src/v2 和 src/mock 包含领域命令、扩展业务、校验和样本。
- tests 包含 Vitest 与 Playwright 脚本。[历史版本说明](docs/history/README.md)和[原作品集](portfolio/v2/README.md)保留。

后续可逐步接入 Spring Boot 会话、授权、分页查询、数据库事务和备份恢复。详见[贡献指南](CONTRIBUTING.md)。

## 许可证

仓库尚未指定项目许可证。使用或分发前请联系所有者确认授权，第三方依赖和字体遵循各自许可。

# Nova ERP V2.2 Commercial Showcase Edition

**结论**　具备作为个人前端作品展示的条件。V2.1 保留于 main 和 backup/v2.1，V2.2 在 feature/v2.2 独立开发，尚未部署。公开前需确认源码与字体分发范围，部署并验证正式 URL。

1. **原有问题**　[基线](BASELINE.md)中，登录提前加载 fontkit，工作台指标缺乏主次，待办缺少业务上下文，作品介绍与当前应用分离。
2. **新增能力**　独立双语介绍页、分辨率自适应图库、双入口登录、三条可退出指南、公开配置和手动部署流程。
3. **视觉**　保留品牌插画，调整登录表单、主要与次要指标、图表、表格工具栏、库存状态、暗色与小屏排版。
4. **交互**　工作台待办关联单号、交易方或仓库、数量、金额与状态。低频操作收进菜单。指南提供岗位跳转，采购申请人与审批人分离。新库按接收人保留至多五条未读，旧库保持原状态。
5. **作品页**　生产预览 [中文](http://127.0.0.1:5323/#/showcase) · [English](http://127.0.0.1:5323/#/showcase?lang=en)。页底使用作者 GitHub 主页。登录见 [ERP](http://127.0.0.1:5323/#/login)。
6. **核心业务**　采购员申请 100 件，主管审核，仓管分收 60 与 40 件。刷新后累计 +100。销售同商品 3 件，发货后净增 97，完成后报表销售额增加对应订单金额。已核对流水与审计。
7. **测试**　44 项单测、类型检查、生产构建、V2、V2.1、V2.2、E2E、Phase 8 和截图脚本已通过。范围与限制见[逐项验收](ACCEPTANCE.md)。
8. **性能**　登录解码资源 1,535,670 → 783,204 B，独立作品页 200,912 B。双语图库令总体积上升，首次 PDF 增量约 11.70 MB。[测量口径与回退](PERFORMANCE.md)。
9. **移动端**　九种视口检查，手机采用折叠筛选、表格内滚动、分栏指标和独立导航。另测英文深色。实机兼容性仍需真机测试。
10. **兼容性**　沿用 nova.db.v1 与扩展版本 2。旧版快照五轮检查，不自动重建用户库。新种子仅用于新环境和明确确认后的重置。重置前请先导出备份。
11. **主要文件**　入口为 index.html、src/start.ts、main.ts、publicConfig.ts、env.d.ts、.env.example、router.ts、store.ts 与 auth.ts。作品页在 src/showcase 与 public/showcase。界面涉及 App.vue、views/Login、Dashboard、Business，components/Guide、About、DataTable、SearchForm，v2/Home、Workspace、Ledger、Reports、ProductInfo 和 polish.scss。业务涉及 v2/tasks、demo、storage、commands、mock/seed、domain/model、services 和 table/businessColumns。工程涉及 package.json、tsconfig.json、vite.config.ts、tests/v22、tests/subpath.mjs 与历史浏览器脚本。交付含双语 README、CHANGELOG、.github/workflows/deploy-pages.yml、[截图](../screenshots/v2.2/)、[录像](../../portfolio/video/nova-v2.2.mp4)、[分镜](DEMO_VIDEO_SCRIPT.md)、[中文文案](../../portfolio/PROJECT_ZH.md)、[英文文案](../../portfolio/PROJECT_EN.md)、[服务边界](../../portfolio/SERVICES.md)。
12. **运行**　Node 22.13+，在项目目录执行下方命令。可用 admin / nova2026、管理员快捷体验或六种角色。
13. **部署**　仅托管 dist 内容，使用 HTTPS。Pages 工作流须手动触发，预期路径 /nova-erp/。配置变量、其他托管与回滚见[部署手册](DEPLOYMENT.md)。
14. **已知问题**　主模块和 fontkit 超过 500 kB。扩容样本刷新变慢。英文界面保留中文主数据，人民币计价。无项目 LICENSE，第三方依赖遵守各自许可。
15. **未完成范围**　未公开发布，未实际运行云端 Actions。未验证跨引擎与真机。录像为自动化无声演示。
16. **后端建议**　先确定 Spring Boot DTO 与分页契约，再接入服务端会话与授权，最后按业务域迁移审批、库存事务和审计。[接入路线](BACKEND_INTEGRATION.md)。

~~~powershell
npm ci
npm run typecheck
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 5323 --strictPort
~~~

另开 PowerShell，确保预览端口一致。BROWSER_PATH 可指向本机 Chrome，CHANNEL 可指定兼容浏览器通道。

~~~powershell
$env:BASE = 'http://127.0.0.1:5323/'
npm run test:v21
npm run test:v2
npm run test:v22
node tests/v22/mobile.mjs
npm run test:e2e
npm run test:phase8
npm run shots:v22
~~~

开发调试可用 npm run dev。重制网站图库时先将 FFMPEG 环境变量指向可用的 ffmpeg 可执行文件，执行 npm run shots:v22 -- --assets，重新构建后再拍摄正式截图。该步骤会替换 public/showcase 内同名图片。

# Nova ERP 第十阶段 · 作品集验收

## 交付情况

全部五个子阶段、独立本地预览和素材检查已完成。项目为个人前端演示，界面、录像和海报均基于现有程序及演示数据。未改 ERP 源码、登录、业务路由、生产依赖或部署说明。未执行 GitHub 托管、推送、外部平台发布、公网部署或付费调用。

| 交付 | 结果 |
| --- | --- |
| 产品截图 | 28 张 PNG。中文 16、英文 9、深色 3。Chrome 独立上下文，1440×900，DPR 2，输出 2880×1800 |
| 宣传图 | 16 张 PNG。中文英文各 8，1920×1080。主题为封面、概览、商品、库存、订单、表格、权限、双语主题 |
| 操作实录 | [nova.mp4](../portfolio/video/nova.mp4)，82.00 秒、1920×1080、25 fps、H.264 High、yuv420p、无音轨，6,135,709 字节。16 段中文字幕，另存 SRT 和分镜 |
| 平台文案 | 中文 YUANJISONG（三种篇幅）、PROGRAMMER_INN、XIANYU；英文 UPWORK、FIVERR。均在 [copywriting](../portfolio/copywriting/) |
| 技术资料 | [14 个技术案例](../portfolio/technical/TECHNICAL_HIGHLIGHTS.md)、[20 道面试题](../portfolio/technical/INTERVIEW.md) |
| 预览站 | [本地首页](http://127.0.0.1:4290/)，独立页面，技术栈、功能展示、视频、双语导航、分类画廊及放大浏览 |
| 源文件 | [使用说明](../portfolio/README.md)、[素材索引](../portfolio/gallery.json)、[脚本](../portfolio/scripts/)、[模板](../portfolio/templates/) |

## 如何预览和复验

在项目根目录运行 `node portfolio/scripts/serve.mjs`，浏览器打开 http://127.0.0.1:4290/ 。已启动时直接访问即可。另开终端运行 `node portfolio/scripts/verify.mjs`。完整重拍、编码及检查步骤见作品集 README。

- 实看截图与中英海报，修正 A4 缩放、角色选中、背景高度、标题换行与库存选区。库存画面筛出缺货与低库存行。catalog 按 PNG 文件头验证全部 44 张的像素。
- 实录使用混合工作簿。期初 12 件加 3 件，创建订单后断言 15 件，发货后断言 5 件，并确认 PDF 下载无失败。FFmpeg 解码抽查画面，核对时长、编码、分辨率和无音轨。
- Playwright 在 1440×900、768×900、390×844 通过页面宽度、语言、画廊、对话框翻页、Esc 关闭、视频播放及跳转检查。桌面与手机首屏另做目视检查。
- npm run build -- --outDir .temp/phase10-dist 通过，包含 vue-tsc 类型检查。assets 13,425,990 字节，与第八阶段一致，未发现海报、截图或视频。保留已有大块告警。本阶段未重跑整套 ERP 领域回归。

## 范围及后续

无未生成的必需素材。英文界面的示例商品及客户名保留原文，视频为中文字幕。权限与登录均在前端模拟。手机检查使用 Chrome 仿真视口，未覆盖真机 Safari 或第三方平台转码。没有可公开访问的网址。对外使用前按平台限制选择图片和视频，替换或移除猿急送演示地址占位符。界面调整后可用脚本重新拍摄，复核海报局部放大选区。

## 实际文件清单（相对 portfolio）


- [copywriting/FIVERR.md](../portfolio/copywriting/FIVERR.md)
- [copywriting/PROGRAMMER_INN.md](../portfolio/copywriting/PROGRAMMER_INN.md)
- [copywriting/UPWORK.md](../portfolio/copywriting/UPWORK.md)
- [copywriting/XIANYU.md](../portfolio/copywriting/XIANYU.md)
- [copywriting/YUANJISONG.md](../portfolio/copywriting/YUANJISONG.md)
- [gallery.json](../portfolio/gallery.json)
- [index.html](../portfolio/index.html)
- [nova.svg](../portfolio/nova.svg)
- [posters/en-US/01-cover.png](../portfolio/posters/en-US/01-cover.png)
- [posters/en-US/02-dashboard.png](../portfolio/posters/en-US/02-dashboard.png)
- [posters/en-US/03-products.png](../portfolio/posters/en-US/03-products.png)
- [posters/en-US/04-inventory.png](../portfolio/posters/en-US/04-inventory.png)
- [posters/en-US/05-orders.png](../portfolio/posters/en-US/05-orders.png)
- [posters/en-US/06-table.png](../portfolio/posters/en-US/06-table.png)
- [posters/en-US/07-permission.png](../portfolio/posters/en-US/07-permission.png)
- [posters/en-US/08-theme.png](../portfolio/posters/en-US/08-theme.png)
- [posters/zh-CN/01-cover.png](../portfolio/posters/zh-CN/01-cover.png)
- [posters/zh-CN/02-dashboard.png](../portfolio/posters/zh-CN/02-dashboard.png)
- [posters/zh-CN/03-products.png](../portfolio/posters/zh-CN/03-products.png)
- [posters/zh-CN/04-inventory.png](../portfolio/posters/zh-CN/04-inventory.png)
- [posters/zh-CN/05-orders.png](../portfolio/posters/zh-CN/05-orders.png)
- [posters/zh-CN/06-table.png](../portfolio/posters/zh-CN/06-table.png)
- [posters/zh-CN/07-permission.png](../portfolio/posters/zh-CN/07-permission.png)
- [posters/zh-CN/08-theme.png](../portfolio/posters/zh-CN/08-theme.png)
- [README.md](../portfolio/README.md)
- [screenshots/dark/02-dashboard.png](../portfolio/screenshots/dark/02-dashboard.png)
- [screenshots/dark/07-inventory.png](../portfolio/screenshots/dark/07-inventory.png)
- [screenshots/dark/09-order-management.png](../portfolio/screenshots/dark/09-order-management.png)
- [screenshots/en-US/02-dashboard.png](../portfolio/screenshots/en-US/02-dashboard.png)
- [screenshots/en-US/03-product-management.png](../portfolio/screenshots/en-US/03-product-management.png)
- [screenshots/en-US/05-excel-import.png](../portfolio/screenshots/en-US/05-excel-import.png)
- [screenshots/en-US/07-inventory.png](../portfolio/screenshots/en-US/07-inventory.png)
- [screenshots/en-US/09-order-management.png](../portfolio/screenshots/en-US/09-order-management.png)
- [screenshots/en-US/11-order-detail.png](../portfolio/screenshots/en-US/11-order-detail.png)
- [screenshots/en-US/12-order-print.png](../portfolio/screenshots/en-US/12-order-print.png)
- [screenshots/en-US/14-role-permission.png](../portfolio/screenshots/en-US/14-role-permission.png)
- [screenshots/en-US/15-table-settings.png](../portfolio/screenshots/en-US/15-table-settings.png)
- [screenshots/zh-CN/01-login.png](../portfolio/screenshots/zh-CN/01-login.png)
- [screenshots/zh-CN/02-dashboard.png](../portfolio/screenshots/zh-CN/02-dashboard.png)
- [screenshots/zh-CN/03-product-management.png](../portfolio/screenshots/zh-CN/03-product-management.png)
- [screenshots/zh-CN/04-product-edit.png](../portfolio/screenshots/zh-CN/04-product-edit.png)
- [screenshots/zh-CN/05-excel-import.png](../portfolio/screenshots/zh-CN/05-excel-import.png)
- [screenshots/zh-CN/06-excel-validation.png](../portfolio/screenshots/zh-CN/06-excel-validation.png)
- [screenshots/zh-CN/07-inventory.png](../portfolio/screenshots/zh-CN/07-inventory.png)
- [screenshots/zh-CN/08-inventory-history.png](../portfolio/screenshots/zh-CN/08-inventory-history.png)
- [screenshots/zh-CN/09-order-management.png](../portfolio/screenshots/zh-CN/09-order-management.png)
- [screenshots/zh-CN/10-order-create.png](../portfolio/screenshots/zh-CN/10-order-create.png)
- [screenshots/zh-CN/11-order-detail.png](../portfolio/screenshots/zh-CN/11-order-detail.png)
- [screenshots/zh-CN/12-order-print.png](../portfolio/screenshots/zh-CN/12-order-print.png)
- [screenshots/zh-CN/13-customer-management.png](../portfolio/screenshots/zh-CN/13-customer-management.png)
- [screenshots/zh-CN/14-role-permission.png](../portfolio/screenshots/zh-CN/14-role-permission.png)
- [screenshots/zh-CN/15-table-settings.png](../portfolio/screenshots/zh-CN/15-table-settings.png)
- [screenshots/zh-CN/16-system-settings.png](../portfolio/screenshots/zh-CN/16-system-settings.png)
- [scripts/capture.mjs](../portfolio/scripts/capture.mjs)
- [scripts/catalog.mjs](../portfolio/scripts/catalog.mjs)
- [scripts/check-video.mjs](../portfolio/scripts/check-video.mjs)
- [scripts/posters.mjs](../portfolio/scripts/posters.mjs)
- [scripts/serve.mjs](../portfolio/scripts/serve.mjs)
- [scripts/verify.mjs](../portfolio/scripts/verify.mjs)
- [scripts/video.mjs](../portfolio/scripts/video.mjs)
- [site.css](../portfolio/site.css)
- [site.mjs](../portfolio/site.mjs)
- [technical/INTERVIEW.md](../portfolio/technical/INTERVIEW.md)
- [technical/TECHNICAL_HIGHLIGHTS.md](../portfolio/technical/TECHNICAL_HIGHLIGHTS.md)
- [templates/messages.mjs](../portfolio/templates/messages.mjs)
- [templates/poster.css](../portfolio/templates/poster.css)
- [video/nova.mp4](../portfolio/video/nova.mp4)
- [video/nova.srt](../portfolio/video/nova.srt)
- [video/STORYBOARD.md](../portfolio/video/STORYBOARD.md)

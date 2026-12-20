# Nova ERP · 第八阶段本地验收报告

基线 eac8c8f。Windows、Node 22.23.4、npm 10.9.9、本机 Chrome。通过本地静态验收。未部署公网，未提交 Git。开发过程见[计划](PHASE8_PLAN.md)和[进度](../PROGRESS.md)。

## 实现与使用

- 商品管理 → 批量导入。src/import 下的 ImportDialog.vue、sheet.ts、download.ts 处理双语模板、拖放、选择替换、预检、校验、分页和错误表。仅接受本地 XLSX，首表最多 1000 行数据，文件上限 2 MB，解压预算 16 MB、240 项。SKU 使用文本保留前导零。拒绝公式、宏和外部链接。错误表保留行号、字段与原因，修改业务列即可重传。
- src/domain/product.ts 统一商品规则。commands.ts 在确认时重新检查整批 SKU 和当前快照，生成商品与期初流水，一次保存。库存、预警与概览继续读取同一数据源。校验错误可跳过，提交冲突则整批失败。LocalStorage 不提供跨标签页事务锁。
- 订单列表或详情 → 打印预览 → 缩放、打印或下载。src/print/layout.ts 计算 A4 坐标和分页，OrderPreview.vue 渲染 SVG 和打印样式，pdf.ts 输出可检索文字。BusinessForm.vue、Detail.vue 与 domain/model.ts 支持备注、联系信息和制单人，订单明细使用历史快照。旧单据缺失的信息无法追溯。
- src/components/DataTable.vue 与 src/table 复用至商品、库存、订单、客户。传入稳定 tableKey、已筛选 rows、授权 columns、total，绑定 page、size 和可选 selected，通过 cell 和 actions 插槽扩展。支持排序、刷新、密度、显隐、拖拽、宽度、左右固定和 Esc 退出全屏。选择列和操作列独立处理。按 nova.table.v1.<用户>.<页面> 保存并校验配置，支持重置。见[接口与示例](TABLE_COMPONENT.md)。
- src/views/Business.vue 负责接入，src/locales.ts、domain/model.ts、mock/seed.ts 提供词条和演示权限。现有本地角色保留原授权，管理员可在角色页勾选新增操作。权限仅为前端演示。

## 依赖与构建

package.json、锁文件及 vite.config.ts 已更新。复用 write-excel-file，read-excel-file 9.3.29 调整为运行时依赖，fflate 0.8.4 改为直接依赖用于 ZIP 预检，均为 MIT。pdf-lib 1.17.1、@pdf-lib/fontkit 1.1.1 用于 PDF 及字体子集，MIT。@expo-google-fonts/noto-sans-sc 0.4.4 仅用 Regular，字体授权见 [OFL 1.1](../public/NotoSansSC-OFL.txt)。pdfjs-dist 6.5.438 为 Apache-2.0，仅用于测试。

| Vite 产物 | 第七阶段 | 第八阶段 |
| --- | ---: | ---: |
| dist/assets 总字节 | 1,598,865 | 13,425,990 |
| 入口 JS kB / gzip | 565.96 / 201.54 | 574.71 / 204.64 |
| 主 CSS kB / gzip | 387.50 / 54.73 | 387.52 / 54.74 |
| Dashboard kB / gzip | 523.53 / 179.96 | 523.53 / 179.96 |

入口 gzip 增加 3.10 kB。新增按需块包括导入弹窗 14.29 kB、预览 6.00 kB、PDF 1147.48 kB（gzip 508.51 kB）及字体 10,559,284 字节。Chrome 首屏未请求导入弹窗、预览、PDF 块或 TTF。仍有 Vite 大块提示，首次下载受字体传输影响，静态服务宜缓存带哈希的资源。为覆盖用户输入的中文，保留完整字体源，导出时嵌入用字子集。

## 实测结果

- npm run typecheck、npm run build 通过，Vite 构建 9.07 秒。npm audit 报告 0 项漏洞。项目无 ESLint 配置或脚本，未执行 ESLint。
- npm run test 通过 30 项，其中 .temp/audit6 旧副本占 8 项。限定 tests 目录独立通过 22 项，含 excel.test.ts、print.test.ts、table.test.ts 和原领域用例。
- 生产预览运行 npm run test:e2e、phase7-actions、phase7、subpath 通过。涵盖登录、客户及商品维护、库存与流水、订单创建发货完成与取消、销售额增加 800 元、概览、角色直访限制、设置、异常存储恢复、重置及子目录刷新。tests/phase7.mjs 允许指定临时截图路径以保护旧图。
- npm run test:phase8 四组通过。Excel 混合 9 行写入 4 行，另 5 行修正后重导成功。提交前制造 SKU 冲突验证回滚。1000 行导入后刷新保留 1064 件商品记录、1063 条期初记录。预览含 50 ms 等待共 228 ms，16 ms 计时器最大间隔 34 ms。每页仅渲染 10 行，本机结果暂不需要额外 Worker 或虚拟滚动。调宽时移动辅助线，释放才提交，未量化组件渲染次数。
- PDF.js 校验下载文件页数、行号、重复表头、金额、签收与取消状态。1、10、30、100 行分别为 1、1、2、7 页，包含长名、大额、中文和英文暗色场景。Poppler 渲染抽查 10 行与 100 行末页。首次示例单下载 1267 ms，100 行 736 ms，前后 JS 堆 72/48 MiB，受垃圾回收影响，未测峰值。另验证打印调用与 Chrome 打印样式输出，未连接实体打印机。fontkit 短偏移对齐适配涉及内部 _addGlyph，升级须复验中文字形。
- 表格验证列拖动、隐藏、右固定、调宽、选择、密度、排序、分页、刷新、全屏、用户与页面隔离及恢复。1280×720、1440×900、1920×1080 均检查中文亮色和英文暗色的导入、工具栏、抽屉和预览。未验证所有浏览器、设备和弱网条件。英文模式的原生日期占位符跟随浏览器区域。

## 实机截图（1440 × 900）

- [excel-upload](screenshots/phase8/01-excel-upload.png)
- [excel-preview](screenshots/phase8/02-excel-preview.png)
- [excel-validation](screenshots/phase8/03-excel-validation.png)
- [excel-result](screenshots/phase8/04-excel-result.png)
- [order-detail](screenshots/phase8/05-order-detail.png)
- [print-preview](screenshots/phase8/06-print-preview.png)
- [table-settings](screenshots/phase8/07-table-settings.png)
- [table-density](screenshots/phase8/08-table-density.png)
- [table-fullscreen](screenshots/phase8/09-table-fullscreen.png)
- [dark-mode](screenshots/phase8/10-dark-mode.png)

## 本地复验

安装 Node 22.13 以上的 22.x 和 Chrome，在项目目录执行 npm install，再运行 npm run dev -- --port 5188。使用一键体验或 admin / nova2026。运行 node tests/excel-fixtures.mjs 可在 .temp/phase8 获取测试工作簿。生产复验使用以下 PowerShell 命令。

```powershell
npm run typecheck
npm run test
npx --no-install vitest run --dir tests
npm run build
npm run preview -- --host 127.0.0.1 --port 4188 --strictPort
```

在另一终端运行以下命令。第八阶段测试刷新本阶段十张图，业务操作在隔离上下文内完成。

```powershell
$env:BASE='http://127.0.0.1:4188/'
$env:DEV='http://127.0.0.1:5188/'
$env:SCREENSHOT_DIR='.temp/phase8/regression'
npm run test:e2e
$env:SCREENSHOT_DIR='.temp/phase8/phase7'
node tests/phase7-actions.mjs
node tests/phase7.mjs after
node tests/subpath.mjs
npm run test:phase8
```

可静态托管完整 dist（含字体和许可），保留相对资源目录。仅适用于作品演示，真实商用需服务端鉴权、并发控制和持久化。

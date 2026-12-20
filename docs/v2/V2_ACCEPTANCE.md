# 验收清单
A 原销售 12+3−10 与 800 元；B 分收 60+40；C 双仓守恒；D 盘点冲突；E 退货后净额 560 元；F 岗位交接；G 非法流转、存储、迁移、重复请求；H 导入打印表格；I 六档中英语明暗、Hash 根及子路径。执行结果以 V2_PROGRESS 和最后报告为准。

## PowerShell 复现

使用 Chrome、Node 22.13+ 的 22.x。新检出先 npm ci。独立终端启动 npm run dev -- --host 127.0.0.1 --port 5192。先运行以下命令，保持预览运行。

~~~powershell
npm run typecheck
npm run test
npx --no-install vitest run --dir tests
npm run build
npm run preview -- --host 127.0.0.1 --port 4192
~~~

第三个终端从项目根执行，避免测试覆盖历史素材。

~~~powershell
$env:BASE='http://127.0.0.1:4192/'
$env:DEV='http://127.0.0.1:5192/'
$env:SCREENSHOT_DIR='.temp/v2/regression'
npm run test:e2e
npm run test:phase8
npm run test:v2
node tests/v2/smoke.mjs
node tests/v2/reconcile.mjs
node tests/phase7-actions.mjs
node tests/phase7.mjs after
node tests/subpath.mjs
$env:SHOTS='.temp/v2/gallery'
npm run shots:v2
~~~

## 证据与检查边界

|场景|执行位置与核对项|
|---|---|
|A|tests/browser.mjs 创建商品、期初、手工入库、销售发货、预警、完成增量与重载|
|B、F|v2/business.mjs 跨角色、越权 URL、60 和 40 分收及销售交接，transactions.test.ts 复算 500000 分并拒重复收货|
|C、D|transactions.test.ts 核对 500/200 → 400/300、双流水、100 → 95 与变化后又恢复的陈旧盘点，details.mjs 实际操作|
|E|单测核对原价净额 56000 分及超量退货，浏览器按 SKU 校验销售、退货、净额相对于基线的变化|
|G|旧 domain、recovery、phase7-actions 和 V2 单测覆盖非法流转、权限、损坏、迁移失败及重试|
|H|phase8 系列验证导入、错误表、中文 PDF、打印分页、表格排列与持久化，原浏览器用例验证设置与重置|
|I|visual.mjs 按六档视口和四种语言主题组合访问八个核心页，检查实际边界、图表、滚动和采购抽屉，smoke.mjs 逐路由访问。subpath.mjs 对静态子路径和开发根路径刷新订单详情|

页面几何断言与截图人工抽查互补。未做所有页面的逐像素对比、所有自定义权限排列、跨浏览器及物理打印验收。

## 最终记录

项目目录 33 项测试全部通过。独立复核按原始流水汇总 450 组仓库与 SKU，检查 4 张报表的 16 个指标、部门筛选和菜单树。验收样本近 30 天完成销售 275577 元，退货 369 元，净销售 275208 元，实际采购入库 111327.20 元，库存 40259 件。数字随初始化日期变化，脚本从当次快照独立计算期望值。

最后调整页签滚动留白后，六档四模式和静态子路径复验通过。启动 node portfolio/scripts/serve.mjs 后可用 node tests/v2/gallery.mjs 验证 24 张图、语言和键盘导航。完整结果与限制参阅 [交付报告](V2_FINAL_REPORT.md)。

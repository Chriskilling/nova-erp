# 本地进度
1. 基线 typecheck、test 41 项、build 通过。V2 业务和详情通过，视觉进行中。新增 tests/benchmark.mjs，压力库仅内存，默认 692663 B、压力 4561456 B。保留 localStorage，使用锁和修订检测。下一步为身份、数据与界面。
2. V2 基线六档中英文和明暗通过。Login、auth、App、About、Settings、DataManagement、storage、api、store、validate 已实现身份、备份、错误和锁。首次日期调整使部分收货流水倒序，41 项中 6 项失败，恢复执行过的收货时间，仅移动末尾未执行订单。第一轮 test:e2e、test:phase8 通过。继续验证 services、表格与概览改动、双页及备份。

3. services、Business、Dashboard、DocumentSheet、DataTable 和按需样式已接入。46 项单测与首轮双窗口、备份 UI、根路径和 /nova/ 实测通过。首次双窗口脚本重复监听浏览器离开提示，已修复。检查首轮 20 张截图后补齐分段按钮样式、缩短恢复预览并调整关于页。隔离目录 npm ci 通过。下一步为最终回归、旧库原文验证和交付文档。

4. 完成浏览器回归与工程交付。原 test:e2e、test:phase8、test:v2、六档矩阵、35 路由冒烟、报表核对、旧版 Phase 7 两脚本通过。复核 V1 自定义客户迁移后修正联系人逻辑，增加第 47 项单测，重新通过类型检查、构建、V2 兼容与压力启动验证。最新 test:v21 含并发、配额、损坏恢复、无锁、角色、卡片和静态资源检查，已通过。两轮查看 20 张截图。双语 README、docs/history、CI、贡献和更新日志、本版验收和报告均已写入。
5. 当前阶段为本地验收完成。未解决的容量、构建警告和跨浏览器限制见 FINAL_REPORT.md。没有待修的已复现阻断错误。本地验收完成后，仓库所有者授权将 V2.1 提交并推送至 GitHub main。远程 CI 结果以 Actions 为准，未发布 Release，授权方式待定。

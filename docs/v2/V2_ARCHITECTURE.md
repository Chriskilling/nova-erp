# V2 架构与扩展

- 启动从 main、store.load 进入，Axios 本地 adapter 调 storage.read。Pinia 持有完整快照，页面读取 access.project 按身份派生的投影。导航由 schema、domain/model 和 sections 注册。菜单编辑只允许受控名称、图标、显隐与顺序。
- App 负责导航、搜索和通知。Workspace 使用按身份和权限分隔的会话页签，按路径命名缓存，刷新更换缓存版本，切换角色重挂载。销售单与客户详情按路径 ID 区分。抽屉使用查询参数。Page 按业务分组异步加载。
- Business 复用既有搜索、表格、导入与打印链路。Directory 负责主数据，Orders 与 DocumentSheet 负责可审批单据，Ledger 复用 DataTable。Events、Reports 从投影计算查询结果。grid 统一导出和动作名称。
- 提交走 store.run → api.submit → storage.read → commands.perform → flow 或 domain/commands → save。授权后在新解析的快照中处理，先检查所有行，再写余额和关联流水。mock/validate 与 v2/validate 校验状态、审批轮次、流水、收货和退货。单次 setItem 后才替换界面快照。
- V1 数据先校验，再备份、补齐维度、复验并保存。迁移或配额错误保留现存快照。先排查或释放同源空间并重试。不要在没有备份时确认重置。
- 本地同源快照无法提供服务端安全或跨窗口并发保证。后续可将 adapter 换成服务接口，以用户、租户、单据版本和幂等键复核每次提交。数据库对仓库与 SKU 加唯一约束，余额、流水、审批和通知采用事务及可靠事件投递。

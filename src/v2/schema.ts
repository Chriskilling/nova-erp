export const labels = {
  home: ['我的工作台', 'Workspace'],
  suppliers: ['供应商管理', 'Suppliers'],
  purchase: ['采购订单', 'Purchase orders'],
  receipts: ['采购入库', 'Receipts'],
  back: ['采购退货', 'Purchase returns'],
  refund: ['销售退货', 'Sales returns'],
  dispatch: ['销售出库', 'Shipments'],
  warehouses: ['仓库管理', 'Warehouses'],
  transfer: ['库存调拨', 'Transfers'],
  counting: ['库存盘点', 'Stocktakes'],
  approval: ['审批中心', 'Approvals'],
  departments: ['部门管理', 'Departments'],
  jobs: ['岗位管理', 'Positions'],
  brands: ['商品品牌', 'Brands'],
  categories: ['商品分类', 'Categories'],
  specs: ['商品规格', 'Variants'],
  dictionary: ['字典管理', 'Dictionary'],
  navigation: ['菜单管理', 'Menu editor'],
  inbox: ['消息中心', 'Inbox'],
  bulletins: ['系统公告', 'Announcements'],
  audit: ['操作日志', 'Activity log'],
  sessions: ['登录日志', 'Session log'],
  salesReport: ['销售报表', 'Sales report'],
  buyReport: ['采购报表', 'Purchase report'],
  stockReport: ['库存报表', 'Inventory report'],
  analysis: ['商品分析', 'Product analysis'],
}
export type Extra = keyof typeof labels
export const extras = Object.keys(labels) as Extra[]
export const books = [
  'warehouses',
  'suppliers',
  'departments',
  'jobs',
  'brands',
  'categories',
  'specs',
  'dictionary',
  'bulletins',
  'navigation',
] as const
export type Book = (typeof books)[number]
export interface RecordRow {
  id: string
  name: string
  code: string
  active: boolean
  parent?: string
  sort?: number
  contact?: string
  phone?: string
  email?: string
  address?: string
  level?: string
  note?: string
  created?: number
  en?: string
  icon?: string
}
export const kinds = ['purchase', 'transfer', 'counting', 'back', 'refund'] as const
export type Kind = (typeof kinds)[number]
export type Approval = 'draft' | 'review' | 'approved' | 'rejected' | 'withdrawn'
export interface Step {
  op: string
  actor: string
  time: number
  note: string
  round: number
}
export interface Part {
  productId: string
  sku: string
  name: string
  qty: number
  priceFen: number
  received: number
  book: number
  version?: string
}
export interface Doc {
  id: string
  kind: Kind
  owner: string
  warehouse: string
  to: string
  vendor: string
  partner: string
  source: string
  eta: string
  note: string
  lines: Part[]
  approval: Approval
  state: 'open' | 'partial' | 'closed' | 'cancelled'
  created: number
  completed?: number
  round: number
  history: Step[]
}
export interface Receipt {
  id: string
  doc: string
  actor: string
  time: number
  lines: Part[]
}
export interface Notice {
  id: string
  actor: string
  time: number
  type: string
  source: string
  page: string
  read: boolean
  body: string
}
export interface Audit {
  failed?: boolean
  id: string
  actor: string
  time: number
  action: string
  source: string
  summary: string
}
export interface Extension {
  version: 2
  books: Record<Book, RecordRow[]>
  docs: Doc[]
  receipts: Receipt[]
  messages: Notice[]
  audit: Audit[]
  follow: {
    id: string
    customer: string
    actor: string
    time: number
    via: string
    note: string
    next: string
  }[]
}
export const main = 'SZ'
export function rights(p: Extra) {
  if (books.some((b) => b === p))
    return p === 'navigation' ? ['edit'] : ['create', 'edit', 'delete', 'export']
  if (kinds.some((k) => k === p)) return ['create', 'execute', 'export']
  if (p === 'approval') return ['decide']
  if (p === 'inbox') return ['read']
  return p === 'home' ? [] : ['export']
}
export const terms = {
  ...labels,
  low: ['库存预警', 'Low stock'],
  execute: ['执行', 'Execute'],
  decide: ['审核', 'Review'],
  read: ['标记已读', 'Mark read'],
  buyer: ['采购员', 'Buyer'],
  chief: ['主管', 'Supervisor'],
  observer: ['观察员', 'Observer'],
  review: ['待审批', 'In review'],
  approved: ['已通过', 'Approved'],
  rejected: ['已驳回', 'Rejected'],
  withdrawn: ['已撤回', 'Withdrawn'],
  draft: ['草稿', 'Draft'],
  partial: ['部分收货', 'Partial'],
  closed: ['已执行', 'Executed'],
  submit: ['提交审批', 'Submit'],
  withdraw: ['撤回', 'Withdraw'],
  approve: ['通过', 'Approve'],
  reject: ['驳回', 'Reject'],
  receive: ['收货', 'Receive'],
  open: ['待执行', 'Open'],
  transferIn: ['调拨入库', 'Transfer in'],
  transferOut: ['调拨出库', 'Transfer out'],
  gain: ['盘盈', 'Surplus'],
  loss: ['盘亏', 'Shortage'],
  stale: ['账面库存已变化，请重新盘点', 'Stock changed. Start a new count.'],
  noReviewer: ['没有可用审批人', 'No eligible reviewer'],
  over: ['超出可收或可退数量', 'Exceeds remaining quantity'],
  noSelf: ['发起人不能自审', 'Self-approval is not allowed'],
  login: ['登录', 'Sign in'],
  logout: ['退出', 'Sign out'],
  switchUser: ['切换身份', 'Switch user'],
}

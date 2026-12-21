import { L, T } from './locales'
export function success(action: string, payload: unknown) {
  const req = payload as { op?: string; amounts?: number[] }
  if (req?.op === 'submit')
    return T(action.split('.')[0]) + L('已提交审批', ' submitted for review')
  if (req?.op === 'receive') {
    const n = req.amounts?.reduce((a, b) => a + Number(b), 0)
    return L('入库成功，本次入库 ' + n + ' 件', n + ' units received')
  }
  if (action.endsWith('.export'))
    return L('已导出 ' + payload + ' 条记录', payload + ' records exported')
  if (req?.op === 'draft') return L('单据草稿已保存', 'Draft saved')
  if (req?.op === 'withdraw') return L('审批申请已撤回', 'Review request withdrawn')
  if (action === 'settings.reset' || action === 'recover')
    return L('已重置体验数据，请重新登录', 'Local sandbox reset. Sign in again.')
  if (action === 'recoverBackup') return L('已恢复本地备份', 'Local backup restored')
  const messages: Record<string, string> = {
    'products.create': L('商品已添加', 'Products added'),
    'products.edit': L('商品信息已更新', 'Products updated'),
    'customers.create': L('客户档案已创建', 'Customer created'),
    'inventory.in': L('入库完成，库存已更新', 'Receipt posted. Inventory updated.'),
    'inventory.out': L('出库完成，库存已更新', 'Issue posted. Inventory updated.'),
    'orders.cancel': L('销售订单已取消', 'Sales order cancelled'),
    'refund.execute': L('销售退货已入库', 'Sales return received'),
    'back.execute': L('采购退货已出库', 'Purchase return dispatched'),
    'inbox.read': L('已标记为已读', 'Marked as read'),
    'orders.create': L('销售订单已创建', 'Sales order created'),
    'orders.ship': L('销售订单已发货', 'Sales order shipped'),
    'orders.complete': L('销售订单已完成', 'Sales order completed'),
    'approval.decide':
      req?.op === 'approve' ? L('审批已通过', 'Approved') : L('已驳回申请', 'Request rejected'),
    'transfer.execute': L('调拨完成，库存已更新', 'Transfer completed. Stock updated.'),
    'counting.execute': L('盘点差异已入账', 'Stock adjustments posted'),
    'roles.edit': L('权限配置已保存', 'Permissions saved'),
    settings: L('个人资料已更新', 'Profile updated'),
    restore: L('已恢复备份，请重新登录', 'Backup restored. Sign in again.'),
  }
  return messages[action] || L('操作成功', 'Saved')
}

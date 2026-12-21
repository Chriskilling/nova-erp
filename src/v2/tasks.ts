import { money, date, type DB } from '../domain/model'
import { total } from './flow'
import { L, T } from '../locales'
import type { Doc } from './schema'
export function workItems(db: DB, actor: string, can: (key: string) => boolean, pending: Doc[]) {
  const v = db.v2!
  const sites = new Map(v.books.warehouses.map((w) => [w.id, w.name]))
  function task(d: Doc, review = false) {
    const time = d.history.at(-1)?.time ?? d.created
    const n = d.lines.reduce((a, l) => a + l.qty - (d.kind === 'purchase' ? l.received : 0), 0)
    const value = total(d.lines)
    const subject = d.partner || sites.get(d.warehouse) || d.warehouse
    const action = review
      ? T('review')
      : d.approval === 'rejected'
        ? T('rejected')
        : d.kind === 'purchase'
          ? L('待收货', 'To receive')
          : T('open')
    return {
      id: d.id,
      subject,
      time,
      url: '/' + (review ? 'approval' : d.kind) + '?id=' + d.id,
      label: [
        T(d.kind),
        action,
        value ? money(value) : d.lines[0]?.name,
        n + L(' 件', ' units'),
        date(time).slice(5, 16),
      ].join(' · '),
    }
  }
  const executable = v.docs.filter(
    (d) =>
      can(d.kind) &&
      ['open', 'partial'].includes(d.state) &&
      ((d.owner === actor && d.approval === 'rejected') ||
        (d.approval === 'approved' && can(d.kind + '.execute'))),
  )
  const shipments = db.orders
    .filter((o) => o.status === 'pending' && can('orders.ship'))
    .map((o) => ({
      id: o.id,
      subject: o.customerName || o.customerId,
      time: o.events[0].time,
      url: '/orders/' + o.id,
      label: [
        T('pending'),
        money(o.totalFen),
        o.lines.reduce((a, l) => a + l.qty, 0) + L(' 件', ' units'),
        date(o.events[0].time).slice(5, 16),
      ].join(' · '),
    }))
  return [
    ...pending.map((d) => task(d, true)),
    ...executable.map((d) => task(d)),
    ...shipments,
  ].sort((a, b) => b.time - a.time)
}

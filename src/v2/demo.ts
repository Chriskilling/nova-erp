import { day, date, type DB } from '../domain/model'
import { balance } from '../domain/commands'
import { stockVersion } from './flow'
import { perform } from './commands'
import type { Doc, Kind } from './schema'
export function demo(db: DB, now: number) {
  const v = db.v2!
  function build(kind: Kind, i: number, t: number, wh: string, source = '', stage = 4) {
    const owner =
      kind === 'refund' ? 'sales' : kind === 'purchase' || kind === 'back' ? 'buyer' : 'warehouse'
    const p = db.products[i % 17 === 10 ? 19 : (i % 17) + 1],
      book = balance(p, wh)
    const draft = {
      warehouse: wh,
      to: kind === 'transfer' ? 'SH' : '',
      vendor: 'suppliers' + (i % 20),
      source,
      eta: date(t + day * 3).slice(0, 10),
      note: source ? '包装破损' : '',
      lines: [
        {
          productId: p.id,
          qty:
            kind === 'purchase'
              ? 40 + (i % 32)
              : kind === 'counting'
                ? Math.max(0, book - 1)
                : kind === 'transfer'
                  ? 2
                  : 1,
          priceFen: p.buy,
          book,
          version: stockVersion(db, p.id, wh),
        },
      ],
    } as Doc
    perform(db, kind + '.create', { op: 'draft', draft }, owner, t)
    const d = v.docs[0],
      id = d.id
    if (stage === 0) return
    perform(db, kind + '.create', { op: 'submit', id }, owner, t + 10)
    if (stage === 1) return
    perform(
      db,
      'approval.decide',
      {
        op: stage === 2 ? 'reject' : 'approve',
        round: 1,
        id,
        note: stage === 2 ? '请核对数量' : '',
      },
      'chief',
      t + 20,
    )
    if (stage < 4) return
    perform(
      db,
      kind + '.execute',
      {
        op: kind === 'purchase' ? 'receive' : 'execute',
        token: '3',
        id,
        amounts: [stage === 5 ? 10 : draft.lines[0].qty],
      },
      'warehouse',
      t + 30,
    )
  }
  for (let i = 0; i < 100; i++)
    build(
      'purchase',
      i,
      now - (i >= 96 ? (100 - i) * 0.48 : (114 - i) * 0.85) * day,
      i % 3 ? 'GZ' : 'SH',
      '',
      i < 86 ? 4 : i % 6,
    )
  for (let i = 0; i < 24; i++)
    build('transfer', i, now - (32 - i) * 0.37 * day, 'GZ', '', i < 20 ? 4 : i % 4)
  for (let i = 0; i < 12; i++)
    build('counting', i, now - (14 - i) * 0.18 * day, 'SH', '', i < 9 ? 4 : i % 4)
  for (let i = 0; i < 3; i++) {
    const d = v.docs.find(
      (x) =>
        x.kind === 'purchase' && x.state === 'closed' && x.lines[0].productId === 'P' + (i + 1),
    )!
    build('back', i, now - (3 - i) * 300000, 'GZ', d.id, 4 - i)
    const o = db.orders.find(
      (x) => x.status === 'done' && x.lines.some((l) => l.productId === 'P' + (i + 1)),
    )!
    build('refund', i, now - (3 - i) * 250000, 'SZ', o.id, 4 - i)
  }
  perform(
    db,
    'bulletins.create',
    {
      name: '月末盘点安排',
      code: 'NEWS-01',
      note: '盘点前请核对在途调拨与待收货单。',
      active: true,
    },
    'admin',
    now,
  )
  v.messages = v.messages.filter((m) => m.time >= now - 14 * day)
  // Keep the last few notices unread per recipient, only on fresh initialization.
  const unread=new Map<string,number>()
  for(const m of v.messages){
    const count=unread.get(m.actor)??0
    m.read=count>=5
    unread.set(m.actor,count+1)
  }
  db.logs.sort((a, b) => b.time - a.time)
}

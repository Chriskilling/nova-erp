import { expand } from './stress.mjs'
import { createServer } from 'vite'
import { gzipSync } from 'node:zlib'
import fs from 'node:fs'
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
})
try {
  const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
  const { fresh } = await load('v2/storage'),
    { valid } = await load('mock/validate'),
    { perform } = await load('v2/commands'),
    { project } = await load('v2/access')
  const data = fs.readdirSync('dist/assets').map((f) => fs.readFileSync('dist/assets/' + f))
  console.log(
    'assets bytes / gzip',
    data.reduce((a, b) => a + b.length, 0),
    data.reduce((a, b) => a + gzipSync(b).length, 0),
  )
  for (const stress of [false, true]) {
    const db = fresh()
    if (stress) {
      expand(db)
    }
    const json = JSON.stringify(db)
    if (!valid(db)) throw Error('fixture')
    console.log('bytes', Buffer.byteLength(json))
    const results = {}
    for (let i = 0; i < 9; i++) {
      const d = JSON.parse(json),
        doc = d.v2.docs.find(
          (x) => x.kind === 'purchase' && x.approval === 'approved' && x.state === 'open',
        )
      const run = (key, fn) => {
        const t = performance.now()
        fn()
        ;(results[key] ??= []).push(performance.now() - t)
      }
      run('parse', () => JSON.parse(json))
      run('stringify', () => JSON.stringify(db))
      run('valid', () => valid(db))
      run('init', () => {
        const x = JSON.parse(json)
        valid(x)
        project(x, 'admin')
      })
      run('inventory', () =>
        project(d, 'admin')
          .products.filter((x) => x.stock <= x.threshold)
          .slice(0, 20),
      )
      run('order', () =>
        perform(
          d,
          'orders.create',
          { customerId: 'C1', lines: [{ productId: 'P1', qty: 1 }] },
          'sales',
        ),
      )
      run('receipt', () =>
        perform(
          d,
          'purchase.execute',
          { op: 'receive', id: doc.id, amounts: [1], token: String(doc.history.length) },
          'warehouse',
        ),
      )
      run('profile', () => perform(d, 'settings', { name: '乔青', avatar: 1 }, 'admin'))
      if (!valid(d)) throw Error('invalid result')
    }
    console.log(
      Object.entries(results)
        .map(([k, v]) => k + ' ' + v.sort((a, b) => a - b)[4].toFixed(3))
        .join(' / '),
    )
  }
} finally {
  await server.close()
}

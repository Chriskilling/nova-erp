import { createServer } from 'node:http'
import { statSync, createReadStream } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.json': 'application/json',
  '.md': 'text/plain',
  '.srt': 'text/plain',
}
createServer((req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path)),
      type = mime[extname(file)]
    if (!type || !file.startsWith(resolve(root) + sep) || path.startsWith('/scripts/'))
      throw Error()
    const { size } = statSync(file),
      range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    const start = Number(range?.[1] || 0),
      end = Math.min(Number(range?.[2] || size - 1), size - 1)
    if (start > end) {
      res.writeHead(416)
      res.end()
      return
    }
    res.writeHead(range ? 206 : 200, {
      'Content-Type': type.startsWith('text') ? type + '; charset=utf-8' : type,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      ...(range ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size } : {}),
    })
    if (req.method === 'HEAD') return res.end()
    createReadStream(file, { start, end }).pipe(res)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(4290, '127.0.0.1', () => console.log('http://127.0.0.1:4290/'))

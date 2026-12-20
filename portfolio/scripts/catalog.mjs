import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const files = {}
for (const dir of [
  'screenshots/zh-CN',
  'screenshots/en-US',
  'screenshots/dark',
  'posters/zh-CN',
  'posters/en-US',
]) {
  const shot = dir.startsWith('screenshots')
  files[dir] = readdirSync('portfolio/' + dir)
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => dir + '/' + f)
  assert.equal(
    files[dir].length,
    shot ? (dir.endsWith('dark') ? 3 : dir.endsWith('en-US') ? 9 : 16) : 8,
  )
  for (const path of files[dir]) {
    const data = readFileSync('portfolio/' + path)
    assert.equal(data.readUInt32BE(16), shot ? 2880 : 1920)
    assert.equal(data.readUInt32BE(20), shot ? 1800 : 1080)
  }
}
writeFileSync('portfolio/gallery.json', JSON.stringify(files, null, 2))
console.log(Object.keys(files).map((k) => [k, files[k].length]))

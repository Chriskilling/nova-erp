import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
const ff = process.env.FFMPEG || '.temp/media/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
const r = spawnSync(
  ff,
  [
    '-hide_banner',
    '-y',
    '-i',
    'portfolio/video/nova.mp4',
    '-vf',
    'fps=1/5,scale=330:186,tile=4x5',
    '-frames:v',
    '1',
    '.temp/film/check.png',
  ],
  { encoding: 'utf8' },
)
console.log(r.stderr.slice(0, 760))
assert.equal(r.status, 0)
assert.match(r.stderr, /Video: h264.*1920x1080/)
assert.doesNotMatch(r.stderr, /Audio:|Error while decoding/)
const m = r.stderr.match(/Duration: 00:01:([\d.]+)/)
assert(m && +m[1] <= 30)

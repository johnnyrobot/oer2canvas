import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const budget = JSON.parse(readFileSync('budget.json', 'utf8'))
const files = new Map()

function collect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) collect(path)
    else if (entry.isFile()) files.set(path, statSync(path).size)
  }
}

collect('dist')
const entries = [...files.keys()].filter(path =>
  /^dist[/\\]assets[/\\]index-[^/\\]*\.js$/.test(path),
)
if (entries.length !== 1) throw new Error(`Expected one entry chunk, found ${entries.length}`)

const sw = readFileSync('dist/sw.js', 'utf8')
const precache = [...sw.matchAll(/\{url:"([^"]+)"/g)]
if (!precache.length) throw new Error('No precache entries found in dist/sw.js')

const actual = {
  entryJs: files.get(entries[0]),
  precache: 0,
  jsTotal: 0,
  largestFile: 0,
  distTotal: 0,
}
for (const [, url] of precache) {
  const size = files.get(join('dist', url))
  if (size === undefined) throw new Error(`Missing precache file: ${url}`)
  actual.precache += size
}
for (const [path, size] of files) {
  if (/\.m?js$/.test(path)) actual.jsTotal += size
  actual.largestFile = Math.max(actual.largestFile, size)
  actual.distTotal += size
}

for (const [name, bytes] of Object.entries(actual)) {
  console.log(name, bytes, budget[name])
  if (!Number.isSafeInteger(budget[name]) || bytes > budget[name]) process.exitCode = 1
}

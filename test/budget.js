import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const folder = new URL('../public/',import.meta.url)
let total=0, js=0, requests=0
for (const file of (await readdir(folder,{recursive:true})).sort()) {
  if (!/\.(woff2|svg|js|html|webmanifest|css)$/.test(file)) continue
  const content = await readFile(new URL(file,folder))
  const bytes = content.length>600 && !file.endsWith('.woff2') ? gzipSync(content).length : content.length
  console.log(file.padEnd(26),content.length.toString().padStart(6),'raw',bytes.toString().padStart(6),'served')
  total+=bytes
  if (file.endsWith('.js')) js+=bytes
  requests++
}
console.log(`All ${requests} shell assets: ${total} bytes including ${js} bytes of JS. One origin.`)
assert.ok(total<=128*1024,'Keep the offline shell within 128 KiB.')
assert.ok(js<=24*1024,'Keep served JavaScript within 24 KiB.')
assert.ok(requests<=15,'Keep the app shell to 15 files or fewer.')

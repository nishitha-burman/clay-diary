// Local, read-only static server. Diary data never reaches this process.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { samplePage } from './build.js'

const types = {
  '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.txt':'text/plain'
}
const demo = process.argv.includes('--demo')
const preview = process.argv.includes('--preview')
const personalPort = Number(process.env.PORT || 4321)
const demoPort = Number(process.env.DEMO_PORT || 4322)
const port = preview ? Number(process.env.PREVIEW_PORT || 4323) : demo ? demoPort : personalPort
const headers=preview ? JSON.parse(await readFile(new URL('./vercel.json',import.meta.url),'utf8')).headers[0].headers : []
if ((demo || preview) && (port===personalPort || port===4321 || (preview && (port===demoPort || port===4322)))) {
  throw Error('Use separate ports for the personal diary, demo and preview.')
}

function asset(file) {
  if (preview) {
    if (/^(fonts\/|photos\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file) && types[extname(file)])
      return new URL('./dist/'+file,import.meta.url)
    return
  }
  if (demo && (/^photos\/[a-z]+\.jpg$/.test(file) || ['tour.css','tour.js','samples.js'].includes(file))) {
    return new URL('./demo/' + file, import.meta.url)
  }
  if (demo && ['sw.js','diary.webmanifest'].includes(file)) return
  if (/^(fonts\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file) && types[extname(file)]) {
    return new URL('./public/' + file, import.meta.url)
  }
}

createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const route=(demo || preview) && ['/tour','/explore'].includes(path) ? path.slice(1) : ''
  const file = route ? preview ? route+'.html' : 'index.html' : path === '/' ? 'index.html' : path.slice(1)
  const url = asset(file)
  if (!url || !['GET','HEAD'].includes(req.method) ||
      !['localhost','127.0.0.1'].includes(req.headers.host?.split(':')[0])) {
    return res.writeHead(404).end()
  }
  try {
    let body = await readFile(url)
    if (demo && file === 'index.html') {
      body = Buffer.from(samplePage(body.toString(),route))
    }
    res.setHeader('Content-Type', types[extname(file)])
    res.setHeader('Cache-Control', demo ? 'no-store' : 'no-cache')
    res.setHeader('Vary', 'Accept-Encoding')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    for (const {key,value} of headers) res.setHeader(key,value)
    if (body.length > 600 && !/\.(woff2|jpg)$/.test(file) && /\bgzip\b/.test(req.headers['accept-encoding'])) {
      body = gzipSync(body)
      res.setHeader('Content-Encoding', 'gzip')
    }
    res.setHeader('Content-Length', body.length)
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch { res.writeHead(404).end() }
}).listen(port, '127.0.0.1', () => {
  const base = 'http://localhost:' + port + '/'
  console.log(demo ? 'Guided tour → '+base+'tour\nExplore → '+base+'explore' : 'Clay Diary → '+base)
})

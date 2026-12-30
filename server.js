// Local, read-only static server. Diary data never reaches this process.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { gzipSync } from 'node:zlib'

const types = {
  '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg'
}
const demo = process.argv.includes('--demo')
const personalPort = Number(process.env.PORT || 4321)
const demoPort = Number(process.env.DEMO_PORT || 4322)
const port = demo ? demoPort : personalPort
if (demo && (demoPort === personalPort || demoPort === 4321)) {
  throw Error('Use a separate DEMO_PORT for the sample diary.')
}

function asset(file) {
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
  const file = path === '/' ? 'index.html' : path.slice(1)
  const url = asset(file)
  if (!url || !['GET','HEAD'].includes(req.method) ||
      !['localhost','127.0.0.1'].includes(req.headers.host?.split(':')[0])) {
    return res.writeHead(404).end()
  }
  try {
    let body = await readFile(url)
    if (demo && file === 'index.html') {
      body = Buffer.from(body.toString()
        .replace('<title>Clay Diary</title>', '<title>Clay Diary · Sample diary</title>')
        .replace('<link rel="manifest" href="diary.webmanifest">', '<link rel="stylesheet" href="tour.css">')
        .replace('src="app.js"', 'src="tour.js"'))
    }
    res.setHeader('Content-Type', types[extname(file)])
    res.setHeader('Cache-Control', demo ? 'no-store' : 'no-cache')
    res.setHeader('Vary', 'Accept-Encoding')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    if (body.length > 600 && !/\.(woff2|jpg)$/.test(file) && /\bgzip\b/.test(req.headers['accept-encoding'])) {
      body = gzipSync(body)
      res.setHeader('Content-Encoding', 'gzip')
    }
    res.setHeader('Content-Length', body.length)
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch { res.writeHead(404).end() }
}).listen(port, '127.0.0.1', () => {
  const base = 'http://localhost:' + port + '/'
  console.log(demo ? 'Guided tour → '+base+'?tour\nExplore → '+base+'?explore' : 'Clay Diary → '+base)
})

// Serve only the public app, on loopback. Diary data never reaches this server.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { gzipSync } from 'node:zlib'

const types = {
  '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.png': 'image/png'
}
const port = Number(process.env.PORT || 4321)
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const file = path === '/' ? 'index.html' : path.slice(1)
  const type = types[extname(file)]
  if (!/^(fonts\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file) || !type ||
      !['GET', 'HEAD'].includes(req.method) || !['localhost', '127.0.0.1'].includes(req.headers.host?.split(':')[0])) {
    return res.writeHead(404).end()
  }
  try {
    let body = await readFile(new URL('./public/' + file, import.meta.url))
    res.setHeader('Content-Type', type)
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Vary', 'Accept-Encoding')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    if (body.length > 600 && !file.endsWith('.woff2') && /\bgzip\b/.test(req.headers['accept-encoding'])) {
      body = gzipSync(body)
      res.setHeader('Content-Encoding', 'gzip')
    }
    res.setHeader('Content-Length', body.length)
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch { res.writeHead(404).end() }
}).listen(port, '127.0.0.1', () => console.log('Clay Diary → http://localhost:' + port + '/'))

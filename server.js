import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const pages = new Map([
  ['/', 'text/html'], ['/style.css', 'text/css'], ['/app.js', 'text/javascript'],
  ['/records.js', 'text/javascript'], ['/cases.json', 'application/json']
])

createServer(async (req, res) => {
  if (req.method !== 'GET' || !pages.has(req.url)) return res.writeHead(404).end()
  try {
    const file = req.url === '/' ? 'index.html' : req.url.slice(1)
    const content = await readFile(new URL(file, import.meta.url))
    res.writeHead(200, {
      'Content-Type': pages.get(req.url) + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"
    }).end(content)
  } catch {
    res.writeHead(500).end()
  }
}).listen(3137, '127.0.0.1', () => console.log('http://127.0.0.1:3137'))

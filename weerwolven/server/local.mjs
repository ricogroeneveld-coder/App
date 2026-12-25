// Plays the game on your own Wi-Fi without any cloud account: serves the built
// app and passes messages between the TV and the phones.   npm run feest
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' }

/** The address phones on the same network can reach. */
export function lanAddress() {
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, list]) => (list || []).map((a) => ({ name, ...a })))
  const usable = all.filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
  const score = (a) => (/^(docker|br-|veth|vmnet|vbox|utun|tun|tap|zt|vethernet)/i.test(a.name) ? 10 : 0) + (a.address.startsWith('192.168.') ? 0 : a.address.startsWith('10.') ? 1 : 2)
  return (usable.sort((a, b) => score(a) - score(b))[0] || { address: 'localhost' }).address
}

export function startServer(port = 4173, dist = DIST) {
  const server = http.createServer((req, res) => {
    let file
    try { file = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400).end(); return }
    if (file === '/lokaal.json') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ lokaal: true, adres: process.env.ADRES || `http://${lanAddress()}:${server.address().port}` }))
      return
    }
    const full = path.join(dist, /^\/pakjes\/?$/.test(file) ? 'pakjes/index.html' : file === '/' ? 'index.html' : file)
    if (!full.startsWith(dist + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) { res.writeHead(404).end('Niet gevonden'); return }
    res.writeHead(200, { 'content-type': TYPES[path.extname(full)] || 'application/octet-stream', 'cache-control': file.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache' })
    fs.createReadStream(full).pipe(res)
  })

  const rooms = new Map()
  const wss = new WebSocketServer({ server, path: '/lijn', maxPayload: 512 * 1024 })
  wss.on('connection', (ws, req) => {
    const code = (new URL(req.url, 'http://x').searchParams.get('kamer') || '').slice(0, 8)
    if (!rooms.has(code)) rooms.set(code, new Set())
    const room = rooms.get(code)
    room.add(ws)
    ws.alive = true
    ws.on('pong', () => { ws.alive = true })
    ws.on('message', (data) => { for (const other of room) if (other !== ws && other.readyState === 1) other.send(data.toString()) })
    ws.on('close', () => { room.delete(ws); if (!room.size) rooms.delete(code) })
    ws.on('error', () => {})
  })
  const ping = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping() } } }, 15000)
  server.on('close', () => clearInterval(ping))
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, () => resolve({ server, wss, port: server.address().port })) })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('Bouw het spel eerst met: npm run build')
    process.exit(1)
  }
  const { port } = await startServer(Number(process.env.PORT) || 4173).catch((e) => {
    console.error(e.code === 'EADDRINUSE' ? 'Poort 4173 is al in gebruik. Probeer: PORT=4180 npm run local' : e.message)
    process.exit(1)
  })
  console.log(`\n  Weerwolven draait.\n\n  Op de tv:           http://${lanAddress()}:${port}\n  Op deze computer:   http://localhost:${port}\n\n  De Pakjesroof:      .../pakjes/\n\n  De telefoons moeten op dezelfde wifi zitten. Stoppen: Ctrl+C\n`)
}

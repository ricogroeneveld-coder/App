// A room is one broadcast channel: whatever one device sends, all others get.
// Two ways to carry it, same interface:
//   - Supabase Realtime, for the online version (no tables, no server code)
//   - a tiny WebSocket relay (server/local.mjs), for playing on home Wi-Fi
//
//   const line = await connect(code, { onMessage, onStatus })
//   line.send(object); line.close()

const env = import.meta.env || {}

let config
/** Which carrier does this page have? `lan` is the address phones can reach. */
export function netConfig() {
  config = config || fetch('/lokaal.json')
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((local) => {
      if (local && local.lokaal) return { kind: 'lokaal', base: local.adres }
      if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) return { kind: 'supabase', base: location.origin }
      return { kind: 'geen', base: location.origin }
    })
  return config
}

export async function connect(code, handlers) {
  const { kind } = await netConfig()
  if (kind === 'lokaal') return socketLine(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/lijn?kamer=${code}`, handlers)
  if (kind === 'supabase') return supabaseLine(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, code, handlers)
  throw new Error('geen verbinding ingesteld')
}

export function socketLine(url, { onMessage, onStatus }, WS = WebSocket) {
  let ws
  let closed = false
  let wait = 500
  let timer
  const open = () => {
    ws = new WS(url)
    ws.onopen = () => { wait = 500; onStatus(true) }
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data) } catch { return } onMessage(m) }
    ws.onclose = () => {
      if (closed) return
      onStatus(false)
      timer = setTimeout(open, wait)
      wait = Math.min(wait * 1.7, 5000)
    }
  }
  open()
  return {
    send(m) { if (ws.readyState === 1) ws.send(JSON.stringify(m)) },
    close() { closed = true; clearTimeout(timer); ws.close() },
  }
}

export async function supabaseLine(url, key, code, { onMessage, onStatus }, options = {}) {
  const { RealtimeClient } = await import('@supabase/realtime-js')
  const client = new RealtimeClient(`${url.replace(/^http/, 'ws').replace(/\/$/, '')}/realtime/v1`, { params: { apikey: key }, ...options })
  const topic = `weerwolven:${code}`
  let channel
  let live = false
  let closed = false
  let timer
  const join = () => {
    channel = client.channel(topic, { config: { broadcast: { self: false } } })
    const mine = channel
    channel.on('broadcast', { event: 'm' }, ({ payload }) => onMessage(payload))
    channel.subscribe((status) => {
      if (closed || mine !== channel) return
      live = status === 'SUBSCRIBED'
      onStatus(live)
      // The library rejoins after a dropped socket by itself, but not after
      // the server closed the channel. Start over then.
      clearTimeout(timer)
      if (!live) timer = setTimeout(async () => {
        const old = channel
        channel = null
        await client.removeChannel(old).catch(() => {})
        if (!closed) join()
      }, 4000)
    })
  }
  join()
  return {
    send(m) { if (live && channel) channel.send({ type: 'broadcast', event: 'm', payload: m }) },
    close() { closed = true; clearTimeout(timer); if (channel) client.removeChannel(channel); client.disconnect() },
  }
}

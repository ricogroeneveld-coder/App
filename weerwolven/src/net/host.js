// The TV's side of the line. The TV holds the game; phones only get the view
// that engine.viewFor() allows them.
//
// TV to phones:  { t: 'hb', pk, v }        heartbeat with the current version
//                { t: 'st', pk, v, b }     everyone's view, b = { id: sealed }
// Phone to TV:   { t: 'wie' }              is there a TV here?
//                { t: 'op', pk, b }        sealed { name?, need, acts: [{seq, ev}] }
import { channelWith, idOf } from './crypto.js'

export function createHost({ code, keys, peers = {}, connect, onEvent, getView, onStatus, onClash, now = Date.now }) {
  // peers: id -> { pub, seq }, saved with the game so phones survive a TV reload
  const lines = {}
  const seen = {}
  // Must be ahead of anything sent before a TV reload. Updates go out at most
  // every few milliseconds, so the clock always is.
  let version = now()
  let lastSent = ''
  let transport
  let pending = null

  const line = (id) => (lines[id] = lines[id] || channelWith(peers[id].pub, keys.sec))
  const heartbeat = () => transport && transport.send({ t: 'hb', pk: keys.pub, v: version })

  function broadcast(force) {
    pending = null
    if (!transport) return
    const views = {}
    for (const id of Object.keys(peers)) views[id] = { ack: peers[id].seq, view: getView(id) }
    const text = JSON.stringify(views)
    if (text === lastSent && !force) return
    if (text !== lastSent) version += 1
    lastSent = text
    const b = {}
    for (const id of Object.keys(views)) b[id] = line(id).seal({ ...views[id], v: version, now: now() })
    transport.send({ t: 'st', pk: keys.pub, v: version, b })
  }
  let forced = false
  function schedule(force) {
    forced = forced || !!force
    if (pending) return
    pending = setTimeout(() => { const f = forced; forced = false; broadcast(f) }, 60)
  }

  function receive(m) {
    if (!m || typeof m !== 'object') return
    if (m.t === 'wie') return heartbeat()
    if (m.t === 'hb' && m.pk !== keys.pub) return onClash && onClash()
    if (m.t !== 'op' || typeof m.pk !== 'string' || m.pk.length !== 43) return
    const id = idOf(m.pk)
    if (peers[id] && peers[id].pub !== m.pk) return
    let msg
    try {
      const l = peers[id] ? line(id) : channelWith(m.pk, keys.sec)
      msg = l.open(m.b)
    } catch { return }
    if (!msg) return
    seen[id] = now()
    if (!peers[id]) {
      if (Object.keys(peers).length >= 60) return
      peers[id] = { pub: m.pk, seq: 0 }
    }
    if (msg.name) onEvent({ t: 'join', id, name: msg.name })
    onEvent({ t: 'online', id, online: true })
    for (const a of Array.isArray(msg.acts) ? msg.acts : []) {
      if (!a || !(a.seq > peers[id].seq)) continue
      peers[id].seq = a.seq
      // A phone may only act as itself, and only do phone things.
      if (a.ev && ['input', 'gluur', 'host', 'leave'].includes(a.ev.t)) onEvent({ ...a.ev, id })
    }
    schedule(msg.need)
  }

  const beat = setInterval(() => {
    heartbeat()
    for (const id of Object.keys(peers)) if (seen[id] && now() - seen[id] > 30000) { seen[id] = 0; onEvent({ t: 'online', id, online: false }); schedule() }
  }, 4000)

  const ready = connect(code, {
    onMessage: receive,
    onStatus: (up) => { onStatus && onStatus(up); if (up) { heartbeat(); schedule(true) } },
  }).then((t) => { transport = t; heartbeat(); schedule(true) })

  return {
    ready,
    peers,
    changed: () => schedule(),
    resetSeen: () => { for (const id of Object.keys(peers)) seen[id] = now() },
    close() { clearInterval(beat); clearTimeout(pending); if (transport) transport.close() },
  }
}

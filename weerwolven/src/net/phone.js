// A phone's side of the line: say hello, resend actions until the TV has
// confirmed them, and ask for the current view after a gap.
import { channelWith, idOf } from './crypto.js'

export function createPhone({ code, keys, name, connect, onChange, now = Date.now }) {
  const id = idOf(keys.pub)
  const s = { id, up: false, tv: false, view: null, offset: 0, sending: false, known: false }
  let transport
  let line
  let tvKey
  let version = 0
  let acts = []
  let seq = now()
  let lastTv = 0
  let lastSent = 0

  const emit = () => onChange({ ...s, sending: acts.length > 0 })
  function push(need) {
    if (!transport) return
    if (!line) return transport.send({ t: 'wie' })
    lastSent = now()
    transport.send({ t: 'op', pk: keys.pub, b: line.seal({ name: s.known ? undefined : name, need: need ? 1 : 0, acts }) })
  }

  function receive(m) {
    if (!m || (m.t !== 'hb' && m.t !== 'st') || typeof m.pk !== 'string') return
    if (!tvKey) {
      tvKey = m.pk
      try { line = channelWith(m.pk, keys.sec) } catch { tvKey = null; return }
      push(true)
    }
    if (m.pk !== tvKey) return // not the TV we joined
    lastTv = now()
    if (!s.tv) { s.tv = true; emit() }
    if (m.t === 'hb') { if (m.v !== version && now() - lastSent > 1000) push(true); return }
    const msg = m.b && m.b[id] && line.open(m.b[id])
    if (!msg) return void (now() - lastSent > 1000 && push(true))
    if (msg.v < version) return
    version = msg.v
    s.offset = msg.now - now()
    s.view = msg.view
    // Introduce ourselves until the TV knows us, and only until then: someone
    // who left or was sent away must not walk back in automatically.
    if (!msg.view.onbekend) s.known = true
    acts = acts.filter((a) => a.seq > msg.ack)
    emit()
  }

  const timer = setInterval(() => {
    const t = now()
    if (s.tv && t - lastTv > 11000) { s.tv = false; emit() }
    if (!line) push()
    else if (acts.length ? t - lastSent > 1500 : t - lastSent > 11000) push()
  }, 500)

  const ready = connect(code, {
    onMessage: receive,
    onStatus: (up) => { s.up = up; emit(); if (up) push(true) },
  }).then((t) => { transport = t; push(true) })

  return {
    id,
    ready,
    act(ev) {
      seq = Math.max(seq + 1, now())
      // Only the last answer to a question matters.
      if (ev.t === 'input') acts = acts.filter((a) => a.ev.t !== 'input')
      acts.push({ seq, ev })
      push()
      emit()
    },
    /** The phone was asleep: check in right away. */
    wake() { push(true) },
    close() { clearInterval(timer); if (transport) transport.close() },
  }
}

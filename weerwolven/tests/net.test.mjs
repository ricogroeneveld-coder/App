import test from 'node:test'
import assert from 'node:assert/strict'
import { WebSocket, WebSocketServer } from 'ws'
import { startServer } from '../server/local.mjs'
import { socketLine, supabaseLine } from '../src/net/transport.js'
import { createHost } from '../src/net/host.js'
import { createPhone } from '../src/net/phone.js'
import { newKeys, channelWith, idOf } from '../src/net/crypto.js'
import { createGame, dispatch, viewFor } from '../src/game/engine.js'

const until = async (check, what, ms = 8000) => {
  const end = Date.now() + ms
  while (!check()) { if (Date.now() > end) assert.fail(`wachtte tevergeefs op: ${what}`); await new Promise((r) => setTimeout(r, 20)) }
}

/** A minimal Supabase Realtime (Phoenix) server, protocol 2.0. */
function fakeSupabase() {
  const wss = new WebSocketServer({ port: 0 })
  const subs = new Set()
  /** Broadcasts travel as binary frames: kind 3 going up, kind 4 coming down. */
  const relay = (from, raw) => {
    assert.equal(raw[0], 3)
    const [, join, ref, topic, event, meta, encoding] = raw
    let at = 7 + join + ref
    const take = (n) => raw.subarray(at, (at += n))
    const t = take(topic)
    const e = take(event)
    const m = take(meta)
    const frame = Buffer.concat([Buffer.from([4, topic, event, meta, encoding]), t, e, m, raw.subarray(at)])
    for (const s of subs) if (s.topic === t.toString() && s.ws !== from) s.ws.send(frame)
  }
  wss.on('connection', (ws) => {
    const mine = new Map()
    ws.on('message', (raw, binary) => {
      if (binary) return relay(ws, raw)
      const [join, ref, topic, event] = JSON.parse(raw.toString())
      const ok = () => ws.send(JSON.stringify([join, ref, topic, 'phx_reply', { status: 'ok', response: event === 'phx_join' ? { postgres_changes: [] } : {} }]))
      if (event === 'phx_join') {
        assert.ok(topic.startsWith('realtime:weerwolven:'))
        const sub = { ws, topic }
        mine.set(topic, sub); subs.add(sub)
      } else if (event === 'phx_leave') subs.delete(mine.get(topic))
      ok()
    })
    ws.on('close', () => mine.forEach((s) => subs.delete(s)))
  })
  return new Promise((r) => wss.on('listening', () => r(wss)))
}

/** The same story over any carrier: join, act, lose the line, come back. */
async function story(connect, dropAll) {
  const s = createGame('ABCD')
  const keys = newKeys()
  const wire = []
  const tap = (code, h) => connect(code, { ...h, onMessage: (m) => { wire.push(JSON.stringify(m)); h.onMessage(m) } })
  const host = createHost({ code: 'ABCD', keys, connect: tap, onEvent: (e) => { dispatch(s, e); host && host.changed() }, getView: (id) => viewFor(s, id) })
  await host.ready
  const phones = []
  for (let i = 0; i < 6; i++) {
    const p = { state: {} }
    p.net = createPhone({ code: 'ABCD', keys: newKeys(), name: `Kind${i}`, connect: tap, onChange: (x) => { p.state = x } })
    phones.push(p)
    await until(() => s.players.length === i + 1, `speler ${i}`)
  }
  await until(() => phones.every((p) => p.state.view?.players.length === 6), 'iedereen ziet zes spelers')
  assert.equal(phones[0].state.view.me.host, true)

  phones[1].net.act({ t: 'host', a: 'start' }) // not the host: ignored
  phones[0].net.act({ t: 'host', a: 'start', id: 'iemand-anders' })
  await until(() => phones.every((p) => p.state.view?.phase === 'game'), 'spel begonnen')
  assert.equal(s.game, 1)
  for (const p of phones) assert.equal(p.state.view.me.role, s.players.find((x) => x.id === p.net.id).role)
  const text = wire.join('')
  assert.ok(!text.includes('weerwolf"') && !text.includes('Kind'), 'niets leesbaars op de lijn')

  dispatch(s, { t: 'tv', a: 'verder' }) // past the explanation, to the first question
  dropAll()
  phones[2].net.act({ t: 'input', step: s.step.id, value: { done: true } })
  await until(() => s.step.inputs[phones[2].net.id], 'antwoord komt aan na wegvallen', 15000)
  await until(() => !phones[2].state.sending, 'bevestigd')

  // A message sealed by a stranger under someone else's name does nothing.
  const evil = newKeys()
  assert.equal(channelWith(keys.pub, evil.sec).open(channelWith(phones[3].net.id.padEnd(43, 'A'), keys.sec).seal({})), null)
  assert.notEqual(idOf(evil.pub), phones[3].net.id)
  // Someone who is sent away stays away.
  dispatch(s, { t: 'tv', a: 'lobby' })
  phones[4].net.act({ t: 'leave' })
  await until(() => phones[4].state.view?.onbekend, 'vertrokken speler ziet dat')
  phones[4].net.wake()
  await new Promise((r) => setTimeout(r, 300))
  assert.equal(s.players.length, 5)
  phones.forEach((p) => p.net.close())
  host.close()
}

test('na een herstart van de tv nemen telefoons meteen de nieuwe stand over', async () => {
  const hub = new Set()
  const connect = async (_, h) => {
    const me = { h }
    hub.add(me)
    setTimeout(() => h.onStatus(true))
    return { send: (m) => setTimeout(() => hub.forEach((o) => o !== me && o.h.onMessage(m))), close: () => hub.delete(me) }
  }
  const keys = newKeys()
  let count = 0
  const make = (peers) => createHost({ code: 'X', keys, peers, connect, onEvent() {}, getView: () => ({ count }) })
  let host = make({})
  let seen
  const phone = createPhone({ code: 'X', keys: newKeys(), name: 'A', connect, onChange: (x) => { seen = x.view?.count } })
  await until(() => seen === 0, 'eerste stand')
  for (; count < 12; count++) { host.changed(); await new Promise((r) => setTimeout(r, 70)) } // faster than one a second
  host.close()
  host = make(host.peers)
  count = 99
  host.changed()
  await until(() => seen === 99, 'stand na herstart', 1500)
  host.close()
  phone.close()
})

test('volledige verbinding via het lokale servertje', async () => {
  const { server, wss, port } = await startServer(0)
  await story(async (code, h) => socketLine(`ws://localhost:${port}/lijn?kamer=${code}`, h, WebSocket), () => wss.clients.forEach((c) => c.terminate()))
  wss.clients.forEach((c) => c.terminate())
  server.close()
})

test('volledige verbinding via het Supabase Realtime-protocol', async () => {
  const wss = await fakeSupabase()
  const url = `http://localhost:${wss.address().port}`
  await story((code, h) => supabaseLine(url, 'sleutel', code, h, { transport: WebSocket }), () => wss.clients.forEach((c) => c.terminate()))
  wss.clients.forEach((c) => c.terminate())
  wss.close()
})

// One evening on the TV: the game, the narrator, the phones, and a copy in
// localStorage so that a reload continues where it was.
import { createGame, dispatch } from './engine.js'
import { LINES, lineText } from './lines.js'
import { createSound } from '../tv/sound.js'
import { createHost } from '../net/host.js'
import { newKeys } from '../net/crypto.js'
import { connect, netConfig } from '../net/transport.js'
import { GEZIN } from './foto.js'
import { createMusic } from './muziek.js'

const SAVE = 'pakjesroof-tv'
const VERDER = [{ v: 'verder', label: 'Verder' }]
const LETTERS = 'BCDFGHJKLMNPRSTVWZ'
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('')
export function savedGame() {
  try { const d = JSON.parse(localStorage.getItem(SAVE)); return d && d.state.fase === 'spel' && Date.now() - d.at < 12 * 3600e3 ? d : null } catch { return null }
}

export function createSession({ saved, onChange }) {
  const state = saved ? saved.state : createGame(GEZIN)
  const keys = saved ? saved.keys : newKeys()
  // Phone id -> the names it is for. Names, because the order may still change.
  const wie = saved ? saved.wie : {}
  if (saved) { // a game from an earlier version of this page
    state.vragen = state.vragen || []
    state.ster = state.ster || []
    state.sterren = state.sterren || []
    state.gein = state.gein || []
    state.sinds = state.sinds || 0
    state.post = state.post || 0
    for (const p of state.spelers) if (p.kaart === undefined) p.kaart = true
    for (const id of Object.keys(wie)) wie[id] = wie[id].map((x) => (state.spelers.find((p) => p.id === x) || { naam: x }).naam)
  }
  let code = saved ? saved.code : newCode()
  const sound = createSound(lineText)
  const music = createMusic(sound)
  const ui = { online: false, base: '', rolt: false, muziek: true, haard: false, start: 0 }
  let host = null
  let told = 0
  let token = 0
  let closed = false
  if (state.step) state.pauze = false

  const emit = () => onChange({ state, code, wie, ui: { ...ui } })
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ at: Date.now(), state, keys, wie, code, peers: host ? host.peers : {} })) } catch { /* private mode */ }
  }
  function after() {
    if (closed) return
    save()
    sound.pause(state.pauze && !ui.haard)
    if (host) host.changed()
    const q = state.step
    if (q && q.nr !== told) { told = q.nr; token += 1; sound.hush(); tell(q, token) }
    emit()
  }
  const live = (t) => !closed && t === token
  async function rest(ms, t) {
    for (let left = ms; left > 0 && live(t);) { await new Promise((r) => setTimeout(r, Math.min(80, left))); if (!state.pauze) left -= 80 }
  }
  async function tell(q, t) {
    ui.start = Date.now()
    ui.rolt = q.t === 'worp' || q.scene === 'dans'
    music.set(ui.muziek)
    if (q.t === 'worp') {
      sound.effect('dobbel')
      await rest(1500, t)
      if (!live(t)) return
      ui.rolt = false
      sound.effect('klop')
      if (host) host.changed()
      return emit()
    }
    if (q.scene === 'dans') {
      music.set(true, true)
      await rest(q.duur, t)
      if (!live(t)) return
      music.set(false)
      ui.rolt = false
      sound.effect('dreun')
      if (host) host.changed()
      emit()
    }
    const fx = { klok: 'kerstklok', spanning: 'hartslag', einde: 'winst', uitleg: 'bellen' }[q.scene]
    if (fx) sound.effect(fx)
    await rest(q.scene === 'klok' ? 2600 : fx ? 900 : 150, t)
    for (const ref of q.lines) {
      if (!live(t)) return
      const p = ref.startsWith('naam:') && state.spelers.find((x) => x.id === ref.slice(5))
      await (p ? sound.speak(ref, p.naam) : sound.speak(ref))
      await rest(120, t)
    }
  }

  function send(ev) { dispatch(state, ev); after() }

  let last = Date.now()
  const timer = setInterval(() => { const now = Date.now(); dispatch(state, { t: 'tijd', ms: now - last }); last = now }, 500)
  const saver = setInterval(() => state.fase === 'spel' && save(), 5000)

  /** A phone sees the question, and buttons when the question is for it. */
  function viewFor(id) {
    const q = state.step
    const naam = (x) => (state.spelers.find((p) => p.id === x) || {}).naam
    const mine = wie[id] || []
    const taken = Object.keys(wie).some((x) => q && wie[x].includes(naam(q.wie)))
    const may = q && !state.pauze && !ui.rolt && state.fase === 'spel' && mine.length > 0 && (!q.wie || mine.includes(naam(q.wie)) || !taken)
    return {
      fase: state.fase, pauze: state.pauze, namen: state.namen.map((n) => n.trim()).filter(Boolean).map((n) => ({ id: n, naam: n })), ik: mine, mij: state.spelers.filter((p) => mine.includes(p.naam)).map((p) => p.id),
      spelers: state.spelers.map((p) => ({ id: p.id, naam: p.naam, n: p.n })),
      titel: q && q.scene === 'dans' && ui.rolt ? 'Doorgeven!' : q ? q.titel || (q.ogen ? (ui.rolt ? 'De stenen rollen…' : `Gegooid: ${q.ogen.join(q.duel ? ' tegen ' : ' en ')}`) : '') : '', tekst: q ? (q.taak === undefined ? q.tekst || '' : LINES['pakjes.taak'][q.taak]) : '',
      wie: q ? q.wie || null : null, nr: q ? q.nr : 0, opties: may ? q.opties || VERDER : [],
    }
  }
  function phone(ev) {
    if (closed || ev.t !== 'input' || !ev.value) return
    if (Array.isArray(ev.value.ik)) { wie[ev.id] = ev.value.ik.filter((x) => state.namen.some((n) => n.trim() === x)).slice(0, 12); return after() }
    if (viewFor(ev.id).opties.some((o) => o.v === ev.value.v)) send({ t: ev.value.v === 'verder' ? 'door' : 'kies', nr: ev.step, v: ev.value.v })
  }
  // Phones are a bonus: without a connection the TV plays on alone.
  function open() {
    host = createHost({
      code, keys, peers: saved ? saved.peers : {}, connect, onEvent: phone, getView: viewFor,
      onStatus: (up) => { ui.online = up; emit() },
      onClash: () => { if (state.fase !== 'start' || saved) return; host.close(); code = newCode(); open(); emit() },
    })
    host.resetSeen()
    host.ready.catch(() => {})
  }
  netConfig().then(({ kind, base }) => { if (closed || kind === 'geen') return; ui.base = base; open(); emit() })

  sound.preload(Object.keys(LINES).flatMap((k) => LINES[k].map((_, i) => `${k}.${i}`)))
  state.namen.forEach((n) => sound.preloadName(n))
  sound.pause(false)
  music.set(true)
  setTimeout(after, 0)
  return {
    send(ev) { if (ev.t === 'start') state.namen.forEach((n) => sound.preloadName(n)); send(ev) },
    muziek() { ui.muziek = !ui.muziek; music.set(ui.muziek); emit() },
    /** The waiting screen. In the middle of a game it also pauses. */
    haard(aan) {
      ui.haard = aan
      if (aan && state.fase === 'spel') { sound.hush(); dispatch(state, { t: 'pauze', aan: true }) }
      sound.setFire(aan)
      after()
    },
    close() { closed = true; token += 1; clearInterval(timer); clearInterval(saver); music.set(false); sound.hush(); sound.close(); if (host) host.close(); localStorage.removeItem(SAVE) },
  }
}

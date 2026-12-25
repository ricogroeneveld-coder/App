// One game night on the TV: owns the game state, talks through the narrator,
// keeps the phones up to date, plays the practice players, and saves
// everything so that a reload picks up where it was.
import { createGame, dispatch, viewFor, botMove, io } from '../game/engine.js'
import { LINES } from '../shared/lines.js'
import { newKeys } from '../net/crypto.js'
import { createHost } from '../net/host.js'
import { createSound } from './sound.js'

const SAVE = 'weerwolven-tv'
const LETTERS = 'BCDFGHJKLMNPRSTVWZ' // no vowels: no accidental words
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('')

export function savedGame() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE))
    return d && Date.now() - d.at < 6 * 3600e3 && d.state.players.length ? d : null
  } catch { return null }
}

export function createSession({ connect, saved, onChange }) {
  let state = createGame(newCode())
  // A game saved by an older version may miss newer fields.
  if (saved) state = { ...state, ...saved.state, settings: { ...state.settings, ...saved.state.settings } }
  const keys = saved ? saved.keys : newKeys()
  const sound = createSound()
  const ui = { line: '', name: null, online: false, revealed: 0 }
  let host
  let running = 0 // id of the step the narrator is telling
  let runToken = 0
  let botPlan = {}
  let warned = 0
  let lastTick = 0
  let closed = false

  if (saved && state.step) { // tell the interrupted step again
    state.step.narrated = false
    state.step.deadline = null
    state.paused = false
  }

  const emit = () => onChange({ state, ui: { ...ui } })
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ at: Date.now(), state, keys, peers: host ? host.peers : {} })) } catch { /* private mode */ }
  }

  function send(ev) {
    const people = state.players.length
    dispatch(state, ev)
    if (state.phase === 'lobby' && state.players.length > people) sound.effect('deur')
    after()
  }
  const greeted = new Set()
  function after() {
    if (closed) return
    for (const p of state.players) if (!greeted.has(p.name)) { greeted.add(p.name); sound.preloadName(p.name) }
    save()
    if (host) host.changed()
    sync()
    emit()
  }

  // ── narrator ───────────────────────────────────────────────────────────

  const live = (token) => !closed && token === runToken
  /** Waits in game time: a paused game doesn't count down. */
  async function rest(ms, token) {
    for (let left = ms; left > 0 && live(token);) {
      await new Promise((r) => setTimeout(r, Math.min(100, left)))
      if (!state.paused) left -= 100
    }
  }

  function sync() {
    sound.pause(state.paused)
    const step = state.step
    const id = state.phase === 'game' && step ? step.id : 0
    if (id === running) return
    running = id
    runToken += 1
    sound.hush()
    botPlan = {}
    if (id) tell(step, runToken)
    else { ui.line = ''; ui.name = null; sound.setNight(false) }
  }

  async function tell(step, token) {
    ui.line = ''
    ui.name = null
    ui.revealed = 0
    ui.scene = step.scene || step.kind
    const wasNight = ui.night
    ui.night = state.night
    if (wasNight && !state.night) sound.effect('klok')
    if (ui.scene === 'overleg') sound.effect('vogels')
    sound.setNight(state.night)
    const fx = { wolf: 'dreun', gif: 'dreun', galg: 'dreun', schot: 'schot', liefde: 'hartslag' }[step.cause] || { wolven: 'huil', winst: 'winst', geliefden: 'hartslag', uitslag: 'roffel' }[ui.scene]
    if (fx) sound.effect(fx)
    emit()
    await rest(fx ? 1100 : 350, token)
    for (const ref of step.lines) {
      if (!live(token)) return
      if (ref.startsWith('naam:')) {
        const p = state.players.find((x) => x.id === ref.slice(5))
        ui.name = p ? p.name : ''
        emit()
        await rest(150, token)
        if (live(token)) await sound.speak(ref, ui.name)
      } else {
        ui.line = ref
        emit()
        await sound.speak(ref)
      }
      await rest(320, token)
    }
    // The votes turn over one by one; a big village goes a little faster.
    const pace = step.reveal ? Math.max(450, Math.min(1100, 9000 / step.reveal.length)) : 0
    for (const _ of step.reveal || []) {
      if (!live(token)) return
      ui.revealed += 1
      sound.effect('klop')
      emit()
      await rest(pace, token)
    }
    await rest(step.gap || 0, token)
    if (live(token)) send({ t: 'narrated', step: step.id })
  }

  // ── clock and practice players ─────────────────────────────────────────

  function bots() {
    const q = state.step
    if (state.paused || !q || q.t !== 'ask' || !q.narrated) return false
    let moved = false
    for (const id of q.actors) {
      const p = state.players.find((x) => x.id === id)
      if (!p || !p.bot) continue
      if (!botPlan[id]) botPlan[id] = io.now() + 1500 + Math.random() * 3500
      if (io.now() < botPlan[id]) continue
      const ev = botMove(state, id)
      if (ev && state.step === q) { dispatch(state, ev); moved = true }
    }
    return moved
  }

  const timer = setInterval(() => {
    const before = `${state.step && state.step.id}|${state.hostId}|${state.phase}`
    dispatch(state, { t: 'tick' })
    const moved = bots()
    if (moved || before !== `${state.step && state.step.id}|${state.hostId}|${state.phase}`) after()
    const q = state.step
    if (q && q.deadline && !state.paused) {
      const left = Math.ceil((q.deadline - io.now()) / 1000)
      if (q.kind === 'overleg' && left === 30 && q.ms > 60000 && warned !== q.id) { warned = q.id; sound.speak('halveMinuut.0') }
      if (left !== lastTick) {
        if (!state.night && left <= 5 && left > 0) sound.effect('tik')
        lastTick = left
        emit()
      }
    }
  }, 250)

  function open() {
    host = createHost({
      code: state.code,
      keys,
      peers: saved ? saved.peers : {},
      connect,
      onEvent: send,
      getView: (id) => viewFor(state, id),
      onStatus: (up) => { ui.online = up; emit() },
      onClash: () => {
        // Two TVs drew the same code: the one without players moves.
        if (state.players.length || saved) return
        host.close()
        state.code = newCode()
        open()
        emit()
      },
    })
    host.resetSeen()
    host.ready.catch(() => { ui.error = true; emit() })
  }
  open()

  sound.preload(Object.keys(LINES).flatMap((k) => LINES[k].map((_, i) => `${k}.${i}`)))
  if (state.phase === 'lobby') { ui.line = 'welkom.0'; if (!saved) setTimeout(() => !closed && state.phase === 'lobby' && sound.speak('welkom.0'), 700) }
  if (state.phase !== 'game') emit()
  else after()

  return {
    send,
    get state() { return state },
    get soundBlocked() { return sound.blocked },
    wakeSound() { if (!state.paused) sound.pause(false) },
    close(forget) {
      closed = true
      clearInterval(timer)
      sound.hush()
      sound.close()
      host.close()
      if (forget) localStorage.removeItem(SAVE)
    },
  }
}

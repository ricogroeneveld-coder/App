// The complete rules of the game. No DOM, no network, no timers of its own:
// the TV feeds it events and draws whatever comes out. All state is one plain
// JSON object, so the TV can save it and pick up again after a reload.
//
// A game is a queue of items:
//   { t: 'say', lines, scene }   the narrator talks, then the queue moves on
//   { t: 'ask', kind }           players do something on their phone
//   { t: 'do', fn, ... }         rules that run at once and may queue more
// `state.step` is the say/ask item that is running now.

import { LINES } from '../shared/lines.js'
import { awardsOf } from './awards.js'
import { ROLES, SPECIALS, MAX_PLAYERS, autoRoles, lineupProblem } from '../shared/roles.js'

export const io = { now: () => Date.now(), rnd: () => Math.random() }

const pick = (list) => list[Math.floor(io.rnd() * list.length)]
function shuffle(list) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(io.rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function createGame(code) {
  return {
    code,
    phase: 'lobby',
    players: [],
    hostId: null,
    settings: { auto: true, roles: autoRoles(0), burgemeester: true, onthul: true, uitleg: true, praat: 180, stem: 60, nacht: 45 },
    game: 0,
    scores: {}, // id -> games won tonight
    stepNr: 0,
    ...freshRound(),
  }
}

function freshRound() {
  return {
    round: 0,
    night: false,
    queue: [],
    step: null,
    paused: false,
    powersLost: false,
    lovers: null,
    mayor: null,
    guardLast: null,
    potions: { red: true, gif: true },
    elderHit: false,
    attack: null,
    shield: null,
    healed: false,
    poisoned: null,
    lastVote: null,
    lineup: null,
    winner: null,
    stats: {}, // id -> { got, cast, hits }: votes received, cast, and cast on a wolf
    awards: [],
    log: [],
  }
}

// ── helpers ──────────────────────────────────────────────────────────────

const get = (s, id) => s.players.find((p) => p.id === id)
const seated = (s) => s.players.filter((p) => !p.wait)
export const alive = (s) => seated(s).filter((p) => p.alive)
const ids = (list) => list.map((p) => p.id)
const holders = (s, role) => alive(s).filter((p) => p.role === role && !p.gone)
const naam = (s, id) => (get(s, id) || {}).name || '?'
const inPlay = (s, role) => !!(s.lineup && s.lineup[role])

const lastSaid = {}
/** Turn a line key into a recorded variant, never the same one twice in a row. */
function line(key) {
  const n = LINES[key].length
  let i = Math.floor(io.rnd() * n)
  if (n > 1 && i === lastSaid[key]) i = (i + 1) % n
  lastSaid[key] = i
  return `${key}.${i}`
}
const say = (keys, extra) => ({ t: 'say', lines: [].concat(keys).map((k) => (k.startsWith('naam:') ? k : line(k))), ...extra })
const ask = (kind, extra) => ({ t: 'ask', kind, ...extra })
const run = (fn, extra) => ({ t: 'do', fn, ...extra })
const log = (s, tekst) => s.log.push({ ronde: s.round, nacht: s.night, tekst })

// ── questions the phones can get ─────────────────────────────────────────

const NIGHT_ROLE = { cupido: 'cupido', beschermer: 'beschermer', ziener: 'ziener', wolven: 'weerwolf', heks: 'heks' }

const ASK = {
  kaart: { ms: () => 60000, actors: (s) => ids(alive(s)), lines: () => ['begin'] },
  cupido: { actors: (s) => ids(holders(s, 'cupido')) },
  geliefden: { ms: () => 25000, actors: (s) => ids(alive(s)), lines: () => ['geliefden'] },
  beschermer: { actors: (s) => ids(holders(s, 'beschermer')) },
  ziener: { actors: (s) => ids(holders(s, 'ziener')) },
  wolven: { actors: (s) => ids(holders(s, 'weerwolf')) },
  heks: { actors: (s) => ids(holders(s, 'heks')) },
  verkiezing: { ms: (s) => s.settings.stem * 1000, actors: (s) => ids(alive(s)), lines: () => ['verkiezing'] },
  overleg: { ms: (s) => s.settings.praat * 1000, actors: (s) => ids(alive(s)), lines: (s) => [alive(s).length <= 4 ? 'laatsteDag' : 'overleg'] },
  stem: { ms: (s) => s.settings.stem * 1000, actors: (s) => ids(alive(s).filter((p) => !p.voteless)), lines: (s, q) => (q.tied ? [] : ['stem']) },
  beslis: { ms: () => 40000, actors: (s) => [s.mayor], lines: () => ['gelijkBurgemeester'] },
  jager: { ms: () => 40000, actors: (s, q) => [q.who], lines: () => ['jager'] },
  opvolger: { ms: () => 40000, actors: (s, q) => [q.who], lines: () => ['opvolger'] },
}

/** Players that `pid` may point at in the current question. */
export function targets(s, pid) {
  const q = s.step
  if (!q || q.t !== 'ask') return []
  const living = ids(alive(s))
  const others = living.filter((id) => id !== pid)
  switch (q.kind) {
    case 'cupido': return living
    case 'beschermer': return living.filter((id) => id !== s.guardLast)
    case 'ziener': return others
    case 'wolven': return living.filter((id) => get(s, id).role !== 'weerwolf')
    case 'heks': return s.potions.gif ? others.filter((id) => id !== s.attack) : []
    case 'verkiezing': return living
    case 'overleg': return others
    case 'stem': return (q.tied || living).filter((id) => id !== pid)
    case 'beslis': return q.tied
    case 'jager':
    case 'opvolger': return others
    default: return []
  }
}

/** Check and clean up what a phone sent. Returns null for anything illegal. */
function parseInput(s, pid, value) {
  const q = s.step
  const can = targets(s, pid)
  const ok = (id) => typeof id === 'string' && can.includes(id)
  const v = value || {}
  const before = q.inputs[pid]
  switch (q.kind) {
    case 'kaart':
    case 'geliefden':
      return { done: true }
    case 'overleg':
      // Pointing at a suspect is public and can change until the vote starts.
      return { done: !!v.done, target: ok(v.target) ? v.target : null }
    case 'cupido': {
      const two = Array.isArray(v.target) ? v.target : []
      return two.length === 2 && two[0] !== two[1] && two.every(ok) ? { target: two.slice(), done: true } : null
    }
    case 'wolven': // the pack sees each other's choice before it is final
      return ok(v.target) ? { target: v.target, done: !!v.done } : null
    case 'ziener':
      if (before) return { ...before, done: true } // one look per night
      return ok(v.target) ? { target: v.target, done: false } : null
    case 'heks': {
      const red = !!v.red && s.potions.red && !!s.attack
      const gif = ok(v.gif) ? v.gif : null
      return { red, gif, done: true }
    }
    case 'stem':
      return v.target === 'blanco' || ok(v.target) ? { target: v.target, done: true } : null
    default:
      return ok(v.target) ? { target: v.target, done: true } : null
  }
}

function isComplete(s) {
  const q = s.step
  const actors = q.actors.filter((id) => !(get(s, id) || { gone: true }).gone)
  if (q.fake) return false
  if (!actors.length) return true
  const done = actors.filter((id) => q.inputs[id] && q.inputs[id].done)
  if (q.kind === 'overleg') {
    const people = actors.filter((id) => !get(s, id).bot)
    const count = people.length ? people : actors
    return count.filter((id) => done.includes(id)).length * 2 > count.length
  }
  if (done.length < actors.length) return false
  if (q.kind === 'wolven') return actors.every((id) => q.inputs[id].target === q.inputs[actors[0]].target)
  return true
}

// ── running the queue ────────────────────────────────────────────────────

function advance(s) {
  s.step = null
  for (let guard = 0; guard < 500; guard++) {
    const item = s.queue.shift()
    if (!item) return
    if (item.t === 'do') { DO[item.fn](s, item); continue }
    if (item.t === 'ask' && !openQuestion(s, item)) continue
    s.step = { deadline: null, narrated: false, ...item, id: ++s.stepNr }
    return
  }
  throw new Error('wachtrij loopt vast')
}

/** Fill in who may answer. Returns false when there is nobody to ask. */
function openQuestion(s, q) {
  const role = NIGHT_ROLE[q.kind]
  q.inputs = {}
  q.actors = ASK[q.kind].actors(s, q)
  if (role) {
    if (s.powersLost && role !== 'weerwolf') return false
    if (!q.actors.length) {
      // With hidden roles a silent night would give away that a role is dead,
      // so the narrator still calls it and waits a believable while.
      if (s.settings.onthul || !inPlay(s, role)) return false
      q.fake = true
    }
    q.ms = q.fake ? 7000 + io.rnd() * 6000 : s.settings.nacht * 1000
    q.lines = [line(`wakker.${role}`)]
    if (q.kind === 'wolven' && !s.powersLost && inPlay(s, 'meisje') && (!s.settings.onthul || holders(s, 'meisje').length)) q.lines.push(line('gluur'))
    return true
  }
  if (!q.actors.length) return false
  q.ms = ASK[q.kind].ms(s)
  q.lines = ASK[q.kind].lines(s, q).map(line)
  return true
}

function finishStep(s) {
  const q = s.step
  if (q.t === 'ask') RESOLVE[q.kind](s, q)
  if (q.scene === 'dood') for (const id of q.who) get(s, id).pending = false
  advance(s)
}

const chosen = (q) => q.actors.map((id) => q.inputs[id]).filter((v) => v && v.target).map((v) => v.target)

function tally(s, q) {
  const count = {}
  for (const id of q.actors) {
    const v = q.inputs[id]
    if (v && v.target) count[v.target] = (count[v.target] || 0) + (id === s.mayor && q.kind === 'stem' ? 2 : 1)
  }
  const max = Math.max(0, ...Object.values(count))
  return { count, top: Object.keys(count).filter((id) => count[id] === max) }
}

const statOf = (s, id) => (s.stats[id] = s.stats[id] || { got: 0, cast: 0, hits: 0 })

// ── what an answered question does ───────────────────────────────────────

const RESOLVE = {
  kaart() {},
  geliefden() {},
  overleg() {},
  cupido(s, q) {
    const v = q.inputs[q.actors[0]]
    s.lovers = v ? v.target : shuffle(ids(alive(s))).slice(0, 2)
    log(s, `Cupido maakte ${naam(s, s.lovers[0])} en ${naam(s, s.lovers[1])} verliefd.`)
  },
  beschermer(s, q) {
    s.shield = chosen(q)[0] || null
    s.guardLast = s.shield
    if (s.shield) log(s, `De beschermer bewaakte ${naam(s, s.shield)}.`)
  },
  ziener(s, q) {
    const t = chosen(q)[0]
    if (t) log(s, `De ziener bekeek ${naam(s, t)}: ${ROLES[get(s, t).role].naam.toLowerCase()}.`)
  },
  wolven(s, q) {
    const { top } = tally(s, q)
    s.attack = top.length ? pick(top) : null
    log(s, s.attack ? `De wolven vielen ${naam(s, s.attack)} aan.` : 'De wolven werden het niet eens.')
  },
  heks(s, q) {
    const v = q.inputs[q.actors[0]]
    if (!v) return
    if (v.red) { s.healed = true; s.potions.red = false; log(s, `De heks redde ${naam(s, s.attack)}.`) }
    if (v.gif) { s.poisoned = v.gif; s.potions.gif = false; log(s, `De heks vergiftigde ${naam(s, v.gif)}.`) }
  },
  verkiezing(s, q) {
    const { top } = tally(s, q)
    const id = pick(top.length ? top : ids(alive(s)))
    s.mayor = id
    log(s, `${naam(s, id)} werd burgemeester.`)
    s.queue.unshift(say(['nieuweBurgemeester', `naam:${id}`], { scene: 'burgemeester', who: [id] }))
  },
  stem(s, q) {
    const { count, top } = tally(s, q)
    const votes = {}
    for (const id of q.actors) if (q.inputs[id]) votes[id] = q.inputs[id].target
    s.lastVote = { count, votes }
    for (const [id, target] of Object.entries(votes)) {
      const mine = statOf(s, id)
      mine.cast += 1
      if (target === 'blanco') continue
      statOf(s, target).got += 1
      if (get(s, target).role === 'weerwolf') mine.hits += 1
    }
    // The TV turns the votes over one by one before the queue moves on.
    const next = [say('uitslag', { scene: 'uitslag', reveal: shuffle(Object.keys(votes)), gap: 2200 })]
    if (!top.length || top.includes('blanco')) next.push(say('geenVonnis'))
    else if (top.length === 1) next.push(run('hang', { who: top[0] }))
    else if (s.mayor && get(s, s.mayor).alive && !get(s, s.mayor).gone) next.push(ask('beslis', { tied: top }))
    else if (!q.tied) next.push(say('gelijk', { scene: 'uitslag' }), ask('stem', { tied: top }))
    else next.push(say('geenVonnis'))
    s.queue.unshift(...next)
  },
  beslis(s, q) {
    const id = chosen(q)[0]
    s.queue.unshift(id ? run('hang', { who: id }) : say('geenVonnis'))
  },
  jager(s, q) {
    const id = chosen(q)[0]
    if (!id) return void s.queue.unshift(say('jagerMis'))
    log(s, `De jager schoot ${naam(s, id)} neer.`)
    s.queue.unshift(run('sterf', { deaths: [{ id, cause: 'schot' }] }))
  },
  opvolger(s, q) {
    const living = ids(alive(s))
    if (!living.length) return
    const id = chosen(q)[0] || pick(living)
    s.mayor = id
    log(s, `${naam(s, id)} werd de nieuwe burgemeester.`)
    s.queue.unshift(say(['nieuweBurgemeester', `naam:${id}`], { scene: 'burgemeester', who: [id] }))
  },
}

// ── rules that run by themselves ─────────────────────────────────────────

const DO = {
  avond(s) {
    s.round += 1
    s.night = true
    Object.assign(s, { attack: null, shield: null, healed: false, poisoned: null })
    for (const p of seated(s)) if (!p.alive) p.ghost = true
    const first = s.round === 1
    const q = [say(first ? ['slaap', 'uitleg'] : 'slaap', { scene: 'slaap', gap: 2500 })]
    if (first && inPlay(s, 'cupido')) {
      q.push(ask('cupido'), run('weerSlapen', { role: 'cupido' }), ask('geliefden'), say('geliefdenSlaap', { scene: 'slaap', gap: 2500 }))
    }
    for (const kind of ['beschermer', 'ziener', 'wolven', 'heks']) q.push(ask(kind), run('weerSlapen', { role: NIGHT_ROLE[kind] }))
    q.push(run('ochtend'))
    s.queue.push(...q)
  },

  weerSlapen(s, { role }) {
    const called = role === 'weerwolf' || (!s.powersLost && inPlay(s, role) && (!s.settings.onthul || holders(s, role).length))
    if (called) s.queue.unshift(say(`slaap.${role}`, { scene: 'slaap', gap: 2200 }))
  },

  ochtend(s) {
    const deaths = []
    if (s.attack && !s.healed && s.attack !== s.shield) {
      if (get(s, s.attack).role === 'oudste' && !s.elderHit && !s.powersLost) {
        s.elderHit = true
        log(s, 'De dorpsoudste overleefde de aanval.')
      } else deaths.push({ id: s.attack, cause: 'wolf' })
    }
    if (s.poisoned && !deaths.some((d) => d.id === s.poisoned)) deaths.push({ id: s.poisoned, cause: 'gif' })
    s.night = false
    const day = [say('ochtend', { scene: 'ochtend', gap: 800 })]
    day.push(deaths.length ? run('sterf', { deaths: shuffle(deaths) }) : say('niemand', { scene: 'ochtend' }))
    day.push(run('vertrek'), run('winst'))
    if (s.settings.burgemeester && s.round === 1) day.push(ask('verkiezing'))
    day.push(ask('overleg'), ask('stem'), run('vertrek'), run('winst'), run('avond'))
    s.queue.push(...day)
  },

  /** People who left for good are buried between day and night. */
  vertrek(s) {
    const deaths = alive(s).filter((p) => p.gone).map((p) => ({ id: p.id, cause: 'vertrokken' }))
    if (deaths.length) s.queue.unshift(run('sterf', { deaths }))
  },

  hang(s, { who }) {
    const p = get(s, who)
    if (p.role === 'gek' && !p.voteless && !s.powersLost) {
      p.voteless = true
      p.shown = true
      if (s.mayor === who) s.mayor = null
      log(s, `${p.name} werd weggestemd, maar bleek de dorpsgek.`)
      s.queue.unshift(say(['verstoten', `naam:${who}`, 'gekOverleeft'], { scene: 'gek', who: [who] }))
      return
    }
    s.queue.unshift(run('sterf', { deaths: [{ id: who, cause: 'galg' }] }))
  },

  sterf(s, { deaths }) {
    const fallen = deaths.filter((d) => get(s, d.id) && get(s, d.id).alive)
    for (const d of fallen) kill(s, d)
    if (s.lovers) {
      const [a, b] = s.lovers
      for (const [x, y] of [[a, b], [b, a]]) {
        if (fallen.some((d) => d.id === x) && get(s, y).alive) {
          const d = { id: y, cause: 'liefde' }
          kill(s, d)
          fallen.push(d)
        }
      }
    }
    const intro = { wolf: 'slachtoffer', gif: 'slachtoffer', galg: 'verstoten', schot: 'schot', liefde: 'liefdesverdriet', vertrokken: 'vertrokken' }
    const nightly = fallen.filter((d) => d.cause === 'wolf' || d.cause === 'gif')
    const next = []
    for (const d of fallen) {
      let key = intro[d.cause]
      if (nightly.length > 1 && nightly.includes(d)) key = d === nightly[0] ? 'slachtoffers' : 'enOok'
      const lines = [key, `naam:${d.id}`]
      if (s.settings.onthul) lines.push(`was.${get(s, d.id).role}`)
      next.push(say(lines, { scene: 'dood', who: [d.id], cause: d.cause, gap: 1500 }))
    }
    // Being attacked by wolves (or leaving) is no one's fault; the rest is.
    if (!s.powersLost && fallen.some((d) => get(s, d.id).role === 'oudste' && ['galg', 'gif', 'schot'].includes(d.cause))) {
      s.powersLost = true
      next.push(say('krachtKwijt', { gap: 1000 }))
    }
    for (const d of fallen) if (get(s, d.id).role === 'jager' && d.cause !== 'vertrokken') next.push(run('laatsteSchot', { who: d.id }))
    next.push(run('erfenis'))
    s.queue.unshift(...next)
  },

  laatsteSchot(s, { who }) {
    if (!s.powersLost && alive(s).length) s.queue.unshift(ask('jager', { who }))
  },

  erfenis(s) {
    const m = s.mayor && get(s, s.mayor)
    if (!m || m.alive) return
    if (!alive(s).length || winner(s)) return void (s.mayor = null)
    if (m.gone) return void RESOLVE.opvolger(s, { actors: [], inputs: {} })
    s.queue.unshift(ask('opvolger', { who: m.id }))
  },

  winst(s) {
    const w = winner(s)
    if (!w) return
    s.winner = w
    s.night = w === 'wolven'
    for (const p of seated(s)) if (hasWon(s, p)) s.scores[p.id] = (s.scores[p.id] || 0) + 1
    s.awards = awardsOf(s)
    s.queue = [say(`wint.${w}`, { scene: 'winst' }), run('einde')]
  },

  einde(s) {
    s.phase = 'over'
    s.queue = []
  },
}

function kill(s, { id, cause }) {
  const p = get(s, id)
  p.alive = false
  p.pending = true // nobody may know until the narrator has said it
  p.cause = cause
  p.diedAt = s.round
  const hoe = { wolf: 'werd gedood door de wolven', gif: 'stierf door het gif', galg: 'werd opgehangen', schot: 'werd neergeschoten', liefde: 'stierf van liefdesverdriet', vertrokken: 'verliet het dorp' }[cause]
  log(s, `${p.name} (${ROLES[p.role].naam.toLowerCase()}) ${hoe}.`)
}

export function winner(s) {
  const living = alive(s)
  if (!living.length) return 'niemand'
  const wolves = living.filter((p) => p.role === 'weerwolf').length
  const couple = s.lovers && s.lovers.map((id) => get(s, id))
  // A wolf and a villager in love are a team of their own.
  if (couple && couple.every((p) => p.alive) && couple.filter((p) => p.role === 'weerwolf').length === 1) {
    return living.length === 2 ? 'geliefden' : null
  }
  if (!wolves) return 'dorp'
  return wolves * 2 >= living.length ? 'wolven' : null
}

/** Which side a player is on: the village, the wolves, or a forbidden love. */
export function teamOf(s, p) {
  if (s.lovers && s.lovers.includes(p.id) && s.lovers.filter((id) => (get(s, id) || {}).role === 'weerwolf').length === 1) return 'geliefden'
  return ROLES[p.role].kamp
}
export const hasWon = (s, p) => !!p.role && !p.wait && teamOf(s, p) === s.winner

// ── events ───────────────────────────────────────────────────────────────

/** Apply one event. Unknown or illegal events are ignored. */
export function dispatch(s, ev) {
  const step = s.step
  switch (ev.t) {
    case 'join': return join(s, ev)
    case 'online': {
      const p = get(s, ev.id)
      if (p && p.online !== ev.online) { p.online = ev.online; p.offSince = ev.online ? null : io.now() }
      return
    }
    case 'leave': return leave(s, ev.id)
    case 'narrated':
      if (!step || step.id !== ev.step || step.narrated) return
      step.narrated = true
      if (step.t === 'say') return finishStep(s)
      step.deadline = io.now() + step.ms
      if (isComplete(s)) finishStep(s)
      return
    case 'input': {
      if (s.paused || !step || step.t !== 'ask' || step.id !== ev.step || !step.actors.includes(ev.id)) return
      const value = parseInput(s, ev.id, ev.value)
      if (!value) return
      step.inputs[ev.id] = value
      if (step.narrated && isComplete(s)) finishStep(s)
      return
    }
    case 'gluur': return peek(s, ev)
    case 'tick': return tick(s)
    case 'host': return ev.id === s.hostId ? hostAction(s, ev) : undefined
    case 'tv': return hostAction(s, ev)
    default:
  }
}

const COLOURS = 10

function join(s, { id, name, bot }) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Speler'
  let p = get(s, id)
  if (p) {
    p.gone = p.gone && s.phase === 'game'
    if (s.phase === 'lobby' || p.wait) p.name = unique(s, clean, id)
    return
  }
  if (s.players.length >= MAX_PLAYERS) return
  p = { id, name: unique(s, clean, id), bot: !!bot, online: true, offSince: null, kleur: s.players.length % COLOURS, wait: s.phase !== 'lobby', alive: false }
  s.players.push(p)
  if (!s.hostId && !p.bot) s.hostId = id
  syncRoles(s)
}

function unique(s, name, id) {
  const taken = s.players.filter((p) => p.id !== id).map((p) => p.name.toLowerCase())
  let out = name
  for (let i = 2; taken.includes(out.toLowerCase()); i++) out = `${name.slice(0, 11)} ${i}`
  return out
}

function leave(s, id) {
  const p = get(s, id)
  if (!p) return
  if (s.phase === 'game' && !p.wait) {
    p.gone = true
    p.online = false
    if (s.hostId === id) newHost(s)
    if (s.step && s.step.t === 'ask' && s.step.narrated && isComplete(s)) finishStep(s)
    return
  }
  s.players = s.players.filter((x) => x.id !== id)
  if (s.hostId === id) newHost(s)
  syncRoles(s)
}

function newHost(s) {
  const people = s.players.filter((p) => !p.bot && !p.gone)
  const next = people.find((p) => p.online && p.id !== s.hostId) || people.find((p) => p.id !== s.hostId)
  s.hostId = next ? next.id : null
}

const syncRoles = (s) => { if (s.settings.auto && s.phase === 'lobby') s.settings.roles = autoRoles(s.players.length) }

function peek(s, { id, step }) {
  const q = s.step
  const p = get(s, id)
  if (s.paused || !q || q.id !== step || q.kind !== 'wolven' || q.peek || s.powersLost || !p || !p.alive || p.role !== 'meisje') return
  const wolves = ids(holders(s, 'weerwolf'))
  if (!wolves.length) return
  const good = shuffle(ids(alive(s)).filter((x) => x !== id && !wolves.includes(x)))
  q.peek = { by: id, seen: shuffle([pick(wolves), ...good.slice(0, 2)]) }
  if (io.rnd() < 0.25) q.peek.caught = shuffle([id, ...good.slice(-2)])
}

function tick(s) {
  const host = s.hostId && get(s, s.hostId)
  if (s.hostId && (!host || (!host.online && host.offSince && io.now() - host.offSince > 25000))) {
    if (s.players.some((p) => !p.bot && p.online && !p.gone)) newHost(s)
  } else if (!s.hostId && s.players.some((p) => !p.bot && !p.gone)) newHost(s)
  if (!s.paused && s.step && s.step.deadline && io.now() >= s.step.deadline) finishStep(s)
}

const PRAAT = [60, 120, 180, 300, 420]
const NACHT = [30, 45, 60, 90]
const STEM = [30, 60, 90]

export const isIntro = (q) => /^uitleg./.test((q && q.scene) || '')

function hostAction(s, ev) {
  switch (ev.a) {
    case 'start': return s.phase === 'lobby' && start(s)
    case 'rol': {
      if (s.phase !== 'lobby' || !(ev.role in s.settings.roles)) return
      s.settings.auto = false
      const n = Math.max(0, Math.min(ev.role === 'weerwolf' ? 6 : 1, Math.floor(Number(ev.n)) || 0))
      s.settings.roles = { ...s.settings.roles, [ev.role]: n }
      return
    }
    case 'auto':
      if (s.phase !== 'lobby') return
      s.settings.auto = true
      return syncRoles(s)
    case 'zet':
      if (s.phase !== 'lobby') return
      if (['burgemeester', 'onthul', 'uitleg'].includes(ev.key)) s.settings[ev.key] = !!ev.value
      if (ev.key === 'praat' && PRAAT.includes(ev.value)) s.settings.praat = ev.value
      if (ev.key === 'nacht' && NACHT.includes(ev.value)) s.settings.nacht = ev.value
      if (ev.key === 'stem' && STEM.includes(ev.value)) s.settings.stem = ev.value
      return
    case 'bot': {
      if (s.phase !== 'lobby') return
      const names = ['Griet', 'Hendrik', 'Marijke', 'Joost', 'Trijntje', 'Klaas', 'Neeltje', 'Gijs', 'Aagje', 'Teun', 'Saartje', 'Kees', 'Mina', 'Dirk', 'Fenna', 'Barend', 'Lotte', 'Sjaak', 'Truus', 'Wout']
      const free = names.find((n) => !s.players.some((p) => p.name === n))
      return free && join(s, { id: `bot-${free}`, name: free, bot: true })
    }
    case 'weg': return ev.who !== ev.id && leave(s, ev.who)
    case 'pauze':
      if (s.phase !== 'game' || s.paused === !!ev.on) return
      s.paused = !!ev.on
      if (s.step && s.step.deadline) {
        if (s.paused) s.step.left = Math.max(1000, s.step.deadline - io.now())
        else s.step.deadline = io.now() + (s.step.left || 1000)
      }
      return
    case 'verder':
      if (s.phase !== 'game' || s.paused || !s.step || (ev.step && ev.step !== s.step.id)) return
      if (isIntro(s.step)) s.queue = s.queue.filter((q) => !isIntro(q)) // skip all of the explanation
      return finishStep(s)
    case 'tijd':
      if (s.step && s.step.kind === 'overleg' && s.step.deadline && !s.paused) s.step.deadline += 60000
      return
    case 'lobby': return toLobby(s)
    default:
  }
}

function start(s) {
  if (lineupProblem(s.settings.roles, s.players.length)) return
  Object.assign(s, freshRound())
  s.phase = 'game'
  s.game += 1
  s.lineup = { ...s.settings.roles }
  const deck = []
  for (const r of ['weerwolf', ...SPECIALS]) for (let i = 0; i < (s.lineup[r] || 0); i++) deck.push(r)
  while (deck.length < s.players.length) deck.push('burger')
  const cards = shuffle(deck)
  s.players.forEach((p, i) => {
    Object.assign(p, { role: cards[i], alive: true, wait: false, gone: false, ghost: false, voteless: false, shown: false, pending: false, cause: null, diedAt: null })
  })
  s.queue = [ask('kaart'), run('avond')]
  if (s.settings.uitleg) {
    s.queue.unshift(...['uitlegDorp', 'uitlegNacht', 'uitlegDag', 'uitlegWinst'].map((k) => say(k, { scene: k, gap: 500 })))
    s.settings.uitleg = false // once an evening is enough
  }
  advance(s)
}

function toLobby(s) {
  if (s.phase === 'lobby') return
  s.players = s.players.filter((p) => !p.gone)
  for (const p of s.players) Object.assign(p, { role: null, alive: false, wait: false, ghost: false, voteless: false, shown: false, cause: null })
  Object.assign(s, freshRound())
  s.phase = 'lobby'
  if (!get(s, s.hostId)) newHost(s)
  syncRoles(s)
}

// ── what a phone may know ────────────────────────────────────────────────

/** Dead, and announced as such. */
export const isDead = (s, p) => s.phase !== 'lobby' && !p.wait && !p.alive && !p.pending

/** Is this player's role public knowledge? */
export const roleIsPublic = (s, p) => s.phase === 'over' || !!p.shown || (isDead(s, p) && s.settings.onthul)

/** Everything phone `id` is allowed to see, and nothing more. */
export function viewFor(s, id) {
  const me = get(s, id)
  if (!me) return { phase: s.phase, code: s.code, onbekend: true, vol: s.players.length >= MAX_PLAYERS }
  const inGame = s.phase !== 'lobby' && !me.wait
  const wolf = inGame && me.role === 'weerwolf'
  const all = inGame && (s.phase === 'over' || me.ghost)
  const q = s.step
  const view = {
    phase: s.phase,
    code: s.code,
    game: s.game,
    round: s.round,
    night: s.night,
    paused: s.paused,
    mayor: s.mayor,
    powersLost: s.powersLost,
    me: { id, name: me.name, host: s.hostId === id, wait: !!me.wait, alive: me.alive || !!me.pending, ghost: !!me.ghost, gone: !!me.gone, voteless: !!me.voteless, role: inGame ? me.role : null },
    players: s.players.map((p) => ({
      wins: s.scores[p.id] || 0,
      id: p.id, name: p.name, bot: p.bot, online: p.online, kleur: p.kleur, wait: !!p.wait, alive: p.alive || !!p.pending,
      role: all || roleIsPublic(s, p) || p.id === id || (wolf && p.role === 'weerwolf') ? p.role || null : null,
    })),
    lover: inGame && s.lovers && s.lovers.includes(id) && (!q || q.kind !== 'cupido') ? s.lovers.find((x) => x !== id) : null,
    ask: null,
  }
  if (s.phase === 'lobby') {
    view.settings = s.settings
    view.problem = lineupProblem(s.settings.roles, s.players.length)
  }
  if (s.phase === 'over') Object.assign(view, { winner: s.winner, won: hasWon(s, me), awards: s.awards, log: s.log })
  if (s.phase === 'game' && s.hostId === id && q) view.hostStep = { id: q.id, kind: q.kind || q.scene || 'say' }

  if (s.phase === 'game' && q && q.t === 'ask' && inGame) {
    const base = { step: q.id, kind: q.kind, deadline: s.paused ? null : q.deadline, ms: q.ms }
    if (q.actors.includes(id)) {
      const mine = q.inputs[id] || null
      view.ask = { ...base, targets: targets(s, id), mine }
      if (q.kind === 'ziener' && mine) view.ask.seen = get(s, mine.target).role
      if (q.kind === 'heks') Object.assign(view.ask, { attack: s.attack, potions: s.potions })
      if (q.kind === 'beschermer') view.ask.last = s.guardLast
      if (q.kind === 'wolven') {
        view.ask.pack = q.actors.filter((x) => x !== id).map((x) => ({ id: x, target: q.inputs[x] ? q.inputs[x].target : null, done: !!(q.inputs[x] && q.inputs[x].done) }))
        view.ask.caught = q.peek ? q.peek.caught || null : null
      }
      if (q.kind === 'stem') view.ask.tied = !!q.tied
      if (q.kind === 'overleg') view.ask.lastVote = s.lastVote ? s.lastVote.votes : null
      if (q.kind === 'overleg') view.ask.ready = q.actors.filter((x) => !get(s, x).bot && q.inputs[x] && q.inputs[x].done).length
    } else if (q.kind === 'wolven' && me.role === 'meisje' && me.alive && !s.powersLost) {
      view.ask = { ...base, kind: 'meisje', seen: q.peek ? q.peek.seen : null, caught: !!(q.peek && q.peek.caught) }
    }
  }
  return view
}

// ── practice players ─────────────────────────────────────────────────────

/** Practice wolves don't point at each other. */
function fairTargets(s, id, can) {
  const fair = get(s, id).role === 'weerwolf' ? can.filter((x) => get(s, x).role !== 'weerwolf') : can
  return fair.length ? fair : can
}

/** A legal, not very clever answer for `id`, as an event for dispatch(). */
export function botMove(s, id) {
  const q = s.step
  if (!q || q.t !== 'ask' || !q.actors.includes(id)) return null
  const mine = q.inputs[id]
  const can = targets(s, id)
  const ev = (value) => ({ t: 'input', id, step: q.id, value })
  if (q.kind === 'wolven') {
    // Follow the pack (people first), so that a mixed pack always agrees.
    const lead = q.actors.map((x) => ({ x, v: q.inputs[x] })).filter((e) => e.x !== id && e.v)
    const follow = lead.find((e) => !get(s, e.x).bot) || (q.actors[0] !== id && lead.find((e) => e.x === q.actors[0]))
    const target = follow ? follow.v.target : mine ? mine.target : pick(can)
    return mine && mine.done && mine.target === target ? null : ev({ target, done: true })
  }
  if (mine && mine.done) return null
  switch (q.kind) {
    case 'cupido': return ev({ target: shuffle(can).slice(0, 2) })
    case 'heks': return ev({ red: io.rnd() < 0.5, gif: can.length && io.rnd() < 0.25 ? pick(can) : null })
    case 'stem': {
      return ev({ target: pick(fairTargets(s, id, can)) || 'blanco' })
    }
    case 'overleg': return ev({ done: true, target: pick(fairTargets(s, id, can)) })
    case 'kaart': case 'geliefden': return ev({ done: true })
    default: return can.length ? ev({ target: pick(can) }) : null
  }
}
